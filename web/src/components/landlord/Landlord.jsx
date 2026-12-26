"use client";
// What the landlord opens from their link: the report, the photos, and one answer.
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { ROOMS, answer as checkOf } from "@/lib/home/checklist";
import { WORDS, itemIn } from "@/lib/home/landlordWords";
import { cleanEmail, looksLikeEmail } from "@/lib/home/mail";
import { photoFromFile } from "@/lib/home/photo";
import { confirmCode, landlordSource, mailCode } from "@/lib/home/remote";
import s from "./landlord.module.css";

const MOST = 6; // photos, the same as api/src/config.js
const Words = createContext(WORDS.en);
const useWords = () => useContext(Words);

// Their last choice, else what the tenant's message asked for (?hi), else the phone's language.
const KEY = "evendoor-language";
function firstLanguage() {
  try {
    const kept = localStorage.getItem(KEY);
    if (WORDS[kept]) return kept;
  } catch { /* private window */ }
  return new URLSearchParams(location.search).has("hi") || navigator.language?.startsWith("hi") ? "hi" : "en";
}

export default function Landlord() {
  const [lang, setLang] = useState(null);
  const t = WORDS[lang ?? "en"];
  function other() {
    const next = lang === "hi" ? "en" : "hi";
    setLang(next);
    try { localStorage.setItem(KEY, next); } catch { /* private window */ }
  }
  return (
    <Words.Provider value={t}>
      <main className={`leaf ${s.main} ${lang === "hi" ? s.hindi : ""}`} lang={t.lang}>
        {lang && <button type="button" className={s.language} lang={lang === "hi" ? "en" : "hi"} onClick={other}>{t.other}</button>}
        <Report onLanguage={setLang} />
      </main>
    </Words.Provider>
  );
}

function Report({ onLanguage }) {
  const t = useWords();
  const [source, setSource] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const from = landlordSource(location.hash.slice(1));
    from.open().then((d) => { setSource(from); setData(d); }, setError).finally(() => onLanguage(firstLanguage()));
  }, [onLanguage]);

  if (error) {
    return (
      <>
        <h1>{error.offline ? t.noNet : t.noOpen}</h1>
        <p className={s.lead}>{error.offline ? t.noNetHelp : t.error(error)}</p>
        {error.offline && <button type="button" className="button" onClick={() => location.reload()}>{t.again}</button>}
      </>
    );
  }
  if (!data) return <p className={s.lead} role="status">Opening the report. <span lang="hi">रिपोर्ट खुल रही है।</span></p>;

  const rooms = data.rooms.map((room) => ({
    room,
    checks: ROOMS[room.type].checks
      .map((id) => ({ id, key: `${room.id}/${id}`, ...checkOf(room, id), photos: data.photos.filter((p) => p.room === room.id && p.check === id) }))
      .filter((c) => c.state || c.photos.length),
  })).filter((r) => r.checks.length);
  const problems = rooms.flatMap(({ room, checks }) => checks.filter((c) => c.state === "problem").map((c) => ({ ...c, room })));
  const tenant = data.tenant || t.tenant;

  return (
    <>
      {data.own && <p className={s.own}><b>{t.own}</b> {t.ownHelp}</p>}
      <h1>{data.name}</h1>
      <p className={s.lead}>{t.intro(data, tenant, t.day(data.kind === "later" ? data.sealed ?? data.sent : data.moveIn))}</p>
      <PdfLink data={data} source={source} />

      <h2>{t.problems(problems.length)}</h2>
      {problems.map((c) => <Check key={c.key} c={c} title={itemIn(t, data.rooms, c.key)} source={source} />)}

      <h2>{t.every}</h2>
      {rooms.map(({ room, checks }) => (
        <details key={room.id} className={s.room}>
          <summary><span>{t.room(room)}</span> <small>{t.photos(checks.reduce((n, c) => n + c.photos.length, 0))}</small></summary>
          {checks.map((c) => <Check key={c.key} c={c} title={t.check(c.id)} source={source} />)}
        </details>
      ))}

      {data.answer ? <Done data={data} source={source} /> : data.own ? null : <Ask data={data} rooms={rooms} problems={problems} source={source} onDone={setData} />}
    </>
  );
}

