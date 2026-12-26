"use client";
// A move-in photo and the same photo on the last day, laid side by side like two prints.
// Without `onCamera` they can only be looked at.
import { useState } from "react";
import { showDay } from "@/lib/home/dates";
import * as store from "@/lib/home/store";
import { usePhotoUrl } from "../usePhotoUrl";
import Compare from "./Compare";
import s from "../home.module.css";
import m from "./moveout.module.css";

export default function Pair({ name, pair: { before, after }, onCamera, onFiles }) {
  const [comparing, setComparing] = useState(false);
  const open = after ? () => setComparing(true) : onCamera;
  return (
    <>
      <div className={m.pair}>
        <Print photo={before} alt={`${name}, move-in`} words={`Move-in, ${showDay(before.taken)}`} onOpen={open} />
        {after
          ? <Print photo={after} alt={`${name}, move-out`} words={`Move-out, ${showDay(after.taken)}`} onOpen={open} onDelete={onCamera && (() => store.deletePhoto(after.id))} />
          : <AddPhoto big label="Take the same photo" name={name} onCamera={onCamera} onFiles={onFiles} />}
      </div>
      {after && <button type="button" className={s.link} onClick={open}>Compare closely</button>}
      {comparing && <Compare name={name} before={before} after={after} onClose={() => setComparing(false)} />}
    </>
  );
}

export function Print({ photo, alt, words, onOpen, onDelete }) {
  const url = usePhotoUrl(photo.blob);
  // eslint-disable-next-line @next/next/no-img-element -- a photo from this phone, not from a server
  const picture = <img src={url} alt={alt} />;
  return (
    <figure className={m.print}>
      {onOpen ? <button type="button" onClick={onOpen}>{picture}</button> : picture}
      <figcaption>
        {words}
        {onDelete && <button type="button" onClick={onDelete} aria-label={`Delete: ${alt}`}>Delete</button>}
      </figcaption>
    </figure>
  );
}

export function AddPhoto({ big, label, name, onCamera, onFiles }) {
  return (
    <div className={big ? m.empty : m.addline}>
      <button type="button" onClick={onCamera} aria-label={`${label}: ${name}`}>{label}</button>
      <label className={s.gallery}>
        From gallery
        <input type="file" accept="image/*" multiple={!big} onChange={(e) => { onFiles([...e.target.files]); e.target.value = ""; }} />
      </label>
    </div>
  );
}
