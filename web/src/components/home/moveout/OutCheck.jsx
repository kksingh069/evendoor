"use client";
// One check on the last day: the photo pairs, then "same" or "changed".
import { CHECKS } from "@/lib/home/checklist";
import Pair, { AddPhoto, Print } from "./Pair";
import * as store from "@/lib/home/store";
import s from "../home.module.css";
import m from "./moveout.module.css";

const wasWords = ({ state, kinds, note }) => {
  if (state === "ok") return "At move-in: fine.";
  if (state !== "problem") return null;
  return `Already there at move-in: ${[kinds.join(", "), note.trim()].filter(Boolean).join(". ") || "a problem"}`;
};

export default function OutCheck({ c, onCamera, onFiles, onChange }) {
  const { name, kinds } = CHECKS[c.id];
  const { state, kinds: chosen, note } = c.now;
  const toggle = (k) => onChange({ kinds: chosen.includes(k) ? chosen.filter((x) => x !== k) : [...chosen, k] });
  return (
    <li data-state={state ?? "none"}>
      <h2>{name}</h2>
      {wasWords(c.was) && <p>{wasWords(c.was)}</p>}
      {c.pairs.map((pair) => (
        <Pair key={pair.before.id} name={name} pair={pair} onCamera={() => onCamera(pair.before.id)} onFiles={(f) => onFiles(pair.before.id, f)} />
      ))}
      {c.extra.length > 0 && (
        <div className={m.pair}>
          {c.extra.map((p) => <Print key={p.id} photo={p} alt={`${name}, new photo`} words="Move-out" onDelete={() => store.deletePhoto(p.id)} />)}
        </div>
      )}
      <AddPhoto label={c.pairs.length ? "Show something new" : "Take a photo"} name={name} onCamera={() => onCamera(null)} onFiles={(f) => onFiles(null, f)} />
      <div className={s.verdicts} role="group" aria-label={`${name}: did it change?`}>
        <button type="button" aria-pressed={state === "same"} onClick={() => onChange({ state: "same", kinds: [], note: "" })}>Same</button>
        <button type="button" data-bad aria-pressed={state === "changed"} onClick={() => onChange({ state: "changed" })}>Changed</button>
      </div>
      {state === "changed" && (
        <div className={s.what}>
          <div className={s.kinds} role="group" aria-label="What is different?">
            {kinds.map((k) => <button key={k} type="button" aria-pressed={chosen.includes(k)} onClick={() => toggle(k)}>{k}</button>)}
          </div>
          <label>
            <span>What is different, and why?</span>
            <textarea rows={2} maxLength={300} defaultValue={note} onChange={(e) => onChange({ note: e.target.value })} />
          </label>
          <p className={s.quiet}>Be honest here. Paint that faded over the years, or a tap that wore out, is worth writing down too.</p>
        </div>
      )}
      {state === null && c.photo && <p className={s.quiet}>Is it the same as before, or did it change?</p>}
    </li>
  );
}
