"use client";
// What the landlord answered, as the tenant sees it.
import { useState } from "react";
import { itemName } from "@/lib/home/checklist";
import { showTime } from "@/lib/home/dates";
import { landlordPhotoUrl } from "@/lib/home/remote";
import s from "./home.module.css";

const NEXT = {
  agree: "You both accept how the home looked. This belongs to one exact PDF and can't be changed.",
  disagree: "Talk about it while everything is fresh. If they are right, correct the room, make the PDF again and send a new link. If not, your dated photos stay as they are.",
};

export default function LandlordAnswer({ home, a }) {
  return (
    <div className={s.answer} data-is={a.answer}>
      <p>
        <b>{a.name} {a.answer === "agree" ? "agreed" : "disagreed"}</b> on {showTime(a.answered)}.
        {a.email && ` They confirmed the email ${a.email}.`}
      </p>
      {a.reason && <blockquote>{a.reason}</blockquote>}
      {a.items.length > 0 && <ul>{a.items.map((i) => <li key={i}>{itemName(home.rooms, i)}</li>)}</ul>}
      {a.photos?.length > 0 && (
        <div className={s.theirs}>
          {a.photos.map((p, i) => <TheirPhoto key={p.id} src={landlordPhotoUrl(home.id, a.id, p.id)} n={i + 1} />)}
        </div>
      )}
      <p>{NEXT[a.answer]}</p>
    </div>
  );
}

function TheirPhoto({ src, n }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <p>Photo {n} from your landlord needs internet.</p>;
  return (
    <a href={src} target="_blank" rel="noreferrer" aria-label={`Open photo ${n} from your landlord`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a private photo, only for this account */}
      <img src={src} alt={`Photo ${n} from your landlord`} loading="lazy" onError={() => setFailed(true)} />
    </a>
  );
}
