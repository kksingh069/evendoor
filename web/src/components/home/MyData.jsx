"use client";
// Everything a person saved, in one file. Opens with a private link (the code after #),
// or for whoever is signed in.
import { useEffect, useState } from "react";
import Link from "next/link";
import { dataSource } from "@/lib/home/remote";
import s from "./home.module.css";

const many = (n, one) => `${n} ${n === 1 ? one : `${one}s`}`;

export default function MyData() {
  const [source, setSource] = useState(null);
  const [homes, setHomes] = useState(null);
  const [error, setError] = useState(null);
  const [step, setStep] = useState(null); // { done, of } while it works, then { file, files, failed }

  useEffect(() => {
    const from = dataSource(location.hash.slice(1));
    from.list().then((h) => { setSource(from); setHomes(h); }, setError);
  }, []);

  async function download() {
    setError(null);
    setStep({ done: 0, of: 0 });
    try {
      const { makeZip } = await import("@/lib/home/export");
      const out = await makeZip(homes, source, (done, of) => setStep({ done, of }));
      const a = document.createElement("a");
      a.href = URL.createObjectURL(out.blob);
      a.download = "Evendoor - my data.zip";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      setStep({ finished: true, ...out, blob: null });
    } catch (err) {
      setStep(null);
      setError(err);
    }
  }

  const working = step && !step.finished;
  return (
    <main className="beside">
      {!homes && !error && <p role="status">Opening your homes</p>}
      {!homes && error && (
        error.code === "link_over" ? <><h1>This link no longer works</h1><p className={s.lead}>A link works for 48 hours, and a newer one replaces it. Reply to the email it came in and ask for a new one.</p></>
          : error.code === "signed_out" ? <><h1>Sign in to download your data</h1><p className={s.lead}>Use the Google account you saved your homes with.</p><Link className={`button ${s.open}`} href="/sign-in">Sign in</Link></>
          : <><h1>We couldn&apos;t open your homes</h1><p className={s.lead}>Please check your internet and reload this page.</p></>
      )}
      {homes?.length === 0 && <><h1>Nothing is saved</h1><p className={s.lead}>There are no homes in this account.</p></>}
      {homes?.length > 0 && (
        <>
          <h1>Download everything you saved</h1>
          <ul className={s.steps}>
            {homes.map((h) => <li key={h.id}><b>{h.name}</b><br />{many(h.photos.length, "photo")}, {many(h.papers.length, "paper")} and your notes</li>)}
          </ul>
          <button type="button" className="button" disabled={Boolean(working)} onClick={download}>{working ? (step.of ? `Getting ${step.done} of ${step.of}` : "Starting") : "Download as one ZIP file"}</button>
          <p className={s.error} role="alert">{error && (error.code === "link_over" ? "This link has just expired. Please ask for a new one." : "The download stopped. Please check your internet and try again.")}</p>
          <p role="status">{step?.finished && (step.failed ? `The file is ready, but ${many(step.failed, "file")} could not be read. Please tell us, so we can look.` : `The file is ready, with ${many(step.files, "file")} and your notes. Keep it somewhere safe.`)}</p>
          <p className={s.quiet}>The file can hold your rent agreement and other private papers. Please don&apos;t share it, and don&apos;t forward the link.</p>
        </>
      )}
    </main>
  );
}
