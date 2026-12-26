"use client";
// The deposit, on the tenant's page: ask the landlord, answer the cuts, see what comes back.
import { useState } from "react";
import Link from "next/link";
import { showDay, showTime } from "@/lib/home/dates";
import { SETTLE, settleMessage } from "@/lib/home/settleWords";
import * as store from "@/lib/home/store";
import { readRupees, rupees, showRupees } from "@/lib/money";
import Bill from "@/components/settle/Bill";
import m from "@/components/settle/settle.module.css";
import { billPhoto } from "./BillPhoto";
import MakePdf from "../MakePdf";
import SendLink from "../SendLink";
import ReplyCuts from "./ReplyCuts";
import s from "../home.module.css";

export default function Settle({ home, photos, papers, signedIn, canSignIn }) {
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const now = home.settlement;
  const live = now && (now.turn === "done" || new Date(now.expires) > new Date());

  async function run(work) {
    setBusy(true);
    setError(null);
    await work().catch((err) => setError(err.offline ? "This needs internet. Please try again when you are online." : err.message));
    setBusy(false);
  }
  const send = (label, stop) => (
    <SendLink link={{ ...now, since: now.history.at(-1)?.at }} page="settle" label={label} message={(address, how) => settleMessage(home, address, how)} busy={busy} onError={setError}
      onStop={stop ? () => run(() => store.stopLink(home.id, now.id)) : null} />
  );
  const bill = live && (now.cuts.length > 0 || now.turn === "done") && (
    <Bill t={SETTLE.en} rooms={home.rooms} deposit={now.deposit} cuts={now.cuts} sums={now.sums} photo={billPhoto(home, now)} />
  );

  let body;
  if (!live) {
    body = <Start home={home} pdf={papers.find((p) => p.kind === "moveout")} signedIn={signedIn} canSignIn={canSignIn} busy={busy} onStart={(paper, deposit) => run(() => store.askSettlement(home.id, paper, deposit))} />;
  } else if (now.turn === "done") {
    body = (
      <>
        <p><b>{rupees(now.sums.refund)} comes back to you.</b> You and {now.name} accepted the same numbers on {showTime(now.settled)}.</p>
        {bill}
        <Pdf home={home} papers={papers} />
        {send("Tell your landlord")}
      </>
    );
  } else if (now.turn === "tenant") {
    body = <ReplyCuts key={now.round} home={home} settlement={now} photos={photos} busy={busy} onSend={(replies) => run(() => store.replyToCuts(home.id, now, replies))} />;
  } else if (now.round === 1) {
    body = (
      <>
        <p role="status">{now.opened ? `The link was opened on ${showTime(now.opened)}. There is no list yet.` : "The link is ready. Nobody has opened it yet."} The deposit is {rupees(now.deposit)}. The link works until {showDay(now.expires)}.</p>
        {send("Send it on WhatsApp", true)}
      </>
    );
  } else {
    body = (
      <>
        <p role="status">You answered. Now it is {now.name}&apos;s turn. {rupees(now.sums.accepted)} is agreed, and {rupees(now.sums.open)} is still open.</p>
        {bill}
        {send("Tell your landlord")}
      </>
    );
  }
  return (
    <div className={s.papers}>
      <h2>The deposit</h2>
      {body}
      <p className={s.error} role="alert">{error}</p>
    </div>
  );
}

function Start({ home, pdf, signedIn, canSignIn, busy, onStart }) {
  const [deposit, setDeposit] = useState(null);
  const intro = <p>Your landlord gets a private link with the photos of both days. They must give a reason and an amount for every cut, and can add the bill. You then accept or question each one.</p>;
  if (!pdf) return <>{intro}<p className={s.quiet}>First take the photos of your last day and make the move-out PDF.</p></>;
  if (pdf.made < home.moveOut.changedAt) return <>{intro}<p className={s.quiet}>You changed something after the move-out PDF was made. Please make it again first.</p></>;
  if (!signedIn) return <>{intro}<p>{canSignIn ? <><Link href="/sign-in">Sign in</Link> first, so the answers have a safe place.</> : "This works once you are signed in and online."}</p></>;
  if (!pdf.received || !pdf.sealedAt) return <>{intro}<p role="status">The move-out PDF is being saved in your account.</p></>;
  return (
    <form onSubmit={(e) => { e.preventDefault(); onStart(pdf.id, deposit); }}>
      {intro}
      <label className={m.start}>
        <span>The deposit you paid, in rupees</span>
        <input inputMode="numeric" autoComplete="off" value={showRupees(deposit)} onChange={(e) => setDeposit(readRupees(e.target.value))} />
      </label>
      <p className={s.quiet}>Please check it on your receipt or agreement. It can&apos;t be changed in this link.</p>
      <div className={s.row}><button className="button" disabled={busy || !deposit}>{busy ? "Making the link" : "Make the link"}</button></div>
    </form>
  );
}

function Pdf({ home, papers }) {
  const of = (kind) => papers.find((p) => p.kind === kind);
  async function make() {
    const { makeSettlementPdf, settlementPdfName } = await import("@/lib/home/pdfSettlement");
    return { blob: await makeSettlementPdf(home, of("moveout")), name: settlementPdfName(home) };
  }
  return <MakePdf home={home} kind="settlement" pdf={of("settlement")} make={make} ready="Your settlement PDF is ready and dated. Send it with the account the money should go to." />;
}
