"use client";
// Later rounds: the landlord lowers, explains or removes the cuts the tenant questioned.
import { useState } from "react";
import { MyPhotos } from "../landlord/Photos";
import { useWords } from "../landlord/language";
import { Amount, BILLS } from "./CutFields";
import { useSubmit } from "./useSubmit";
import s from "../landlord/landlord.module.css";
import m from "./settle.module.css";

export default function Revise({ data, source, onDone }) {
  const t = useWords();
  const open = data.cuts.filter((c) => !c.reply?.accept);
  const [edits, setEdits] = useState(() => Object.fromEntries(open.map((c) => [c.id, { amount: c.amount, note: "", photos: [], removed: false }])));
  const { busy, button, error, setError, submit } = useSubmit({ source, data, onDone });
  const change = (id, x) => { setEdits({ ...edits, [id]: { ...edits[id], ...x } }); setError(null); };

  function send(e) {
    e.preventDefault();
    const kept = open.filter((c) => !edits[c.id].removed);
    for (const c of kept) {
      const x = edits[c.id];
      if (!x.amount || (x.amount === c.amount && !x.note.trim() && !x.photos.length)) return setError(t.noChange);
      if (x.amount > c.amount) return setError(t.higher);
    }
    const list = kept.map(({ id, item, why }) => ({ id, item, why, amount: edits[id].amount, note: edits[id].note, bills: edits[id].photos.map((p) => p.id) }));
    submit(data.answeredBy, list, kept.flatMap((c) => edits[c.id].photos));
  }

  return (
    <form className={s.ask} onSubmit={send} noValidate>
      {open.map((c) => {
        const x = edits[c.id];
        return (
          <div key={c.id} className={m.form}>
            <div className={m.head}>
              <h3>{c.why}</h3>
              <button type="button" className={s.link} onClick={() => change(c.id, { removed: !x.removed })}>{x.removed ? t.keep : t.drop}</button>
            </div>
            {x.removed ? <p>{t.removed}</p> : (
              <>
                <Amount label={t.newAmount} value={x.amount} onChange={(amount) => change(c.id, { amount })} />
                {c.reply?.offer && (
                  <div className={m.choices}>
                    <button type="button" aria-pressed={x.amount === c.reply.offer} onClick={() => change(c.id, { amount: c.reply.offer })}>{t.take(c.reply.offer)}</button>
                  </div>
                )}
                <label className={s.field}>
                  <span>{t.explain}</span>
                  <textarea rows={2} maxLength={300} value={x.note} onChange={(e) => change(c.id, { note: e.target.value })} />
                </label>
                {c.bills.length < BILLS && (
                  <MyPhotos photos={x.photos} most={BILLS - c.bills.length} legend={t.bills} onChange={(photos) => change(c.id, { photos })} onError={setError} />
                )}
              </>
            )}
          </div>
        );
      })}
      <p className={s.error} role="alert">{error}</p>
      <button className="button" disabled={busy}>{button(t.sendAnswer)}</button>
    </form>
  );
}
