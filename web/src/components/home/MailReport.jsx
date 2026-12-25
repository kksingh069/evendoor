"use client";
// Where the finished PDF is emailed: choose the address, confirm it once, see if it went.
import { useState } from "react";
import { showTime } from "@/lib/home/dates";
import { looksLikeEmail } from "@/lib/home/mail";
import * as store from "@/lib/home/store";
import s from "./home.module.css";

export default function MailReport({ home, pdf, confirmed, codeSent, sending, account }) {
  const [typing, setTyping] = useState(false); // a new address
  const [email, setEmail] = useState(home.email ?? account ?? "");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function run(work) {
    setBusy(true);
    setError(null);
    await work().catch((err) => setError(err.offline ? "This needs internet. Please try again when you are online." : err.message));
    setBusy(false);
  }
  function saveAddress(e) {
    e.preventDefault();
    if (!looksLikeEmail(email)) return setError("Please check this email address.");
    run(async () => {
      const known = await store.setEmail(home.id, email);
      setTyping(false);
      if (!known) await store.askCode(email);
    });
  }
  const sendCode = () => run(async () => { await store.askCode(home.email); setCode(""); });
  function confirm(e) {
    e.preventDefault();
    run(() => store.confirmEmail(home.email, code));
  }
  const say = <p className={s.error} role="alert">{error}</p>;
  const another = (label) => <button type="button" className={s.link} onClick={() => { setError(null); setEmail(home.email ?? account ?? ""); setTyping(true); }}>{label}</button>;

  if (typing || !home.email) {
    if (!typing) return <p className={s.mailline}>{another("Email me the PDF when it is made")}</p>;
    return (
      <form className={s.mail} onSubmit={saveAddress} noValidate>
        <label><span>Send the PDF to</span><input type="email" value={email} autoComplete="email" autoFocus maxLength={120} onChange={(e) => { setEmail(e.target.value); setError(null); }} /></label>
        <div className={s.row}>
          <button className="button" disabled={busy}>{busy ? "Saving" : "Use this address"}</button>
          <button type="button" className={s.link} onClick={() => { setError(null); setTyping(false); }}>Cancel</button>
        </div>
        {say}
      </form>
    );
  }
  if (!confirmed && codeSent) {
    return (
      <form className={s.mail} onSubmit={confirm} noValidate>
        <label><span>We sent a code to {home.email}</span><input className={s.code} inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={6} value={code} onChange={(e) => { setCode(e.target.value.replace(/\D/g, "")); setError(null); }} /><small>6 numbers. Look in Spam too.</small></label>
        <div className={s.row}>
          <button className="button" disabled={busy || code.length !== 6}>{busy ? "Checking" : "Confirm"}</button>
          <button type="button" className={s.link} disabled={busy} onClick={sendCode}>Send a new code</button>
          {another("Use another address")}
        </div>
        {say}
      </form>
    );
  }
  if (!confirmed) {
    return (
      <div className={s.mail}>
        <p><b>Confirm {home.email}</b><br />We send a code once, so nobody can use Evendoor to email strangers. Then the PDF can go there.</p>
        <div className={s.row}>
          <button type="button" className="button" disabled={busy} onClick={sendCode}>{busy ? "Sending" : "Email me a code"}</button>
          {another("Use another address")}
        </div>
        {say}
      </div>
    );
  }
  const again = <button type="button" className={s.link} onClick={() => store.mailAgain(pdf.id)}>Send it again</button>;
  return (
    <div className={s.mailline}>
      <p role="status">
        {!pdf ? `The PDF will also be emailed to ${home.email}.`
          : sending ? `Emailing the PDF to ${home.email}`
          : pdf.mailError ? <span className={s.bad}>{pdf.mailError}</span>
          : pdf.mailedAt ? `Emailed to ${pdf.mailTo}, ${showTime(pdf.mailedAt)}. If you don't see it, look in Spam.`
          : pdf.mailTo ? (navigator.onLine ? `Getting ready to email the PDF to ${home.email}` : `The PDF will be emailed to ${home.email} when you are online.`)
          : `This PDF was not emailed yet.`}
      </p>
      <div className={s.row}>
        {pdf && !sending && (pdf.mailError || pdf.mailedAt || !pdf.mailTo) && (pdf.mailedAt || pdf.mailError ? again : <button type="button" className={s.link} onClick={() => store.mailAgain(pdf.id)}>Email it now</button>)}
        {another("Change the address")}
      </div>
    </div>
  );
}
