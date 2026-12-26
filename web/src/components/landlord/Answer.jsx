"use client";
// The landlord's one answer: agree, or disagree with a reason and their own photos.
import { useRef, useState } from "react";
import { itemIn } from "@/lib/home/landlordWords";
import { MyPhotos } from "./Photos";
import { useWords } from "./language";
import s from "./landlord.module.css";

export default function Answer({ data, rooms, source, onDone }) {
  const t = useWords();
  const [side, setSide] = useState(null);
  const [name, setName] = useState("");
  const [reason, setReason] = useState("");
  const [items, setItems] = useState([]);
  const [photos, setPhotos] = useState([]);
  const arrived = useRef(new Set()); // photos the server already has
  const [step, setStep] = useState(0); // which photo is on its way
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const checks = rooms.flatMap((r) => r.checks);
  const isProblem = (c) => c.state === "problem";
  const choices = [...checks.filter(isProblem), ...checks.filter((c) => !isProblem(c))]; // problems first
  const agrees = side === "agree";

  // Every change also clears the old error.
  const change = (set) => (value) => { set(value); setError(null); };
  const choose = change(setSide);
  const tick = (key, on) => change(setItems)(on ? [...items, key] : items.filter((x) => x !== key));

  async function sendPhotos() {
    for (const [i, p] of photos.entries()) {
      if (arrived.current.has(p.id)) continue; // sent before the internet went away
      setStep(i + 1);
      await source.sendPhoto(p);
      arrived.current.add(p.id);
    }
    setStep(0);
    return photos.map((p) => p.id);
  }
  async function submit(e) {
    e.preventDefault();
    if (!agrees && !items.length && !reason.trim() && !photos.length) return setError(t.needReason);
    if (name.trim().length < 2) return setError(t.needName);
    setBusy(true);
    setError(null);
    try {
      const sent = agrees ? [] : await sendPhotos();
      onDone(await source.answer({ answer: side, name, reason, items, photos: sent }));
    } catch (err) {
      if (err.code === "answered") return onDone(await source.open());
      setError(err.offline ? t.notSent : t.error(err));
      setStep(0);
      setBusy(false);
    }
  }

  let button = agrees ? t.sendAgree : t.sendNo;
  if (busy) button = step ? t.sendingPhoto(step, photos.length) : t.sending;

  return (
    <form className={s.ask} onSubmit={submit} noValidate>
      <h2>{t.ask}</h2>
      <p>{t.means(data.kind === "later")}</p>
      <div className={s.sides} role="group" aria-label={t.yourAnswer}>
        <button type="button" aria-pressed={agrees} onClick={() => choose("agree")}>{t.agree}</button>
        <button type="button" aria-pressed={side === "disagree"} data-no onClick={() => choose("disagree")}>{t.disagree}</button>
      </div>
      {side === "disagree" && (
        <>
          <fieldset>
            <legend>{t.what}</legend>
            {choices.map((c) => (
              <label key={c.key} className={s.tick}>
                <input type="checkbox" checked={items.includes(c.key)} onChange={(e) => tick(c.key, e.target.checked)} />
                <span>{itemIn(t, data.rooms, c.key)}</span>
              </label>
            ))}
          </fieldset>
          <label className={s.field}>
            <span>{t.differently}</span>
            <textarea rows={3} maxLength={1000} value={reason} onChange={(e) => change(setReason)(e.target.value)} />
          </label>
          <MyPhotos photos={photos} onChange={setPhotos} onError={setError} />
        </>
      )}
      {side && (
        <>
          <label className={s.field}>
            <span>{t.name}</span>
            <input value={name} maxLength={60} autoComplete="name" onChange={(e) => change(setName)(e.target.value)} />
          </label>
          <p className={s.small}>{t.once(data.tenant || t.theTenant)}</p>
          <button className="button" disabled={busy}>{button}</button>
        </>
      )}
      <p className={s.error} role="alert">{error}</p>
    </form>
  );
}
