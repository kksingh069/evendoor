import { useState } from "react";
import { showDay, showTime } from "@/lib/home/dates";
import { HOME } from "@/lib/survey";
import GiveBack from "./GiveBack";
import { many, megabytes, STAGE, Wait } from "./parts";
import { admin, useLoad } from "./useLoad";
import s from "./admin.module.css";

const PAPER = { report: ["move-in PDF", "move-in PDFs"], moveout: ["move-out PDF", "move-out PDFs"], settlement: ["settlement PDF", "settlement PDFs"], letter: ["letter", "letters"], agreement: ["agreement", "agreements"], receipt: ["receipt", "receipts"], bill: ["bill", "bills"], other: ["other paper", "other papers"] };
const papers = (p) => Object.entries(PAPER).filter(([k]) => p[k]).map(([k, [one, more]]) => many(p[k], one, more)).join(", ") || "No papers";
const TURN = { landlord: "Deposit: waiting for the landlord", tenant: "Deposit: waiting for the tenant", done: "Deposit settled" };

export default function Person({ id }) {
  const { data: p, error, reload } = useLoad(`/people/${id}`);
  const [note, setNote] = useState("");
  const [sure, setSure] = useState(null); // "out" or "delete"
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [trouble, setTrouble] = useState(null);
  const [said, setSaid] = useState(null);
  if (!p) return <Wait error={error} reload={reload} />;

  async function act(method, path, body, then) {
    setBusy(true);
    setTrouble(null);
    setSaid(null);
    try {
      await admin(method, `/people/${id}${path}`, body);
      then?.();
    } catch (err) {
      setTrouble(err.offline ? "We couldn't reach the server. Please try again." : err.message);
    }
    setBusy(false);
  }

  return (
    <>
      <a className={s.back} href="#/people">All people</a>
      <h1>{p.name || p.email}</h1>
      <p className={s.lead}><a href={`mailto:${p.email}`}>{p.email}</a></p>
      <p className={s.error} role="alert">{trouble}</p>
      <p role="status">{said}</p>

      <div className={s.side}>
        <div>
          <section>
            <h2>Homes</h2>
            {p.homes.length === 0 ? <p>No home is saved yet.</p> : (
              <ul className={s.homes}>
                {p.homes.map((h, i) => (
                  <li key={i}>
                    <h3>{h.name}</h3>
                    <p>{HOME[h.home_type]}, moved in {showDay(h.move_in)}</p>
                    <p>{many(h.fine, "check")} fine, {many(h.problems, "problem")} marked, {many(h.photos, "photo")}</p>
                    <p>{papers(h.papers)}</p>
                    {h.agreed && <p>The landlord agreed with the move-in report</p>}
                    {h.settlement && <p>{TURN[h.settlement]}</p>}
                    <small>Last changed {showTime(h.changed_at)}</small>
                  </li>
                ))}
              </ul>
            )}
            <p className={s.fine}>Photos, papers, amounts and what people wrote stay private. They can&apos;t be opened from here.</p>
          </section>

          <section>
            <h2>Notes</h2>
            <form onSubmit={(e) => { e.preventDefault(); act("POST", "/notes", { body: note }, () => { setNote(""); reload(); }); }}>
              <label className={s.write}>Write a note only you can see<textarea rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} /></label>
              <button className="button" disabled={busy || !note.trim()}>Save note</button>
            </form>
            <ul className={s.notes}>
              {p.notes.map((n) => (
                <li key={n.id}><p>{n.body}</p><small>{showTime(n.created_at)}</small><button type="button" className={s.link} disabled={busy} onClick={() => act("DELETE", `/notes/${n.id}`, null, reload)}>Delete note</button></li>
              ))}
            </ul>
          </section>
        </div>

        <aside>
          <dl className={s.facts}>
            <div><dt>Progress</dt><dd>{STAGE[p.stage]}</dd></div>
            <div><dt>Joined</dt><dd>{showDay(p.created_at)}</dd></div>
            <div><dt>Last seen</dt><dd>{p.last_seen_at ? showTime(p.last_seen_at) : "Not known"}</dd></div>
            <div><dt>Signed in on</dt><dd>{many(p.devices, "device")}</dd></div>
            <div><dt>Space used</dt><dd>{megabytes(p.bytes)}</dd></div>
          </dl>
          <label className={s.write}>Contact them again on<input type="date" value={p.follow_up_on ?? ""} disabled={busy} onChange={(e) => act("PUT", "/follow-up", { on: e.target.value || null }, reload)} /></label>
          {p.follow_up_on && <button type="button" className={s.link} disabled={busy} onClick={() => act("PUT", "/follow-up", { on: null }, reload)}>Clear the date</button>}

          <GiveBack person={p} reload={reload} />
          {!p.you && (
            <div className={s.danger}>
              {sure === "out" ? (
                <p>They will need to sign in again on every device. <button type="button" className={s.link} disabled={busy} onClick={() => act("POST", "/sign-out", null, () => { setSure(null); setSaid("Signed out on every device."); reload(); })}>Yes, sign them out</button> <button type="button" className={s.link} onClick={() => setSure(null)}>Cancel</button></p>
              ) : <button type="button" className={s.link} onClick={() => setSure("out")}>Sign out everywhere</button>}
              {sure === "delete" ? (
                <form onSubmit={(e) => { e.preventDefault(); act("DELETE", "", { email: typed }, () => { location.hash = "#/people"; }); }}>
                  <p>This deletes the account, {many(p.homes.length, "home")}, {many(p.photos, "photo")} and {many(p.papers, "paper")} from our storage. It can&apos;t be undone.</p>
                  <label className={s.write}>Type their email to delete<input value={typed} autoComplete="off" onChange={(e) => setTyped(e.target.value)} /></label>
                  <button className={s.bad} disabled={busy || typed.trim().toLowerCase() !== p.email.toLowerCase()}>Delete account</button>
                  <button type="button" className={s.link} onClick={() => { setSure(null); setTyped(""); }}>Cancel</button>
                </form>
              ) : <button type="button" className={s.link} onClick={() => setSure("delete")}>Delete account</button>}
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
