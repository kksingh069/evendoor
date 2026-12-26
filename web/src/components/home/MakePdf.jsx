"use client";
// The buttons under a report: make the PDF, send it, save it.
import { useState } from "react";
import { fingerprint } from "@/lib/home/photo";
import * as store from "@/lib/home/store";
import { download } from "./Papers";
import s from "./home.module.css";

const asFile = (parts, name) => new File(parts, name, { type: "application/pdf" });

// `make(say)` returns { blob, name }. `pdf` is the newest one, and `old` means something changed after it.
export default function MakePdf({ home, kind, pdf, old, unfinished, ready, make }) {
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);

  async function start() {
    setError(null);
    setBusy("Making the PDF");
    try {
      const { blob, name } = await make(setBusy);
      await store.addPaper(home.id, { kind, name, type: "application/pdf", blob, sha: await fingerprint(blob) });
    } catch (err) {
      console.error(err);
      setError("The PDF could not be made. Please close other apps and try again. Your photos are safe.");
    }
    setBusy(null);
  }
  async function share() {
    try {
      await navigator.share({ files: [asFile([pdf.blob], pdf.name)], title: pdf.name });
      store.usedPaper(pdf.id);
    } catch (err) {
      if (err.name !== "AbortError") download(pdf);
    }
  }
  const canShare = typeof navigator !== "undefined" && navigator.canShare?.({ files: [asFile([""], "report.pdf")] });

  let words = ready;
  if (old) words = "You changed something after this PDF was made. Make it again before you send it.";
  else if (!pdf?.sealedAt) words = "Your PDF is ready. Its date will be added when you are online, so keep this page open once you have internet.";
  let label = "Make the PDF";
  if (pdf) label = "Make the PDF again";
  else if (unfinished) label = "Make the PDF anyway";

  return (
    <>
      {pdf && !busy && (
        <div className={s.ready}>
          <p>{words}</p>
          <div className={s.row}>
            {canShare && <button type="button" className="button" onClick={share}>Send the PDF</button>}
            <button type="button" className={canShare ? s.link : "button"} onClick={() => download(pdf)}>Save the PDF</button>
          </div>
        </div>
      )}
      {busy
        ? <p role="status">{busy}</p>
        : <button type="button" className={pdf && !old ? s.link : "button"} onClick={start}>{label}</button>}
      <p className={s.error} role="alert">{error}</p>
    </>
  );
}
