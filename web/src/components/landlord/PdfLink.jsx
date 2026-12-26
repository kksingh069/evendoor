"use client";
// Saves the PDF that belongs to the link.
import { useState } from "react";
import { useWords } from "./language";
import s from "./landlord.module.css";

export default function PdfLink({ data, source }) {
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
