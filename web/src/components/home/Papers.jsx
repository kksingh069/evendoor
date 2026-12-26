"use client";
// Papers kept with a home: the reports, the rent agreement, receipts and bills.
import { useState } from "react";
import { fingerprint, photoFromFile } from "@/lib/home/photo";
import { showDay, showTime } from "@/lib/home/dates";
import * as store from "@/lib/home/store";
import s from "./home.module.css";

const KIND = { agreement: "Rent agreement", receipt: "Deposit receipt", bill: "Bill or quote", other: "Something else" };
const MAX_MB = 15;

export function download(paper) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(paper.blob);
  a.download = paper.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  store.usedPaper(paper.id);
}

export default function Papers({ home, papers, signedIn }) {
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState(null);
  const [sure, setSure] = useState(null);

  async function add(kind, files) {
    setError(null);
    for (const f of files) {
      try {
        const isPdf = f.type === "application/pdf" || /\.pdf$/i.test(f.name);
        if (isPdf && f.size > MAX_MB * 1024 * 1024) throw new Error(`“${f.name}” is over ${MAX_MB} MB. Please choose a smaller file.`);
        if (!isPdf && !f.type.startsWith("image/")) throw new Error(`“${f.name}” is not a PDF or a photo.`);
        const photo = isPdf ? null : await photoFromFile(f);
        const blob = isPdf ? new Blob([await f.arrayBuffer()], { type: "application/pdf" }) : photo.blob;
        await store.addPaper(home.id, { kind, name: isPdf ? f.name : `${f.name.replace(/\.\w+$/, "")}.jpg`, type: isPdf ? "application/pdf" : "image/jpeg", blob, sha: isPdf ? await fingerprint(blob) : photo.sha });
      } catch (err) {
        setError(err.name === "QuotaExceededError" ? "This phone is full. Please free some space and try again." : err.message);
      }
    }
    setAdding(false);
  }

  return (
    <div className={s.papers}>
      <h2>Papers</h2>
      <p>Keep the rent agreement and the deposit receipt here, so they are easy to find when you move out.</p>
      {papers.length > 0 && (
        <ul>
          {papers.map((p) => (
            <li key={p.id}>
              <button type="button" className={s.paper} onClick={() => download(p)}>
                <strong>{p.kind === "report" ? "Report" : KIND[p.kind]}</strong>
                <span>{p.name}</span>
                <small>{p.kind === "report" ? (p.sealedAt ? `Dated ${showTime(p.sealedAt)}` : "Not dated yet") : `Added ${showDay(p.made)}`}{signedIn && (p.received ? ". Safe copy saved" : ". Not in your account yet")}</small>
              </button>
              {sure === p.id ? (
                <button type="button" className={s.drop} onClick={() => { setSure(null); store.deletePaper(p.id); }}>Yes, delete</button>
              ) : <button type="button" className={s.drop} aria-label={`Delete ${p.name}`} onClick={() => setSure(p.id)}>Delete</button>}
            </li>
          ))}
        </ul>
      )}
      {adding ? (
        <div className={s.options}>
          {Object.entries(KIND).map(([id, label]) => (
            <label key={id} className={s.pick}>{label}<input type="file" accept="application/pdf,image/*,.pdf" multiple onChange={(e) => { add(id, [...e.target.files]); e.target.value = ""; }} /></label>
          ))}
        </div>
      ) : <button type="button" className={s.link} onClick={() => setAdding(true)}>Add a paper</button>}
      <p className={s.error} role="alert">{error}</p>
      <p className={s.quiet}>{signedIn ? `Papers are in private storage, and only your account can open them.${(home.approvals ?? []).some((a) => !a.closed) ? " Your landlord's link opens just the report." : ""}` : "Papers stay on this phone until you sign in."}</p>
    </div>
  );
}
