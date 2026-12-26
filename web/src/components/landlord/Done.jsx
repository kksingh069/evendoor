"use client";
// After the answer: the stamp, what was said, and a copy by email.
import { useEffect, useRef, useState } from "react";
import { itemIn } from "@/lib/home/landlordWords";
import { cleanEmail, looksLikeEmail } from "@/lib/home/mail";
import { confirmCode, mailCode } from "@/lib/home/remote";
import { Photo } from "./Photos";
import { useWords } from "./language";
import s from "./landlord.module.css";

export default function Done({ data, source }) {
  const t = useWords();
  const box = useRef(null);
  const agreed = data.answer === "agree";
  useEffect(() => { box.current.scrollIntoView({ block: "center" }); }, []);
  return (
    <section ref={box} className={s.done}>
      <div className={s.stamp} data-no={agreed ? undefined : true} role="img" aria-label={agreed ? t.agreed : t.notAgreed}>
        <small>Evendoor</small><b>{agreed ? t.agreed : t.notAgreed}</b><small>{t.day(data.answered)}</small>
      </div>
      <div>
        <h2>{(agreed ? t.saidYes : t.saidNo)(data.answeredBy)}</h2>
        <p>{t.answered(t.time(data.answered))}</p>
        {data.items.length > 0 && <ul>{data.items.map((i) => <li key={i}>{itemIn(t, data.rooms, i)}</li>)}</ul>}
        {data.reason && <blockquote>{data.reason}</blockquote>}
        {data.landlordPhotos.length > 0 && (
          <div className={s.photos}>
            {data.landlordPhotos.map((p) => <Photo key={p.id} id={p.id} alt={t.added} source={source} />)}
          </div>
        )}
        {!agreed && <p>{t.talk}</p>}
        {!data.own && <Copy source={source} sentTo={data.email} hasPdf={Boolean(data.pdf)} />}
      </div>
    </section>
  );
}

// The landlord's own copy. The code makes sure it goes to them, and shows the tenant the email is real.
function Copy({ source, sentTo, hasPdf }) {
  const t = useWords();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState("email");
  const [sent, setSent] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  if (sent) return <p role="status"><b>{t.sent(sent)}</b> {t.spam}</p>;

  async function submit(e) {
    e.preventDefault();
    if (step === "email" && !looksLikeEmail(email)) return setError(t.badEmail);
    setBusy(true);
    setError(null);
    try {
      if (step === "email") {
        await mailCode(email);
        setStep("code");
      } else {
        await source.copy(cleanEmail(email), await confirmCode(cleanEmail(email), code));
        setSent(cleanEmail(email));
      }
    } catch (err) {
      setError(err.offline ? t.noNetTry : t.error(err));
      if (err.code === "mail_failed" || err.code === "code_over") { setStep("email"); setCode(""); }
    }
    setBusy(false);
  }
  const label = step === "email" ? t.sendCode : t.confirm;
  return (
    <form className={s.copy} onSubmit={submit} noValidate>
      {step === "email" ? (
        <label className={s.field}>
          <span>{sentTo ? t.copyAgain : t.copy(hasPdf)}</span>
          <input
            type="email" autoComplete="email" maxLength={120} value={email}
            onChange={(e) => { setEmail(e.target.value); setError(null); }}
          />
        </label>
      ) : (
        <label className={s.field}>
          <span>{t.code(email)}</span>
          <input
            inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus value={code}
            onChange={(e) => { setCode(e.target.value.replace(/\D/g, "")); setError(null); }}
          />
        </label>
      )}
      <button className="button" disabled={busy || (step === "code" && code.length !== 6)}>{busy ? t.wait : label}</button>
      <p className={s.error} role="alert">{error}</p>
    </form>
  );
}
