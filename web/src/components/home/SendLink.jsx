"use client";
// Sends the landlord's private link: WhatsApp, copy, or turn it off.
import { useState } from "react";
import { landlordLink, landlordMessage } from "@/lib/home/landlordWords";
import s from "./home.module.css";

const DAY = 24 * 60 * 60 * 1000;

export default function SendLink({ home, link, busy, onError, onStop }) {
  const [hindi, setHindi] = useState(false);
  const [copied, setCopied] = useState(false);
  const [sure, setSure] = useState(false);
  const [opened] = useState(Date.now); // when this page was opened

  const address = landlordLink(location.origin, link, hindi);
  const reminder = opened - new Date(link.created) > DAY; // the first message is probably sent by now
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(landlordMessage(home, address, { hindi, reminder }))}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      onError("The link could not be copied. Please use WhatsApp instead.");
    }
  }
  return (
    <>
      <label className={s.inHindi}>
        <input type="checkbox" checked={hindi} onChange={(e) => setHindi(e.target.checked)} />
        Write the message in Hindi, and open the page in Hindi
      </label>
      <div className={s.row}>
        <a className="button" href={whatsapp} target="_blank" rel="noreferrer">{reminder ? "Send a reminder" : "Send it on WhatsApp"}</a>
        <button type="button" className={s.link} onClick={copy}>{copied ? "Copied" : "Copy the link"}</button>
        {sure
          ? <button type="button" className={s.link} disabled={busy} onClick={onStop}>Yes, turn it off</button>
          : <button type="button" className={s.link} onClick={() => setSure(true)}>Turn the link off</button>}
      </div>
      <p className={s.quiet}>Send it only to your landlord. Anyone with the link can see these photos and answer, and we don&apos;t check who they are.</p>
    </>
  );
}
