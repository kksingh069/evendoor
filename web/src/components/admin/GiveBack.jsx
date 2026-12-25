// Makes a private link with which a person downloads their own files.
import { useState } from "react";
import { showTime } from "@/lib/home/dates";
import { admin } from "./useLoad";
import s from "./admin.module.css";

const letter = (p, url) => `Hello${p.name ? ` ${p.name.split(" ")[0]}` : ""},\n\nYou asked for the data you saved in Evendoor. Open this link and press Download:\n\n${url}\n\nIt works for 48 hours. Please don't forward it, because anyone with the link can open your files.\n\nIf you didn't ask for this, please reply and tell us.\n\nEvendoor`;

export default function GiveBack({ person: p, reload }) {
  const [url, setUrl] = useState(null);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState(null);

  async function run(work) {
    setBusy(true);
    setSaid(null);
    await work().catch((err) => setSaid(err.offline ? "We couldn't reach the server. Please try again." : err.message));
    setBusy(false);
  }
  const make = () => run(async () => {
    const { sent, url: link } = await admin("POST", `/people/${p.id}/data-link`);
    setUrl(link ?? null);
    setSaid(sent ? `Sent to ${p.email}.` : null);
    reload();
  });
  const stop = () => run(async () => { await admin("DELETE", `/people/${p.id}/data-link`); setUrl(null); reload(); });
  const copy = () => navigator.clipboard.writeText(url).then(() => setSaid("Copied."), () => setSaid("Your browser blocked copying. Use the email button."));

  return (
    <div className={s.give}>
      <h2>Give data back</h2>
      {url ? (
        <>
          <p>The link is ready, but Evendoor could not email it by itself. Send it only to {p.email}. It is shown once.</p>
          <a className="button" href={`mailto:${p.email}?${new URLSearchParams({ subject: "Your Evendoor data", body: letter(p, url) }).toString().replace(/\+/g, "%20")}`}>Write the email</a>
          <button type="button" className={s.link} onClick={copy}>Copy the link</button>
        </>
      ) : (
        <>
          <p>{p.link ? `A link works until ${showTime(p.link.expires_at)}. ${p.link.opened_at ? `It was first opened ${showTime(p.link.opened_at)}.` : "Nobody has opened it yet."}` : "For someone who can't open their Google account. First check that they wrote to you from this email."}</p>
          <button type="button" className={s.link} disabled={busy || p.homes.length === 0} onClick={make}>{p.link ? "Email a new link" : "Email them a private link"}</button>
        </>
      )}
      {(p.link || url) && <button type="button" className={s.link} disabled={busy} onClick={stop}>Stop the link</button>}
      <p role="status">{said}</p>
    </div>
  );
}
