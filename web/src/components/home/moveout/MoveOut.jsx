"use client";
// Moving out, on the home's page: start it, then see what changed and make the PDF.
import { useState } from "react";
import { CHECKS } from "@/lib/home/checklist";
import { showDay, today } from "@/lib/home/dates";
import { isAfter } from "@/lib/home/moveout";
import * as store from "@/lib/home/store";
import MakePdf from "../MakePdf";
import s from "../home.module.css";
import m from "./moveout.module.css";

export function StartMoveOut({ home }) {
  const [open, setOpen] = useState(false);
  const [day, setDay] = useState(today);
  const [error, setError] = useState(null);
  function start(e) {
    e.preventDefault();
    if (!day) return setError("Please choose the date.");
    if (day < home.moveIn) return setError(`This is before you moved in, on ${showDay(home.moveIn)}. Please check the date.`);
    store.startMoveOut(home.id, day);
    scrollTo(0, 0);
  }
  return (
    <div className={s.papers}>
      <h2>Moving out?</h2>
      <p>Take the same photos again on your last day. Each one stands next to its move-in photo, so everyone can see what really changed.</p>
      {!open ? (
        <div className={s.row}><button type="button" className="button" onClick={() => setOpen(true)}>Get ready to move out</button></div>
      ) : (
        <form className={s.form} onSubmit={start} noValidate>
          <label>
            <span>The day you give back the keys</span>
            <input type="date" value={day} min={home.moveIn} onChange={(e) => { setDay(e.target.value); setError(null); }} />
          </label>
          <p className={s.quiet}>This closes your move-in report. You can still read it and send it, but not change it.</p>
          <p className={s.error} role="alert">{error}</p>
          <div className={s.row}>
            <button className="button">Start with the rooms</button>
            <button type="button" className={s.link} onClick={() => setOpen(false)}>Not yet</button>
          </div>
        </form>
      )}
    </div>
  );
}

export function MoveOutReport({ home, photos, moveInPdf, pdf, c }) {
  const left = c.of - c.done;
  const taken = photos.filter(isAfter).length;

  async function make(say) {
    const { makeMoveOutPdf, moveOutPdfName } = await import("@/lib/home/pdfMoveOut");
    return { blob: await makeMoveOutPdf(home, photos, moveInPdf, say), name: moveOutPdfName(home) };
  }
  return (
    <div className={s.report}>
      <h2>What changed</h2>
      {c.changed.length > 0 && (
        <ul className={m.changed}>
          {c.changed.map(({ room, check }) => (
            <li key={room.id + check.id}>
              <a href={`#/h/${home.id}/r/${room.id}`}>{room.name}, {CHECKS[check.id].name.toLowerCase()}</a>
              <span>{[check.now.kinds.join(", "), check.now.note.trim()].filter(Boolean).join(". ")}</span>
            </li>
          ))}
        </ul>
      )}
      {!c.changed.length && <p>{c.done ? "Nothing so far." : "It appears here as you go through the rooms."}</p>}
      {taken > 0 && (
        <MakePdf home={home} kind="moveout" pdf={pdf} old={pdf && pdf.made < home.moveOut.changedAt} unfinished={left > 0} make={make}
          ready="Your move-out PDF is ready and dated. Send it to your landlord the same day." />
      )}
      {!home.settlement && <Cancel home={home} taken={taken} />}
    </div>
  );
}

function Cancel({ home, taken }) {
  const [sure, setSure] = useState(false);
  if (!sure) return <p className={s.mailline}><button type="button" className={s.link} onClick={() => setSure(true)}>I am not moving out</button></p>;
  return (
    <div className={s.danger}>
      <p>{taken ? `This deletes ${taken} move-out ${taken === 1 ? "photo" : "photos"} and what you wrote about the changes.` : "This goes back to your move-in report."} Your move-in photos stay.</p>
      <button type="button" data-bad onClick={() => store.cancelMoveOut(home.id)}>Yes, go back</button>
      <button type="button" className={s.link} onClick={() => setSure(false)}>Keep going</button>
    </div>
  );
}
