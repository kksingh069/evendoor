"use client";
// The tenant's side: send this exact PDF to the landlord and see the answer.
import { useState } from "react";
import Link from "next/link";
import { itemName } from "@/lib/home/checklist";
import { showDay, showTime } from "@/lib/home/dates";
import * as store from "@/lib/home/store";
import s from "./home.module.css";

const linkOf = (a) => `${location.origin}/agree#${a.code}`;
const messageOf = (home, a) =>
  `${home.owner ? `Hello ${home.owner}` : "Hello"}, I photographed ${home.name} ${home.kind === "later" ? "as it is now" : "when I moved in"}. Please look at the photos and tell me if you agree. It takes 2 minutes and needs no account:\n${linkOf(a)}\n\nThis link is private, so please don't forward it.`;

export default function AskLandlord({ home, pdf, signedIn, canSignIn }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [sure, setSure] = useState(false);
  const all = home.approvals ?? [];
  const now = all.find((a) => a.paper === pdf.id && !a.closed && (a.answer || new Date(a.expires) > new Date()));
  const earlier = all.filter((a) => a.answer && a.id !== now?.id);
  const old = pdf.made < (home.contentAt ?? home.changedAt);

  async function run(work) {
    setBusy(true);
    setError(null);
    await work().catch((err) => setError(err.offline ? "This needs internet. Please try again when you are online." : err.message));
    setBusy(false);
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(linkOf(now));
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setError("The link could not be copied. Please use WhatsApp instead.");
    }
  }

  let body;
  if (now?.answer) body = <Answer home={home} a={now} />;
  else if (now) {
    body = (
      <>
        <p role="status">{now.opened ? `Your landlord's link was opened on ${showTime(now.opened)}. There is no answer yet.` : "The link is ready. Nobody has opened it yet."} It works until {showDay(now.expires)}.{old && " You changed something since then. The link still shows the PDF you sent."}</p>
        <div className={s.row}>
          <a className="button" href={`https://wa.me/?text=${encodeURIComponent(messageOf(home, now))}`} target="_blank" rel="noreferrer">Send it on WhatsApp</a>
          <button type="button" className={s.link} onClick={copy}>{copied ? "Copied" : "Copy the link"}</button>
          {sure
            ? <button type="button" className={s.link} disabled={busy} onClick={() => run(async () => { await store.stopLink(home.id, now.id); setSure(false); })}>Yes, turn it off</button>
            : <button type="button" className={s.link} onClick={() => setSure(true)}>Turn the link off</button>}
        </div>
        <p className={s.quiet}>Send it only to your landlord. Anyone with the link can see these photos and answer, and we don&apos;t check who they are.</p>
      </>
    );
  } else if (!signedIn) {
    body = <p>{canSignIn ? <><Link href="/sign-in">Sign in</Link> first. Your landlord&apos;s answer needs a safe place that doesn&apos;t depend on this phone.</> : "This works once you are signed in and online."}</p>;
  } else if (old) {
    body = <p>You changed something after the PDF was made. Make it again first, so your landlord sees the newest report.</p>;
  } else if (!pdf.received || !pdf.sealedAt) {
    body = <p role="status">The PDF is being saved in your account. Then you can send it to your landlord.</p>;
  } else {
    body = (
      <>
        <p>Send a private link. Your landlord sees the photos and problems, and presses Agree or Disagree. They need no account.</p>
        <div className={s.row}><button type="button" className="button" disabled={busy} onClick={() => run(() => store.askLandlord(home.id, pdf.id))}>{busy ? "Making the link" : "Make a link for my landlord"}</button></div>
      </>
    );
  }
  return (
    <div className={s.papers}>
      <h2>Your landlord&apos;s answer</h2>
      {body}
      <p className={s.error} role="alert">{error}</p>
      {earlier.map((a) => (
        <details key={a.id} className={s.earlier}>
          <summary>{a.name} {a.answer === "agree" ? "agreed to" : "disagreed with"} an earlier PDF</summary>
          <Answer home={home} a={a} />
        </details>
      ))}
    </div>
  );
}

function Answer({ home, a }) {
  return (
    <div className={s.answer} data-is={a.answer}>
      <p><b>{a.name} {a.answer === "agree" ? "agreed" : "disagreed"}</b> on {showTime(a.answered)}.{a.email && ` They confirmed the email ${a.email}.`}</p>
      {a.reason && <blockquote>{a.reason}</blockquote>}
      {a.items.length > 0 && <ul>{a.items.map((i) => <li key={i}>{itemName(home.rooms, i)}</li>)}</ul>}
      <p>{a.answer === "agree" ? "You both accept how the home looked. This belongs to one exact PDF and can't be changed." : "Talk about it while everything is fresh. If they are right, correct the room, make the PDF again and send a new link. If not, your dated photos stay as they are."}</p>
    </div>
  );
}
