"use client";
import { useState } from "react";
import { HOME } from "@/lib/survey";
import { cleanEmail, looksLikeEmail } from "@/lib/home/mail";
import { addHome } from "@/lib/home/store";
import s from "./home.module.css";

const today = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

export default function NewHome({ first, account }) {
  const [a, setA] = useState(() => ({ name: "", homeType: null, kind: "movein", moveIn: today(), tenant: "", owner: "", email: null }));
  const [error, setError] = useState(null);
  const email = a.email ?? account ?? ""; // their own address, until they type another
  const change = (x) => { setA({ ...a, ...x }); setError(null); };

  async function save(e) {
    e.preventDefault();
    if (!a.name.trim()) return setError("Please give this home a name.");
    if (!a.homeType) return setError("Please choose the type of home.");
    if (!a.moveIn) return setError("Please choose the date.");
    if (email.trim() && !looksLikeEmail(email)) return setError("Please check the email address, or leave it empty.");
    try {
      const id = await addHome({ ...a, name: a.name.trim(), tenant: a.tenant.trim() || null, owner: a.owner.trim() || null, email: cleanEmail(email) || null });
      location.replace(`#/h/${id}`);
    } catch {
      setError("This phone could not save it. Please free some space and try again.");
    }
  }

  return (
    <form className={s.form} onSubmit={save} noValidate>
      {!first && <a href="#/" className={s.back}>My homes</a>}
      <h1>Your new home</h1>
      <label>
        <span>Name or address</span>
        <input value={a.name} maxLength={80} autoComplete="off" onChange={(e) => change({ name: e.target.value })} />
        <small>Printed on the report. Like Flat 302, Green Park.</small>
      </label>
      <fieldset>
        <legend>Type of home</legend>
        <div className={s.options}>
          {Object.entries(HOME).map(([id, label]) => <button key={id} type="button" aria-pressed={a.homeType === id} onClick={() => change({ homeType: id })}>{label}</button>)}
        </div>
      </fieldset>
      <fieldset>
        <legend>When are you doing this?</legend>
        <div className={s.options}>
          <button type="button" aria-pressed={a.kind === "movein"} onClick={() => change({ kind: "movein", moveIn: today() })}>Moving in now</button>
          <button type="button" aria-pressed={a.kind === "later"} onClick={() => change({ kind: "later" })}>I already live here</button>
        </div>
        {a.kind === "later" && <p className={s.quiet}>Still useful. The report will clearly say it was started after you moved in.</p>}
      </fieldset>
      <label>
        <span>{a.kind === "later" ? "Date you moved in" : "Move-in date"}</span>
        <input type="date" value={a.moveIn} onChange={(e) => change({ moveIn: e.target.value })} />
      </label>
      <label>
        <span>Your email (optional)</span>
        <input type="email" value={email} maxLength={120} autoComplete="email" onChange={(e) => change({ email: e.target.value })} />
        <small>We send the finished PDF here, with a list of the problems you marked.</small>
      </label>
      <details>
        <summary>Add names for the report (optional)</summary>
        <label><span>Your name</span><input value={a.tenant} maxLength={60} autoComplete="name" onChange={(e) => change({ tenant: e.target.value })} /></label>
        <label><span>Owner&apos;s name</span><input value={a.owner} maxLength={60} autoComplete="off" onChange={(e) => change({ owner: e.target.value })} /></label>
      </details>
      <p className={s.error} role="alert">{error}</p>
      <button className="button">Start with the rooms</button>
    </form>
  );
}
