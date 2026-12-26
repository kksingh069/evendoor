"use client";
// The tenant answers each cut: accept it, or question it with words or a lower offer.
import { useState } from "react";
import { compareRoom } from "@/lib/home/moveout";
import { SETTLE } from "@/lib/home/settleWords";
import { readRupees, rupees, showRupees } from "@/lib/money";
import Bill from "@/components/settle/Bill";
import m from "@/components/settle/settle.module.css";
import { billPhoto } from "./BillPhoto";
import Pair from "../moveout/Pair";
import s from "../home.module.css";

export default function ReplyCuts({ home, settlement, photos, busy, onSend }) {
  const [replies, setReplies] = useState({}); // cut id → { accept, offer, note }
  const [error, setError] = useState(null);
  const open = settlement.cuts.filter((c) => !c.reply?.accept);
  const change = (id, x) => { setReplies({ ...replies, [id]: { offer: null, note: "", ...replies[id], ...x } }); setError(null); };

  function firstProblem() {
    for (const c of open) {
      const r = replies[c.id];
      if (!r) return `Please accept or question “${c.why}”.`;
      if (r.accept) continue;
      if (!r.offer && !r.note.trim()) return `Please say what is wrong with “${c.why}”, or offer an amount.`;
      if (r.offer >= c.amount) return `Your offer for “${c.why}” must be lower than ${rupees(c.amount)}.`;
    }
    return null;
  }
  function send() {
    const problem = firstProblem();
    if (problem) return setError(problem);
    onSend(Object.fromEntries(open.map(({ id }) => [id, replies[id].accept ? { accept: true } : replies[id]])));
  }
  const accepted = settlement.cuts.filter((c) => c.reply?.accept || replies[c.id]?.accept).reduce((n, c) => n + c.amount, 0);
  const everyOne = open.every((c) => replies[c.id]?.accept);

  return (
    <>
      <p><b>{settlement.name} wants to cut {rupees(settlement.sums.open)}.</b> Nothing is agreed until you answer. Normal wear, like paint that faded over the years, is usually not the tenant&apos;s cost.</p>
      <Bill t={SETTLE.en} rooms={home.rooms} deposit={settlement.deposit} cuts={settlement.cuts} sums={settlement.sums}
        photo={billPhoto(home, settlement)}>
        {(c) => !c.reply?.accept && <Reply c={c} r={replies[c.id]} home={home} photos={photos} onChange={(x) => change(c.id, x)} />}
      </Bill>
      <p className={s.error} role="alert">{error}</p>
      <div className={s.row}>
        <button type="button" className="button" disabled={busy} onClick={send}>
          {busy ? "Sending" : everyOne ? `Accept and get back ${rupees(settlement.deposit - accepted)}` : "Send my answers"}
        </button>
      </div>
      <p className={s.quiet}>What you accept can&apos;t be changed later.</p>
    </>
  );
}

function Reply({ c, r, home, photos, onChange }) {
  const [roomId, checkId] = (c.item ?? "").split("/");
  const room = home.rooms.find((x) => x.id === roomId);
  const check = room && compareRoom(home, room, photos).find((x) => x.id === checkId);
  return (
    <>
      {check?.was.state === "problem" && <p><b>This was already in your move-in report.</b></p>}
      {check?.now.state === "same" && <p><b>You marked this as the same as before.</b></p>}
      {check?.pairs.filter((p) => p.after).map((pair) => <Pair key={pair.before.id} name={c.why} pair={pair} />)}
      <div className={m.choices} role="group" aria-label={`Your answer to ${c.why}`}>
        <button type="button" aria-pressed={r?.accept === true} onClick={() => onChange({ accept: true })}>Accept {rupees(c.amount)}</button>
        <button type="button" data-no aria-pressed={r?.accept === false} onClick={() => onChange({ accept: false })}>Question it</button>
      </div>
      {r?.accept === false && (
        <div className={m.ask}>
          <label><span>What is not right?</span><textarea rows={2} maxLength={300} value={r.note} onChange={(e) => onChange({ note: e.target.value })} /></label>
          <label><span>I would accept, in rupees (optional)</span><input inputMode="numeric" autoComplete="off" value={showRupees(r.offer)} onChange={(e) => onChange({ offer: readRupees(e.target.value) || null })} /></label>
        </div>
      )}
    </>
  );
}
