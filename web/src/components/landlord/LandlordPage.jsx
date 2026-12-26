"use client";
// The sheet of paper around everything a landlord opens, with the switch between Hindi and English.
import { useState } from "react";
import { Words, keepLanguage, useWords } from "./language";
import s from "./landlord.module.css";

export default function LandlordPage({ words, children }) {
  const [lang, setLang] = useState(null);
  const t = words[lang ?? "en"];
  function other() {
    const next = lang === "hi" ? "en" : "hi";
    setLang(next);
    keepLanguage(next);
  }
  return (
    <Words.Provider value={t}>
      <main className={`leaf ${s.main} ${lang === "hi" ? s.hindi : ""}`} lang={t.lang}>
        {lang && (
          <button type="button" className={s.language} lang={lang === "hi" ? "en" : "hi"} onClick={other}>{t.other}</button>
        )}
        {children(setLang)}
      </main>
    </Words.Provider>
  );
}

// Shown until the link opens, or when it can't.
export function NotOpen({ error }) {
  const t = useWords();
  if (!error) return <p className={s.lead} role="status">Opening the report. <span lang="hi">रिपोर्ट खुल रही है।</span></p>;
  return (
    <>
      <h1>{error.offline ? t.noNet : t.noOpen}</h1>
      <p className={s.lead}>{error.offline ? t.noNetHelp : t.error(error)}</p>
      {error.offline && <button type="button" className="button" onClick={() => location.reload()}>{t.again}</button>}
    </>
  );
}
