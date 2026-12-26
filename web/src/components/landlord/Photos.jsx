"use client";
// Photos on the landlord's page: the ones to look at, and the ones they add themselves.
import { useEffect, useRef, useState } from "react";
import { photoFromFile } from "@/lib/home/photo";
import { useWords } from "./language";
import s from "./landlord.module.css";

const MOST = 6; // the same as api/src/config.js

// Loads when it is nearly on the screen: a report can have 100 photos, and mobile data costs money.
export function Photo({ id, alt, says, source }) {
  const t = useWords();
  const box = useRef(null);
  const big = useRef(null);
  const [url, setUrl] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let made;
    let gone = false;
    const look = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      look.disconnect();
      source.photo(id).then(
        (blob) => { if (!gone) setUrl((made = URL.createObjectURL(blob))); },
        () => { if (!gone) setFailed(true); },
      );
    }, { rootMargin: "400px" });
    look.observe(box.current);
    return () => { gone = true; look.disconnect(); if (made) URL.revokeObjectURL(made); };
  }, [id, source]);
  return (
    <figure ref={box}>
      {/* eslint-disable @next/next/no-img-element -- private photos, fetched with the link's code */}
      {url ? (
        <>
          <button type="button" aria-label={`${t.openPhoto}: ${alt}`} onClick={() => big.current.showModal()}>
            <img src={url} alt={alt} />
          </button>
          <dialog ref={big} className={s.big} onClick={() => big.current.close()}>
            <img src={url} alt={alt} />
            <button type="button">{t.close}</button>
          </dialog>
        </>
      ) : <span>{failed ? t.photoGone : t.loading}</span>}
      {/* eslint-enable @next/next/no-img-element */}
      {says && <figcaption>{says}</figcaption>}
    </figure>
  );
}

// Photos the landlord picks. They are sent only together with the answer.
export function MyPhotos({ photos, onChange, onError }) {
  const t = useWords();
  const [busy, setBusy] = useState(false);
  async function pick(files) {
    setBusy(true);
    const free = MOST - photos.length;
    onError(files.length > free ? t.tooMany(MOST) : null);
    const made = [];
    for (const f of files.slice(0, free)) {
      try {
        const p = await photoFromFile(f);
        made.push({ ...p, url: URL.createObjectURL(p.blob) });
      } catch {
        onError(t.badPhoto);
      }
    }
    onChange([...photos, ...made]);
    setBusy(false);
  }
  function remove(p) {
    URL.revokeObjectURL(p.url);
    onChange(photos.filter((x) => x !== p));
  }
  return (
    <fieldset>
      <legend>{t.yours}</legend>
      <p className={s.help}>{t.yoursHelp(MOST)}</p>
      {photos.length > 0 && (
        <div className={s.photos}>
          {photos.map((p, i) => (
            <figure key={p.id}>
              {/* eslint-disable-next-line @next/next/no-img-element -- still on this phone */}
              <img src={p.url} alt={t.yourPhoto(i + 1)} />
              <button type="button" className={s.remove} onClick={() => remove(p)}>{t.remove(i + 1)}</button>
            </figure>
          ))}
        </div>
      )}
      {photos.length < MOST && (
        <label className={s.add} aria-disabled={busy}>
          <input
            type="file" className="hush" accept="image/*" multiple disabled={busy}
            onChange={(e) => { pick([...e.target.files]); e.target.value = ""; }}
          />
          {busy ? t.reading : t.add}
        </label>
      )}
    </fieldset>
  );
}
