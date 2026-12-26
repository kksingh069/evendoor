"use client";
// The landlord's first answer: return it all, or a list of cuts.
import { useState } from "react";
import { sumOf, useSubmit } from "./useSubmit";
import { useWords } from "../landlord/language";
import { Row } from "./Bill";
import CutFields from "./CutFields";
import s from "../landlord/landlord.module.css";
import m from "./settle.module.css";

const MOST = 15; // cuts, the same as api/src/config.js
const newCut = () => ({ id: crypto.randomUUID(), place: "", why: "", amount: null, photos: [] });

export default function FirstList({ data, source, onDone }) {
  const t = useWords();
  const [some, setSome] = useState(null); // null: not chosen yet
  const [cuts, setCuts] = useState([]);
  const [name, setName] = useState("");
  const { busy, button, error, setError, submit } = useSubmit({ source, data, onDone });
  const used = some ? cuts : [];
  const sum = sumOf(used);

  const choose = (yes) => {
    setSome(yes);
    setError(null);
    if (yes && !cuts.length) setCuts([newCut()]);
  };
  const change = (id, x) => { setCuts(cuts.map((c) => (c.id === id ? { ...c, ...x } : c))); setError(null); };

  function firstProblem() {
    for (const [i, c] of used.entries()) {
      if (!c.place) return t.needPlace(i + 1);
      if (c.why.trim().length < 3) return t.needWhy(i + 1);
      if (!c.amount) return t.needAmount(i + 1);
    }
    if (sum > data.deposit) return t.tooMuch;
    return name.trim().length < 2 ? t.needName : null;
  }
  function send(e) {
    e.preventDefault();
    const problem = firstProblem();
    if (problem) return setError(problem);
    const list = used.map(({ id, place, why, amount, photos }) => ({ id, item: place === "else" ? null : place, why, amount, bills: photos.map((p) => p.id) }));
    submit(name, list, used.flatMap((c) => c.photos));
  }

  return (
    <form className={s.ask} onSubmit={send} noValidate>
      <h2>{t.cutAnything}</h2>
      <div className={s.sides} role="group" aria-label={t.cutAnything}>
        <button type="button" aria-pressed={some === false} onClick={() => choose(false)}>{t.all}</button>
        <button type="button" aria-pressed={some === true} data-no onClick={() => choose(true)}>{t.some}</button>
      </div>
      {used.map((c, i) => (
        <CutFields key={c.id} n={i + 1} cut={c} data={data} onChange={(x) => change(c.id, x)} onError={setError}
          onDrop={cuts.length > 1 ? () => setCuts(cuts.filter((x) => x.id !== c.id)) : null} />
      ))}
      {some && cuts.length < MOST && <button type="button" className={s.add} onClick={() => setCuts([...cuts, newCut()])}>{t.more}</button>}
      {some !== null && (
        <>
          <div className={m.bill}>
            <Row label={t.deposit} amount={data.deposit} />
            {some && <Row label={t.cuts} amount={-sum} />}
            <Row total label={t.back} amount={Math.max(0, data.deposit - sum)} />
          </div>
          <label className={s.field}>
            <span>{t.name}</span>
            <input value={name} maxLength={60} autoComplete="name" onChange={(e) => { setName(e.target.value); setError(null); }} />
          </label>
          <p className={s.small}>{some ? t.promise(data.tenant || t.theTenant) : t.promiseAll}</p>
          <button className="button" disabled={busy}>{button(some ? t.sendCuts : t.sendAll(data.deposit))}</button>
        </>
      )}
      <p className={s.error} role="alert">{error}</p>
    </form>
  );
}
