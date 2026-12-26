"use client";
// What the landlord opens from their link: the report, room by room.
// Answer.jsx is the question at the end, and Done.jsx is what stands there once they answered.
import { useEffect, useState } from "react";
import { ROOMS, answer as checkOf } from "@/lib/home/checklist";
import { WORDS, itemIn } from "@/lib/home/landlordWords";
import { landlordSource } from "@/lib/home/remote";
import Answer from "./Answer";
import Done from "./Done";
import { Photo } from "./Photos";
import { Words, firstLanguage, keepLanguage, useWords } from "./language";
import s from "./landlord.module.css";

export default function Landlord() {
  const [lang, setLang] = useState(null);
  const t = WORDS[lang ?? "en"];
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
        <Report onLanguage={setLang} />
      </main>
    </Words.Provider>
  );
}

// Each room with the checks that have something to show.
function roomsOf(data) {
  const checkIn = (room, id) => ({
    id,
    key: `${room.id}/${id}`,
    ...checkOf(room, id),
    photos: data.photos.filter((p) => p.room === room.id && p.check === id),
  });
  return data.rooms
    .map((room) => ({ room, checks: ROOMS[room.type].checks.map((id) => checkIn(room, id)) }))
    .map(({ room, checks }) => ({ room, checks: checks.filter((c) => c.state || c.photos.length) }))
    .filter((r) => r.checks.length);
}

function Report({ onLanguage }) {
  const t = useWords();
  const [source, setSource] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const from = landlordSource(location.hash.slice(1));
    from.open().then((d) => { setSource(from); setData(d); }, setError).finally(() => onLanguage(firstLanguage()));
  }, [onLanguage]);

  if (error) {
    return (
      <>
        <h1>{error.offline ? t.noNet : t.noOpen}</h1>
        <p className={s.lead}>{error.offline ? t.noNetHelp : t.error(error)}</p>
        {error.offline && <button type="button" className="button" onClick={() => location.reload()}>{t.again}</button>}
      </>
    );
  }
  if (!data) return <p className={s.lead} role="status">Opening the report. <span lang="hi">रिपोर्ट खुल रही है।</span></p>;

  const rooms = roomsOf(data);
  const problems = rooms.flatMap((r) => r.checks).filter((c) => c.state === "problem");
  const day = t.day(data.kind === "later" ? data.sealed ?? data.sent : data.moveIn);

  return (
    <>
      {data.own && <p className={s.own}><b>{t.own}</b> {t.ownHelp}</p>}
      <h1>{data.name}</h1>
      <p className={s.lead}>{t.intro(data, data.tenant || t.tenant, day)}</p>
      <PdfLink data={data} source={source} />

      <h2>{t.problems(problems.length)}</h2>
      {problems.map((c) => <Check key={c.key} c={c} title={itemIn(t, data.rooms, c.key)} source={source} />)}

      <h2>{t.every}</h2>
      {rooms.map(({ room, checks }) => (
        <details key={room.id} className={s.room}>
          <summary>
            <span>{t.room(room)}</span> <small>{t.photos(checks.reduce((n, c) => n + c.photos.length, 0))}</small>
          </summary>
          {checks.map((c) => <Check key={c.key} c={c} title={t.check(c.id)} source={source} />)}
        </details>
      ))}

      {data.answer && <Done data={data} source={source} />}
      {!data.answer && !data.own && <Answer data={data} rooms={rooms} source={source} onDone={setData} />}
    </>
  );
}

function PdfLink({ data, source }) {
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

function Check({ c, title, source }) {
  const t = useWords();
  const words = [c.kinds.map(t.kind).join(", "), c.note].filter(Boolean).join(t.stop);
  return (
    <div className={s.check} data-problem={c.state === "problem" || undefined}>
      <h3>{title}</h3>
      <p>{words || (c.state === "ok" ? t.fine : c.state === "problem" ? t.problem : t.photoOnly)}</p>
      {c.photos.length > 0 && (
        <div className={s.photos}>
          {c.photos.map((p) => {
            const says = p.source === "camera" ? t.taken(t.time(p.taken)) : t.gallery;
            return <Photo key={p.id} id={p.id} alt={`${title}. ${words}`} says={says} source={source} />;
          })}
        </div>
      )}
    </div>
  );
}
