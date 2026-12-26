"use client";
// The first and the last day side by side, for the landlord. What changed comes first.
import { compareHome } from "@/lib/home/moveout";
import { itemIn } from "@/lib/home/landlordWords";
import { Photo } from "../landlord/Photos";
import { useWords } from "../landlord/language";
import s from "../landlord/landlord.module.css";
import m from "./settle.module.css";

export default function Changes({ data, source }) {
  const t = useWords();
  const { rooms, changed } = compareHome(data, data.photos);
  return (
    <>
      <h2>{t.changed(changed.length)}</h2>
      {changed.map(({ room, check }) => (
        <Change key={room.id + check.id} c={check} title={itemIn(t, data.rooms, `${room.id}/${check.id}`)} source={source} />
      ))}
      <h2>{t.rest(changed.length > 0)}</h2>
      {rooms.filter((r) => r.checks.length).map(({ room, checks }) => (
        <details key={room.id} className={s.room}>
          <summary><span>{t.room(room)}</span></summary>
          {checks.map((c) => <Change key={c.id} c={c} title={t.check(c.id)} source={source} />)}
        </details>
      ))}
    </>
  );
}

function Change({ c, title, source }) {
  const t = useWords();
  const wordsOf = ({ kinds, note }) => [kinds.map(t.kind).join(", "), note].filter(Boolean).join(t.stop);
  const print = (p, says) => p && <Photo key={p.id} id={p.id} alt={`${title}. ${says}`} says={`${says}: ${t.day(p.taken)}`} source={source} />;
  return (
    <div className={s.check} data-problem={c.now.state === "changed" || undefined}>
      <h3>{title}</h3>
      {wordsOf(c.now) && <p>{wordsOf(c.now)}</p>}
      {c.was.state === "problem" && <p><b>{t.was}:</b> {wordsOf(c.was) || t.problem}</p>}
      {c.pairs.map(({ before, after }) => (
        <div key={before.id} className={`${s.photos} ${m.pair}`}>{print(before, t.before)}{print(after, t.after)}</div>
      ))}
      {c.extra.length > 0 && <div className={`${s.photos} ${m.pair}`}>{c.extra.map((p) => print(p, t.after))}</div>}
    </div>
  );
}