function PdfLink({ data, source }) {
  const t = useWords();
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
      <button type="button" className={s.link} disabled={busy} onClick={save}>{busy ? t.pdfBusy : t.pdf}</button>
      {data.sealed && <small>{t.dated(t.time(data.sealed))}</small>}
      {failed && <small role="alert">{t.pdfFailed}</small>}
    </p>
  );
}

function Check({ c, title, source }) {
  const t = useWords();
  const words = [c.kinds.map(t.kind).join(", "), c.note].filter(Boolean).join(t.stop);
  return (
    <div className={s.check} data-problem={c.state === "problem" || undefined}>
      <h3>{title}</h3>
      <p>{words || (c.state === "ok" ? t.fine : c.state === "problem" ? t.problem : t.photoOnly)}</p>
      {c.photos.length > 0 && <div className={s.photos}>{c.photos.map((p) => <Photo key={p.id} id={p.id} alt={`${title}. ${words}`} source={source} says={p.source === "camera" ? t.taken(t.time(p.taken)) : t.gallery} />)}</div>}
    </div>
  );
}

// Loads when it is nearly on the screen: a report can have 100 photos, and mobile data costs money.
function Photo({ id, alt, says, source }) {
  const t = useWords();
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
      source.photo(id).then((blob) => { if (!gone) setUrl((made = URL.createObjectURL(blob))); }, () => !gone && setFailed(true));
    }, { rootMargin: "400px" });
    look.observe(box.current);
    return () => { gone = true; look.disconnect(); if (made) URL.revokeObjectURL(made); };
  }, [id, source]);
  return (
    <figure ref={box}>
      {/* eslint-disable @next/next/no-img-element -- private photos, fetched with the link's code */}
      {url ? (
        <>
          <button type="button" aria-label={`${t.openPhoto}: ${alt}`} onClick={() => big.current.showModal()}><img src={url} alt={alt} /></button>
          <dialog ref={big} className={s.big} onClick={() => big.current.close()}><img src={url} alt={alt} /><button type="button">{t.close}</button></dialog>
        </>
      ) : <span>{failed ? t.photoGone : t.loading}</span>}
      {/* eslint-enable @next/next/no-img-element */}
      {says && <figcaption>{says}</figcaption>}
    </figure>
  );
}

// Photos the landlord picks. They are sent only together with the answer.
function MyPhotos({ photos, onChange, onError }) {
  const t = useWords();
  const [busy, setBusy] = useState(false);
  async function pick(files) {
    setBusy(true);
    onError(files.length > MOST - photos.length ? t.tooMany(MOST) : null);
    const made = [];
    for (const f of files.slice(0, MOST - photos.length)) {
      try {
        const p = await photoFromFile(f);
        made.push({ ...p, url: URL.createObjectURL(p.blob) });
      } catch {
        onError(t.badPhoto);
      }
    }
    onChange([...photos, ...made]);
    setBusy(false);
  }
  const remove = (p) => { URL.revokeObjectURL(p.url); onChange(photos.filter((x) => x !== p)); };
  return (
    <fieldset>
      <legend>{t.yours}</legend>
      <p className={s.help}>{t.yoursHelp(MOST)}</p>
      {photos.length > 0 && (
        <div className={s.photos}>
          {photos.map((p, i) => (
            <figure key={p.id}>
              {/* eslint-disable-next-line @next/next/no-img-element -- still on this phone */}
              <img src={p.url} alt={t.yourPhoto(i + 1)} />
              <button type="button" className={s.remove} onClick={() => remove(p)}>{t.remove(i + 1)}</button>
            </figure>
          ))}
        </div>
      )}
      {photos.length < MOST && (
        <label className={s.add} aria-disabled={busy}>
          <input type="file" className="hush" accept="image/*" multiple disabled={busy} onChange={(e) => { pick([...e.target.files]); e.target.value = ""; }} />
          {busy ? t.reading : t.add}
        </label>
      )}
    </fieldset>
  );
}

