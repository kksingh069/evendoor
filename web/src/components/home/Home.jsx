"use client";
// One home: its rooms, what is left, and the report.
import { useState } from "react";
import { ADDABLE, CHECKS, ROOMS, makeRoom, progress } from "@/lib/home/checklist";
import { fingerprint } from "@/lib/home/photo";
import * as store from "@/lib/home/store";
import Landlord from "./AskLandlord";
import Keeping from "./Keeping";
import MailReport from "./MailReport";
import Papers, { download } from "./Papers";
import s from "./home.module.css";

export default function Home({ home, photos, papers, signedIn, canSignIn, mail }) {
  const p = progress(home, photos);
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
      <p className={s.lead}>
        {p.done === 0 ? "Start at the front door and go room by room." : p.done === p.of ? "Every check is done." : `${p.done} of ${p.of} checks done.`}
        {p.problems.length > 0 && ` ${p.problems.length} ${p.problems.length === 1 ? "problem" : "problems"} found.`}
      </p>
      {home.email && !mail.confirmed && mailReport}
      <ul className={s.rooms}>
        {p.rooms.map(({ room, checks, done, of }) => (
          <li key={room.id}>
            <a href={`#/h/${home.id}/r/${room.id}`}>
              <span>{room.name}</span>
              <span className={s.lights} aria-hidden="true">
                {checks.map((c) => <i key={c.id} data-is={c.state === "problem" ? "problem" : c.done ? "done" : c.photo ? "half" : "empty"} />)}
              </span>
              <small>{done === of ? "Done" : `${done} of ${of}`}</small>
            </a>
          </li>
        ))}
      </ul>
      {adding ? (
        <div className={s.options}>
          {ADDABLE.map((t) => <button key={t} type="button" onClick={() => addRoom(t)}>{ROOMS[t].name}</button>)}
          <button type="button" onClick={() => setAdding(false)}>Cancel</button>
        </div>
      ) : home.rooms.length < 20 && <button type="button" className={s.link} onClick={() => setAdding(true)}>Add a room</button>}

      <Report home={home} photos={photos} pdf={pdf} p={p}>{(!home.email || mail.confirmed) && mailReport}</Report>
      {pdf && <Landlord home={home} pdf={pdf} signedIn={signedIn} canSignIn={canSignIn} />}
      <Papers home={home} papers={papers} signedIn={signedIn} />
      <Keeping signedIn={signedIn} canSignIn={canSignIn} />

      <div className={s.danger}>
        {sure ? (
          <>
            <p>This deletes {home.name} with {photos.length} {photos.length === 1 ? "photo" : "photos"} and {papers.length} {papers.length === 1 ? "paper" : "papers"}{signedIn ? ", here and in your account" : " from this phone"}. {(home.approvals ?? []).length > 0 && " Your landlord's link and their answer are deleted too."} It can&apos;t be brought back.</p>
            <button type="button" data-bad onClick={async () => { await store.deleteHome(home.id); location.replace("#/"); }}>Yes, delete it</button>
            <button type="button" className={s.link} onClick={() => setSure(false)}>Keep it</button>
          </>
        ) : <button type="button" className={s.link} onClick={() => setSure(true)}>Delete this home</button>}
      </div>
    </section>
  );
}

function Report({ home, photos, pdf, p, children }) {
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState(null);
  const left = p.rooms.flatMap((r) => r.checks.filter((c) => !c.done && !(c.optional && !c.photo)).map((c) => ({ ...c, room: r.room })));
  const old = pdf && pdf.made < (home.contentAt ?? home.changedAt);

  async function make() {
    setError(null);
    setBusy("Making the PDF");
    try {
      const { makePdf, pdfName } = await import("@/lib/home/pdf");
      const blob = await makePdf(home, photos, setBusy);
      await store.addPaper(home.id, { kind: "report", name: pdfName(home), type: "application/pdf", blob, sha: await fingerprint(blob) });
    } catch (err) {
      console.error(err);
      setError("The PDF could not be made. Please close other apps and try again. Your photos are safe.");
    }
    setBusy(null);
  }
  async function share() {
    const f = new File([pdf.blob], pdf.name, { type: "application/pdf" });
    try {
      await navigator.share({ files: [f], title: pdf.name });
      store.usedPaper(pdf.id);
    } catch (err) {
      if (err.name !== "AbortError") download(pdf);
    }
  }
  const canShare = typeof navigator !== "undefined" && navigator.canShare?.({ files: [new File([""], "report.pdf", { type: "application/pdf" })] });

  return (
    <div className={s.report}>
      <h2>The report</h2>
      {!photos.length ? (
        <p>It appears here after your first photo.</p>
      ) : (
        <>
          {left.length > 0 && (
            <details>
              <summary>{left.length} {left.length === 1 ? "check is" : "checks are"} not finished</summary>
              <ul className={s.left}>
                {left.map((c) => <li key={c.room.id + c.id}><a href={`#/h/${home.id}/r/${c.room.id}`}>{c.room.name}: {CHECKS[c.id].name.toLowerCase()}</a> {c.photo ? "Say if it is fine or a problem" : "No photo yet"}</li>)}
              </ul>
            </details>
          )}
          {pdf && !busy && (
            <div className={s.ready}>
              <p>{old ? "You changed something after this PDF was made. Make it again before you send it." : pdf.sealedAt ? "Your PDF is ready and dated. Send it to your landlord today, as a document." : "Your PDF is ready. Its date will be added when you are online, so keep this page open once you have internet."}</p>
              <div className={s.row}>
                {canShare && <button type="button" className="button" onClick={share}>Send the PDF</button>}
                <button type="button" className={canShare ? s.link : "button"} onClick={() => download(pdf)}>Save the PDF</button>
              </div>
            </div>
          )}
          {busy ? <p role="status">{busy}</p> : <button type="button" className={pdf && !old ? s.link : "button"} onClick={make}>{pdf ? "Make the PDF again" : left.length ? "Make the PDF anyway" : "Make the PDF"}</button>}
          <p className={s.error} role="alert">{error}</p>
        </>
      )}
      {children}
    </div>
  );
}
