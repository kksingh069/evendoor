"use client";
// The tenant's side: send this exact PDF to the landlord and see the answer.
import { useState } from "react";
import Link from "next/link";
import { showDay, showTime } from "@/lib/home/dates";
import { landlordMessage } from "@/lib/home/landlordWords";
import * as store from "@/lib/home/store";
import LandlordAnswer from "./LandlordAnswer";
import SendLink from "./SendLink";
import s from "./home.module.css";

const works = (a) => !a.closed && (a.answer || new Date(a.expires) > new Date());

export default function AskLandlord({ home, pdf, signedIn, canSignIn }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const all = home.approvals ?? [];
  const now = all.find((a) => a.paper === pdf.id && works(a));
  const earlier = all.filter((a) => a.answer && a.id !== now?.id);
  const old = pdf.made < (home.contentAt ?? home.changedAt);

  async function run(work) {
    setBusy(true);
    setError(null);
    await work().catch((err) => setError(err.offline ? "This needs internet. Please try again when you are online." : err.message));
    setBusy(false);
  }

  let body;
  if (now?.answer) body = <LandlordAnswer home={home} a={now} />;
  else if (now) {
    body = (
      <>
        <p role="status">
          {now.opened ? `Your landlord's link was opened on ${showTime(now.opened)}. There is no answer yet.` : "The link is ready. Nobody has opened it yet."}
          {" "}It works until {showDay(now.expires)}.
          {old && " You changed something since then. The link still shows the PDF you sent."}
        </p>
        <SendLink link={now} page="agree" message={(address, how) => landlordMessage(home, address, how)} busy={busy} onError={setError}
          onStop={() => run(() => store.stopLink(home.id, now.id))} />
      </>
    );
  } else if (!signedIn && canSignIn) {
    body = <p><Link href="/sign-in">Sign in</Link> first. Your landlord&apos;s answer needs a safe place that doesn&apos;t depend on this phone.</p>;
  } else if (!signedIn) {
    body = <p>This works once you are signed in and online.</p>;
  } else if (old) {
    body = <p>You changed something after the PDF was made. Make it again first, so your landlord sees the newest report.</p>;
  } else if (!pdf.received || !pdf.sealedAt) {
    body = <p role="status">The PDF is being saved in your account. Then you can send it to your landlord.</p>;
  } else {
    body = (
      <>
        <p>Send a private link. Your landlord sees the photos and problems, and presses Agree or Disagree. They can also add their own photos. They need no account, and can read it in Hindi.</p>
        <div className={s.row}>
          <button type="button" className="button" disabled={busy} onClick={() => run(() => store.askLandlord(home.id, pdf.id))}>
            {busy ? "Making the link" : "Make a link for my landlord"}
          </button>
        </div>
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
          <LandlordAnswer home={home} a={a} />
        </details>
      ))}
    </div>
  );
}
