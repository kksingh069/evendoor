"use client";
// What the landlord opens from their link: the report, room by room.
// Answer.jsx is the question at the end, and Done.jsx is what stands there once they answered.
import { useEffect, useState } from "react";
import { ROOMS, answer as checkOf } from "@/lib/home/checklist";
import { WORDS, itemIn } from "@/lib/home/landlordWords";
import { landlordSource } from "@/lib/home/remote";
import Answer from "./Answer";
import Done from "./Done";
import LandlordPage, { NotOpen } from "./LandlordPage";
import PdfLink from "./PdfLink";
import { Photo } from "./Photos";
import { firstLanguage, useWords } from "./language";
import s from "./landlord.module.css";

export default function Landlord() {
  return <LandlordPage words={WORDS}>{(onLanguage) => <Report onLanguage={onLanguage} />}</LandlordPage>;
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

  if (!data) return <NotOpen error={error} />;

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
