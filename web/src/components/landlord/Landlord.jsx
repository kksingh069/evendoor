"use client";
// What the landlord opens from their link: the report, the photos, and one answer.
import { useEffect, useRef, useState } from "react";
import { CHECKS, ROOMS, answer as checkOf, itemName } from "@/lib/home/checklist";
import { showDay, showTime } from "@/lib/home/dates";
import { cleanEmail, looksLikeEmail } from "@/lib/home/mail";
import { confirmCode, landlordSource, mailCode } from "@/lib/home/remote";
import s from "./landlord.module.css";

const count = (checks) => {
  const n = checks.reduce((sum, c) => sum + c.photos.length, 0);
  return n === 1 ? "1 photo" : `${n} photos`;
};

export default function Landlord() {
  const [source, setSource] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const from = landlordSource(location.hash.slice(1));
    from.open().then((d) => { setSource(from); setData(d); }, (err) => setError(err));
  }, []);

  if (error) {
    return (
      <main className={`leaf ${s.main}`}>
        <h1>{error.offline ? "No internet" : "This link doesn't open"}</h1>
        <p className={s.lead}>{error.offline ? "Please check your connection and open the link again." : error.message}</p>
        {error.offline && <button type="button" className="button" onClick={() => location.reload()}>Try again</button>}
      </main>
    );
  }
  if (!data) return <main className={`leaf ${s.main}`}><p className={s.lead} role="status">Opening the report</p></main>;

  const rooms = data.rooms.map((room) => ({
    room,
    checks: ROOMS[room.type].checks
      .map((id) => ({ id, key: `${room.id}/${id}`, ...checkOf(room, id), photos: data.photos.filter((p) => p.room === room.id && p.check === id) }))
      .filter((c) => c.state || c.photos.length),
  })).filter((r) => r.checks.length);
  const problems = rooms.flatMap(({ room, checks }) => checks.filter((c) => c.state === "problem").map((c) => ({ ...c, room })));
  const tenant = data.tenant || "Your tenant";

  return (
    <main className={`leaf ${s.main}`}>
      {data.own && <p className={s.own}><b>This is your own link.</b> You see what your landlord sees. Only they can answer.</p>}
      <h1>{data.name}</h1>
      <p className={s.lead}>
        {data.owner && `Hello ${data.owner}. `}{tenant} photographed this home {data.kind === "later" ? `as it was on ${showDay(data.sealed ?? data.sent)}` : `when moving in, ${showDay(data.moveIn)}`}. Please look at it and say if you agree.
      </p>
      <PdfLink data={data} source={source} />

      <h2>{problems.length ? `${problems.length} ${problems.length === 1 ? "problem" : "problems"} already there` : "No problems were marked"}</h2>
      {problems.map((c) => <Check key={c.key} c={c} title={itemName(data.rooms, c.key)} source={source} />)}

      <h2>Every room</h2>
      {rooms.map(({ room, checks }) => (
        <details key={room.id} className={s.room}>
          <summary><span>{room.name}</span> <small>{count(checks)}</small></summary>
          {checks.map((c) => <Check key={c.key} c={c} title={CHECKS[c.id].name} source={source} />)}
        </details>
      ))}

      {data.answer ? <Done data={data} source={source} /> : data.own ? null : <Ask data={data} rooms={rooms} problems={problems} source={source} onDone={setData} />}
    </main>
  );
}

function PdfLink({ data, source }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  if (!data.pdf) return null;
  async function save() {
    setBusy(true);
    setFailed(false);
    try {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(await source.pdf(data.pdf.parts));
      a.download = data.pdf.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    } catch {
      setFailed(true);
    }
    setBusy(false);
  }
  return (
    <p className={s.pdf}>
      <button type="button" className={s.link} disabled={busy} onClick={save}>{busy ? "Getting the PDF" : "Save the full report as a PDF"}</button>
      {data.sealed && <small>Dated {showTime(data.sealed)}. It can&apos;t be changed after that without anyone noticing.</small>}
      {failed && <small role="alert">The PDF did not arrive. Please try again.</small>}
    </p>
  );
}

function Check({ c, title, source }) {
  const words = [c.kinds.join(", "), c.note].filter(Boolean).join(". ");
  return (
    <div className={s.check} data-problem={c.state === "problem" || undefined}>
      <h3>{title}</h3>
      <p>{words || (c.state === "ok" ? "Fine" : c.state === "problem" ? "Marked as a problem" : "Photo only")}</p>
      {c.photos.length > 0 && <div className={s.photos}>{c.photos.map((p) => <Photo key={p.id} p={p} alt={`${title}. ${words}`} source={source} />)}</div>}
    </div>
  );
}

// Loads when it is nearly on the screen: a report can have 100 photos, and mobile data costs money.
function Photo({ p, alt, source }) {
  const box = useRef(null);
  const big = useRef(null);
  const [url, setUrl] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let made;
    let gone = false;
    const look = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      look.disconnect();
      source.photo(p.id).then((blob) => { if (!gone) setUrl((made = URL.createObjectURL(blob))); }, () => !gone && setFailed(true));
    }, { rootMargin: "400px" });
    look.observe(box.current);
    return () => { gone = true; look.disconnect(); if (made) URL.revokeObjectURL(made); };
  }, [p.id, source]);
  return (
    <figure ref={box}>
      {/* eslint-disable @next/next/no-img-element -- private photos, fetched with the link's code */}
      {url ? (
        <>
          <button type="button" aria-label={`Open photo: ${alt}`} onClick={() => big.current.showModal()}><img src={url} alt={alt} /></button>
          <dialog ref={big} className={s.big} onClick={() => big.current.close()}><img src={url} alt={alt} /><button type="button">Close</button></dialog>
        </>
      ) : <span>{failed ? "This photo is not available. It may still be in the PDF." : "Loading"}</span>}
      {/* eslint-enable @next/next/no-img-element */}
      <figcaption>{p.source === "camera" ? `Taken ${showTime(p.taken)}` : "Chosen from the gallery"}</figcaption>
    </figure>
  );
}

