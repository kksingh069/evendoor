"use client";
// One home: its rooms, what is left, and the reports.
import { useState } from "react";
import { ADDABLE, ROOMS, makeRoom, progress } from "@/lib/home/checklist";
import { showDay } from "@/lib/home/dates";
import { beforePhotos, compareHome } from "@/lib/home/moveout";
import * as store from "@/lib/home/store";
import Landlord from "./AskLandlord";
import Keeping from "./Keeping";
import Letter from "./letter/Letter";
import MailReport from "./MailReport";
import Papers from "./Papers";
import Report from "./Report";
import RoomList from "./RoomList";
import { MoveOutReport, StartMoveOut } from "./moveout/MoveOut";
import Settle from "./settle/Settle";
import s from "./home.module.css";

const plural = (n, one) => `${n} ${n === 1 ? one : `${one}s`}`;

// The little windows of a check, at move-in and at move-out.
function lightOf(c) {
  if (c.state === "problem") return "problem";
  return c.done ? "done" : c.photo ? "half" : "empty";
}
const outLightOf = (c) => lightOf({ ...c, state: c.now.state === "changed" ? "problem" : null });

function moveInWords(p) {
  let words = `${p.done} of ${p.of} checks done.`;
  if (p.done === 0) words = "Start at the front door and go room by room.";
  else if (p.done === p.of) words = "Every check is done.";
  return p.problems.length ? `${words} ${plural(p.problems.length, "problem")} found.` : words;
}
function moveOutWords(home, c) {
  const day = `You give back the keys on ${showDay(home.moveOut.day)}.`;
  if (c.done === 0) return `${day} Go room by room and take the same photos again.`;
  return `${day} ${c.done === c.of ? "Everything is compared." : `${c.done} of ${c.of} checks compared.`}`;
}

export default function Home({ home, photos, papers, signedIn, canSignIn, mail }) {
  const before = beforePhotos(photos);
  const p = progress(home, before);
  const out = home.moveOut ? compareHome(home, photos) : null;
  const rows = out
    ? out.rooms.map((r) => ({ ...r, lights: r.checks.map(outLightOf) }))
    : p.rooms.map((r) => ({ ...r, lights: r.checks.map(lightOf) }));
  const [adding, setAdding] = useState(false);
  const [sure, setSure] = useState(false);
  const pdf = papers.find((x) => x.kind === "report");
  // An address that still needs its code stands at the top, where it is seen.
  const mailReport = <MailReport home={home} pdf={pdf} confirmed={mail.confirmed} codeSent={mail.codeSent} sending={Boolean(pdf) && mail.mailing === pdf.id} account={mail.account} />;

  async function addRoom(type) {
    const same = home.rooms.filter((r) => r.type === type).length;
    const room = makeRoom(type, same ? `${ROOMS[type].name} ${same + 1}` : null, `${type}-${crypto.randomUUID().slice(0, 8)}`);
    await store.changeHome(home.id, { rooms: [...home.rooms, room] });
    setAdding(false);
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- only the part after # changes
    location.assign(`#/h/${home.id}/r/${room.id}`);
  }

  return (
    <section>
      <a href="#/" className={s.back}>My homes</a>
      <h1>{home.name}</h1>
      <p className={s.lead}>{out ? moveOutWords(home, out) : moveInWords(p)}</p>
      {home.email && !mail.confirmed && mailReport}
      <RoomList home={home} rows={rows} />
      {adding ? (
        <div className={s.options}>
          {ADDABLE.map((t) => <button key={t} type="button" onClick={() => addRoom(t)}>{ROOMS[t].name}</button>)}
          <button type="button" onClick={() => setAdding(false)}>Cancel</button>
        </div>
      ) : !out && home.rooms.length < 20 && <button type="button" className={s.link} onClick={() => setAdding(true)}>Add a room</button>}

      {out && <MoveOutReport home={home} photos={photos} moveInPdf={pdf} pdf={papers.find((x) => x.kind === "moveout")} c={out} />}
      {out && <Settle home={home} photos={photos} papers={papers} signedIn={signedIn} canSignIn={canSignIn} />}
      {out && <Letter home={home} papers={papers} />}
      <Report home={home} photos={before} pdf={pdf} p={p}>{(!home.email || mail.confirmed) && mailReport}</Report>
      {pdf && <Landlord home={home} pdf={pdf} signedIn={signedIn} canSignIn={canSignIn} />}
      {!out && before.length > 0 && <StartMoveOut home={home} />}
      <Papers home={home} papers={papers} signedIn={signedIn} />
      <Keeping signedIn={signedIn} canSignIn={canSignIn} />

      <div className={s.danger}>
        {sure ? (
          <>
            <p>This deletes {home.name} with {plural(photos.length, "photo")} and {plural(papers.length, "paper")}{signedIn ? ", here and in your account" : " from this phone"}. {(home.approvals ?? []).length > 0 && " Your landlord's link and their answer are deleted too."}{home.settlement && " The settlement of the deposit is deleted too."} It can&apos;t be brought back.</p>
            <button type="button" data-bad onClick={async () => { await store.deleteHome(home.id); location.replace("#/"); }}>Yes, delete it</button>
            <button type="button" className={s.link} onClick={() => setSure(false)}>Keep it</button>
          </>
        ) : <button type="button" className={s.link} onClick={() => setSure(true)}>Delete this home</button>}
      </div>
    </section>
  );
}
