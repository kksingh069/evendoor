"use client";
// One room on the last day: every move-in photo, and the same photo now.
import { useState } from "react";
import { CHECKS } from "@/lib/home/checklist";
import { compareRoom } from "@/lib/home/moveout";
import { photoFromFile } from "@/lib/home/photo";
import * as store from "@/lib/home/store";
import Camera from "../Camera";
import OutCheck from "./OutCheck";
import s from "../home.module.css";

const NEW = "new/"; // a photo of something that had no move-in photo

export default function OutRoom({ home, room, photos }) {
  const [at, setAt] = useState(null); // the photo being taken: a move-in photo's id, or "new/<check>"
  const [error, setError] = useState(null);
  const checks = compareRoom(home, room, photos);
  const next = home.rooms[home.rooms.findIndex((r) => r.id === room.id) + 1];

  const pairSteps = checks.flatMap((c) => c.pairs.map(({ before, after }) => ({
    id: before.id, check: c.id, name: CHECKS[c.id].name, count: after ? 1 : 0, ghost: before.blob,
    look: "Stand where you stood before, until the room fits the pale old photo.",
  })));
  const newStep = (id) => ({
    id: NEW + id, check: id, name: CHECKS[id].name, look: "Take what is new or different here.",
    count: checks.find((c) => c.id === id).extra.length,
  });
  const steps = at?.startsWith(NEW) ? [newStep(at.slice(NEW.length))] : pairSteps;
  const step = steps.find((x) => x.id === at);

  async function add(check, before, photo) {
    try {
      await store.addAfterPhoto(home.id, room.id, check, before, photo);
    } catch {
      setError("This photo could not be saved. The phone may be full. Please free some space.");
      setAt(null);
    }
  }
  async function fromFiles(check, before, files) {
    setError(null);
    // A move-in photo has one partner, so only one file makes sense there.
    for (const f of before ? files.slice(0, 1) : files) {
      try {
        await add(check, before, await photoFromFile(f));
      } catch (err) {
        setError(err.message);
      }
    }
  }
  const beforeOf = (x) => (x.id.startsWith(NEW) ? null : x.id);
  const open = (id) => { setError(null); setAt(id); };

  return (
    <section>
      <a href={`#/h/${home.id}`} className={s.back}>{home.name}</a>
      <h1>{room.name}</h1>
      {pairSteps.length > 0
        ? <button type="button" className={`button ${s.open}`} onClick={() => open((pairSteps.find((x) => !x.count) ?? pairSteps[0]).id)}>Take the same photos</button>
        : <p className={s.lead}>There are no move-in photos of this room. You can still show how you leave it.</p>}
      <p className={s.error} role="alert">{error}</p>
      <ul className={s.checks}>
        {checks.map((c) => (
          <OutCheck key={c.id} c={c} onCamera={(before) => open(before ?? NEW + c.id)} onFiles={(before, files) => fromFiles(c.id, before, files)}
            onChange={(change) => store.setMoveOutCheck(home.id, room.id, c.id, change)} />
        ))}
      </ul>
      <div className={s.row}>
        {next
          ? <a className="button" href={`#/h/${home.id}/r/${next.id}`}>Next: {next.name}</a>
          : <a className="button" href={`#/h/${home.id}`}>See what changed</a>}
      </div>
      {step && (
        <Camera steps={steps} at={at} onMove={setAt} onPhoto={(p) => add(step.check, beforeOf(step), p)}
          onFiles={(f) => fromFiles(step.check, beforeOf(step), f)} onClose={() => setAt(null)} />
      )}
    </section>
  );
}