function Ask({ data, rooms, problems, source, onDone }) {
  const t = useWords();
  const [photos, setPhotos] = useState([]);
  const [step, setStep] = useState(0); // which photo is on its way
  const arrived = useRef(new Set());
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
    if (side === "disagree" && !items.length && !reason.trim() && !photos.length) return setError(t.needReason);
    if (name.trim().length < 2) return setError(t.needName);
    setBusy(true);
    setError(null);
    try {
      const mine = side === "disagree" ? photos : [];
      for (const [i, p] of mine.entries()) {
        if (arrived.current.has(p.id)) continue; // sent before the internet went away
        setStep(i + 1);
        await source.sendPhoto(p);
        arrived.current.add(p.id);
      }
      setStep(0);
      onDone(await source.answer({ answer: side, name, reason, items, photos: mine.map((p) => p.id) }));
    } catch (err) {
      if (err.code === "answered") return onDone(await source.open());
      setError(err.offline ? t.notSent : t.error(err));
      setStep(0);
      setBusy(false);
    }
  }
  const choose = (x) => { setSide(x); setError(null); };

  return (
    <form className={s.ask} onSubmit={submit} noValidate>
      <h2>{t.ask}</h2>
      <p>{t.means(data.kind === "later")}</p>
      <div className={s.sides} role="group" aria-label={t.yourAnswer}>
        <button type="button" aria-pressed={side === "agree"} onClick={() => choose("agree")}>{t.agree}</button>
        <button type="button" aria-pressed={side === "disagree"} data-no onClick={() => choose("disagree")}>{t.disagree}</button>
      </div>
      {side === "disagree" && (
        <>
          <fieldset>
            <legend>{t.what}</legend>
            {choices.map((c) => (
              <label key={c.key} className={s.tick}>
                <input type="checkbox" checked={items.includes(c.key)} onChange={(e) => { setItems(e.target.checked ? [...items, c.key] : items.filter((x) => x !== c.key)); setError(null); }} />
                <span>{itemIn(t, data.rooms, c.key)}</span>
              </label>
            ))}
          </fieldset>
          <label className={s.field}><span>{t.differently}</span><textarea rows={3} maxLength={1000} value={reason} onChange={(e) => { setReason(e.target.value); setError(null); }} /></label>
          <MyPhotos photos={photos} onChange={setPhotos} onError={setError} />
        </>
      )}
      {side && (
        <>
          <label className={s.field}><span>{t.name}</span><input value={name} maxLength={60} autoComplete="name" onChange={(e) => { setName(e.target.value); setError(null); }} /></label>
          <p className={s.small}>{t.once(data.tenant || t.theTenant)}</p>
          <button className="button" disabled={busy}>{busy ? (step ? t.sendingPhoto(step, photos.length) : t.sending) : side === "agree" ? t.sendAgree : t.sendNo}</button>
        </>
      )}
      <p className={s.error} role="alert">{error}</p>
    </form>
  );
}

function Done({ data, source }) {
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
        {data.landlordPhotos.length > 0 && <div className={s.photos}>{data.landlordPhotos.map((p) => <Photo key={p.id} id={p.id} alt={t.added} source={source} />)}</div>}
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
  return (
    <form className={s.copy} onSubmit={submit} noValidate>
      {step === "email" ? (
        <label className={s.field}><span>{sentTo ? t.copyAgain : t.copy(hasPdf)}</span><input type="email" autoComplete="email" maxLength={120} value={email} onChange={(e) => { setEmail(e.target.value); setError(null); }} /></label>
      ) : (
        <label className={s.field}><span>{t.code(email)}</span><input inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, "")); setError(null); }} /></label>
      )}
      <button className="button" disabled={busy || (step === "code" && code.length !== 6)}>{busy ? t.wait : step === "email" ? t.sendCode : t.confirm}</button>
      <p className={s.error} role="alert">{error}</p>
    </form>
  );
}