function Ask({ data, rooms, problems, source, onDone }) {
  const [side, setSide] = useState(null);
  const [name, setName] = useState("");
  const [reason, setReason] = useState("");
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const rest = rooms.flatMap(({ room, checks }) => checks.filter((c) => c.state !== "problem").map((c) => ({ ...c, room })));
  const choices = [...problems, ...rest];

  async function submit(e) {
    e.preventDefault();
    if (side === "disagree" && !items.length && !reason.trim()) return setError("Please choose what is wrong, or write it.");
    if (name.trim().length < 2) return setError("Please write your name.");
    setBusy(true);
    setError(null);
    try {
      onDone(await source.answer({ answer: side, name, reason, items }));
    } catch (err) {
      if (err.code === "answered") return onDone(await source.open());
      setError(err.offline ? "No internet. Your answer is not sent yet, please try again." : err.message);
      setBusy(false);
    }
  }
  const choose = (x) => { setSide(x); setError(null); };

  return (
    <form className={s.ask} onSubmit={submit} noValidate>
      <h2>Do you agree?</h2>
      <p>Agreeing means: yes, this is how the home looked{data.kind === "later" ? " on that day" : " when the tenant moved in"}. It doesn&apos;t change your rent agreement, and it doesn&apos;t promise anything about the deposit.</p>
      <div className={s.sides} role="group" aria-label="Your answer">
        <button type="button" aria-pressed={side === "agree"} onClick={() => choose("agree")}>I agree</button>
        <button type="button" aria-pressed={side === "disagree"} data-no onClick={() => choose("disagree")}>I don&apos;t agree</button>
      </div>
      {side === "disagree" && (
        <>
          <fieldset>
            <legend>What is not right?</legend>
            {choices.map((c) => (
              <label key={c.key} className={s.tick}>
                <input type="checkbox" checked={items.includes(c.key)} onChange={(e) => { setItems(e.target.checked ? [...items, c.key] : items.filter((x) => x !== c.key)); setError(null); }} />
                <span>{itemName(data.rooms, c.key)}</span>
              </label>
            ))}
          </fieldset>
          <label className={s.field}><span>What do you see differently?</span><textarea rows={3} maxLength={1000} value={reason} onChange={(e) => { setReason(e.target.value); setError(null); }} /></label>
        </>
      )}
      {side && (
        <>
          <label className={s.field}><span>Your full name</span><input value={name} maxLength={60} autoComplete="name" onChange={(e) => { setName(e.target.value); setError(null); }} /></label>
          <p className={s.small}>Your answer is saved with this name and the time. {data.tenant || "The tenant"} will see it. You can answer only once.</p>
          <button className="button" disabled={busy}>{busy ? "Sending" : side === "agree" ? "Yes, I agree" : "Send my answer"}</button>
        </>
      )}
      <p className={s.error} role="alert">{error}</p>
    </form>
  );
}

function Done({ data, source }) {
  const box = useRef(null);
  const agreed = data.answer === "agree";
  useEffect(() => { box.current.scrollIntoView({ block: "center" }); }, []);
  return (
    <section ref={box} className={s.done}>
      <div className={s.stamp} data-no={agreed ? undefined : true} role="img" aria-label={agreed ? "Agreed" : "Not agreed"}>
        <small>Evendoor</small><b>{agreed ? "Agreed" : "Not agreed"}</b><small>{showDay(data.answered)}</small>
      </div>
      <div>
        <h2>{data.answeredBy} {agreed ? "agreed" : "did not agree"}</h2>
        <p>Answered {showTime(data.answered)}. This answer can&apos;t be changed.</p>
        {data.items.length > 0 && <ul>{data.items.map((i) => <li key={i}>{itemName(data.rooms, i)}</li>)}</ul>}
        {data.reason && <blockquote>{data.reason}</blockquote>}
        {!agreed && <p>Please talk with the tenant now, while both of you remember the day.</p>}
        {!data.own && <Copy source={source} sentTo={data.email} hasPdf={Boolean(data.pdf)} />}
      </div>
    </section>
  );
}

// The landlord's own copy. The code makes sure it goes to them, and shows the tenant the email is real.
function Copy({ source, sentTo, hasPdf }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState("email");
  const [sent, setSent] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  if (sent) return <p role="status"><b>Sent to {sent}.</b> If you don&apos;t see it, look in Spam.</p>;

  async function submit(e) {
    e.preventDefault();
    if (step === "email" && !looksLikeEmail(email)) return setError("Please check this email address.");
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
      setError(err.offline ? "No internet. Please try again." : err.message);
      if (err.code === "mail_failed" || err.code === "code_over") { setStep("email"); setCode(""); }
    }
    setBusy(false);
  }
  return (
    <form className={s.copy} onSubmit={submit} noValidate>
      {step === "email" ? (
        <label className={s.field}><span>{sentTo ? "Email another copy" : `Email me a copy${hasPdf ? " with the PDF" : ""} (optional)`}</span><input type="email" autoComplete="email" maxLength={120} value={email} onChange={(e) => { setEmail(e.target.value); setError(null); }} /></label>
      ) : (
        <label className={s.field}><span>Type the 6 numbers we sent to {email}</span><input inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, "")); setError(null); }} /></label>
      )}
      <button className="button" disabled={busy || (step === "code" && code.length !== 6)}>{busy ? "Please wait" : step === "email" ? "Send me a code" : "Confirm and send"}</button>
      <p className={s.error} role="alert">{error}</p>
    </form>
  );
}
