"use client";
// When the deposit doesn't come back: fill in what is missing, read the letter, make the PDF.
import { useState } from "react";
import { showDay, today } from "@/lib/home/dates";
import { DAYS, lastDay, letterMessage, missingIn, writeLetter } from "@/lib/home/letter";
import { readRupees, showRupees } from "@/lib/money";
import MakePdf from "../MakePdf";
import LetterText from "./LetterText";
import s from "../home.module.css";
import m from "./letter.module.css";

export default function Letter({ home, papers }) {
  const pdf = papers.find((p) => p.kind === "letter");
  const [open, setOpen] = useState(Boolean(pdf));
  const now = today();
  if (home.moveOut.day > now) return null; // the keys are not back yet
  return (
    <div className={s.papers}>
      <h2>If the money doesn&apos;t come</h2>
      <p>Write to your landlord with the amount, a last date and the papers you have. The app fills in what it knows.</p>
      {open ? <Fill home={home} papers={papers} pdf={pdf} now={now} /> : (
        <div className={s.row}><button type="button" className="button" onClick={() => setOpen(true)}>Write the letter</button></div>
      )}
    </div>
  );
}

function Fill({ home, papers, pdf, now }) {
  const [typed, setTyped] = useState({}); // only what the person changed; the rest follows the home
  const form = {
    tenant: home.tenant ?? "", owner: home.settlement?.name ?? home.owner ?? "", address: home.name, ownerAddress: "",
    deposit: null, paid: null, days: 15, up: false, hindi: true, today: now, ...typed,
  };
  const change = (x) => setTyped({ ...typed, ...x });
  const field = (key, max) => ({ value: form[key], maxLength: max, onChange: (e) => change({ [key]: e.target.value }) });
  const money = (key) => ({ inputMode: "numeric", autoComplete: "off", value: showRupees(form[key]), onChange: (e) => change({ [key]: readRupees(e.target.value) }) });
  const missing = missingIn(home, form);

  async function make() {
    const { makeLetterPdf, letterPdfName } = await import("@/lib/home/pdfLetter");
    return { blob: await makeLetterPdf(home, papers, form), name: letterPdfName(home) };
  }
  return (
    <>
      <div className={m.fields}>
        <label><span>Your full name</span><input autoComplete="name" {...field("tenant", 60)} /></label>
        <label><span>Your landlord&apos;s name</span><input {...field("owner", 60)} /></label>
        <label><span>Full address of the home you rented</span><textarea rows={2} {...field("address", 200)} /></label>
        <label><span>Your landlord&apos;s address, if you post it</span><textarea rows={2} {...field("ownerAddress", 200)} /></label>
        {!home.settlement && <label><span>The deposit you paid, in rupees</span><input {...money("deposit")} /></label>}
        <label><span>Already returned to you, in rupees</span><input {...money("paid")} /></label>
      </div>
      <fieldset className={m.days}>
        <legend>Last date to pay: {showDay(lastDay(now, form.days))}</legend>
        {DAYS.map((d) => <button key={d} type="button" aria-pressed={form.days === d} onClick={() => change({ days: d })}>{d} days</button>)}
      </fieldset>
      <label className={s.inHindi}>
        <input type="checkbox" checked={form.hindi} onChange={(e) => change({ hindi: e.target.checked })} />
        Add a copy in Hindi
      </label>
      <label className={s.inHindi}>
        <input type="checkbox" checked={form.up} onChange={(e) => change({ up: e.target.checked })} />
        The home is in a town or city in Uttar Pradesh
      </label>
      {form.up && <p className={s.quiet}>The letter now names the state&apos;s rule on deposits. Leave it out if the home belongs to the government, your employer, or a religious or charitable trust.</p>}

      {missing ? <p className={m.missing}>{missing}</p> : (
        <>
          <LetterText letter={writeLetter(home, papers, form)} />
          {form.hindi && <details className={m.hindi}><summary>Read the Hindi copy</summary><LetterText letter={writeLetter(home, papers, form, "hi")} /></details>}
          <p className={s.quiet}>This is your own letter, not legal advice. Please read every line and send it only if it is true.</p>
          <MakePdf home={home} kind="letter" pdf={pdf} make={make} ready="Your letter is ready and dated. If you change something above, make it again." />
        </>
      )}
      {pdf && !missing && <Next form={form} />}
    </>
  );
}

function Next({ form }) {
  const whatsapp = (lang) => `https://wa.me/?text=${encodeURIComponent(letterMessage(form, lang))}`;
  return (
    <div className={m.next}>
      <h3>How to send it</h3>
      <ol>
        <li>Send the PDF on WhatsApp, with a message <a href={whatsapp("en")} target="_blank" rel="noreferrer">in English</a> or <a href={whatsapp("hi")} target="_blank" rel="noreferrer">in Hindi</a>. Keep the chat.</li>
        <li>Print it, write where the money should go, and sign it. Send it by Speed Post or registered post, and keep the receipt.</li>
        <li>If nothing comes by the last date, call the free legal aid number <a href="tel:15100">15100</a>, or visit the District Legal Services Authority at your district court. Ask about a Lok Adalat before a court case. It has no fee.</li>
        <li>Don&apos;t wait too long. A court case for money usually has to start within three years.</li>
      </ol>
    </div>
  );
}
