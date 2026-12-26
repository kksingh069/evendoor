"use client";
// The fields of one cut: what it is for, why, how much, and the bill.
import { compareHome } from "@/lib/home/moveout";
import { itemIn } from "@/lib/home/landlordWords";
import { readRupees, showRupees } from "@/lib/money";
import { MyPhotos } from "../landlord/Photos";
import { useWords } from "../landlord/language";
import s from "../landlord/landlord.module.css";
import m from "./settle.module.css";

export const BILLS = 3; // photos for one cut, the same as api/src/config.js

export default function CutFields({ n, cut, data, onChange, onDrop, onError }) {
  const t = useWords();
  const all = compareHome(data, data.photos);
  const changed = all.changed.map(({ room, check }) => `${room.id}/${check.id}`);
  const others = all.rooms.flatMap(({ room, checks }) => checks.map((c) => `${room.id}/${c.id}`)).filter((k) => !changed.includes(k));
  return (
    <div className={m.form}>
      <div className={m.head}>
        <h3>{t.cut(n)}</h3>
        {onDrop && <button type="button" className={s.link} onClick={onDrop}>{t.drop}</button>}
      </div>
      <label className={s.field}>
        <span>{t.place}</span>
        <select value={cut.place} onChange={(e) => onChange({ place: e.target.value })}>
          <option value="" disabled>{t.choose}</option>
          {[...changed, ...others].map((k) => <option key={k} value={k}>{itemIn(t, data.rooms, k)}</option>)}
          <option value="else">{t.else}</option>
        </select>
      </label>
      <label className={s.field}>
        <span>{t.why}</span>
        <input value={cut.why} maxLength={200} placeholder={t.whyHelp} onChange={(e) => onChange({ why: e.target.value })} />
      </label>
      <Amount label={t.amount} value={cut.amount} onChange={(amount) => onChange({ amount })} />
      <MyPhotos photos={cut.photos} most={BILLS} legend={t.bills} help={t.billsHelp} onChange={(photos) => onChange({ photos })} onError={onError} />
    </div>
  );
}

export function Amount({ label, value, onChange }) {
  return (
    <label className={`${s.field} ${m.money}`}>
      <span>{label}</span>
      <input inputMode="numeric" autoComplete="off" value={showRupees(value)} onChange={(e) => onChange(readRupees(e.target.value))} />
    </label>
  );
}
