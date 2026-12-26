"use client";
// Works out a PDF's fingerprint in the browser and asks when we first saw it.
import { useState } from "react";
import { fingerprint } from "@/lib/home/photo";
import { sealOf } from "@/lib/home/remote";
import s from "./home.module.css";

const time = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" });

export default function Verify() {
  const [answer, setAnswer] = useState(null);

  async function check(file) {
    if (!file) return;
    setAnswer({ kind: "busy" });
    try {
      const seal = await sealOf(await fingerprint(file));
      setAnswer(seal ? { kind: "same", at: seal.sealedAt, landlord: seal.landlord, name: file.name } : { kind: "unknown", name: file.name });
    } catch {
      setAnswer({ kind: "error" });
    }
  }

  return (
    <main className="beside" onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); check(e.dataTransfer.files[0]); }}>
      <h1>Was this report changed?</h1>
      <p className={s.lead}>Choose the PDF you received. If even one letter or photo was changed after it was made, you will see it here.</p>
      <label className={`button ${s.file} ${s.choose}`}>
        Choose the PDF
        <input type="file" accept="application/pdf,.pdf" onChange={(e) => { check(e.target.files[0]); e.target.value = ""; }} />
      </label>
      <div className={s.verdict} role="status">
        {answer?.kind === "busy" && <p>Checking…</p>}
        {answer?.kind === "same" && (
          <div data-good>
            <h2>Not changed</h2>
            <p>{answer.name} is exactly the file we first saw on <b>{time.format(new Date(answer.at))}</b>.</p>
            {answer.landlord && <p>Through Evendoor, someone with the landlord&apos;s link <b>{answer.landlord.answer === "agree" ? "agreed to it" : "disagreed with it"}</b> on {time.format(new Date(answer.landlord.at))}.</p>}
          </div>
        )}
        {answer?.kind === "unknown" && (
          <div data-bad>
            <h2>We don&apos;t know this file</h2>
            <p>Either it was changed after it was made, or it was made without internet and never dated. Ask the sender for the original file, sent as a document and not as pictures.</p>
          </div>
        )}
        {answer?.kind === "error" && <p>We couldn&apos;t check it right now. Please look at your internet and try again.</p>}
      </div>
      <p className={s.quiet}>The PDF stays on your device. Only its fingerprint, a code of 64 letters and numbers, is sent. A date here proves when the file existed. It does not prove that what the file says is true.</p>
    </main>
  );
}
