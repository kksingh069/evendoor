"use client";
// One room: each check with its photos, and "fine" or "problem".
import { useEffect, useMemo, useState } from "react";
import { CHECKS, ROOMS, answer } from "@/lib/home/checklist";
import { photoFromFile } from "@/lib/home/photo";
import * as store from "@/lib/home/store";
import Camera from "./Camera";
import s from "./home.module.css";

export default function Room({ home, room, photos }) {
  const [camera, setCamera] = useState(null); // the check being photographed
  const [error, setError] = useState(null);
  const [sure, setSure] = useState(false);
  const ids = ROOMS[room.type].checks;
  const mine = photos.filter((p) => p.room === room.id);
  const at = home.rooms.findIndex((r) => r.id === room.id);
  const next = home.rooms[at + 1];

  async function add(check, photo) {
    try {
      await store.addPhoto(home.id, room.id, check, photo);
      return true;
    } catch {
      setError("This photo could not be saved. The phone may be full. Please free some space.");
      setCamera(null);
      return false;
    }
  }
  async function fromFiles(check, files) {
    setError(null);
    for (const f of files) {
      try {
        await add(check, await photoFromFile(f));
      } catch (err) {
        setError(err.message);
      }
    }
  }

  return (
    <section>
      <a href={`#/h/${home.id}`} className={s.back}>{home.name}</a>
      <h1>{room.name}</h1>
      <button type="button" className={`button ${s.open}`} onClick={() => { setError(null); setCamera(ids.find((id) => !mine.some((p) => p.check === id)) ?? ids[0]); }}>
        {mine.length ? "Take more photos" : "Open the camera"}
      </button>
      <p className={s.error} role="alert">{error}</p>
      <ul className={s.checks}>
        {ids.map((id) => (
          <Check key={id} id={id} a={answer(room, id)} photos={mine.filter((p) => p.check === id)}
            onCamera={() => { setError(null); setCamera(id); }} onFiles={(f) => fromFiles(id, f)} onChange={(c) => store.setCheck(home.id, room.id, id, c)} />
        ))}
      </ul>
      <div className={s.row}>
        {next ? <a className="button" href={`#/h/${home.id}/r/${next.id}`}>Next: {next.name}</a> : <a className="button" href={`#/h/${home.id}`}>See the report</a>}
        {sure ? (
          <button type="button" className={s.link} onClick={async () => { await store.deleteRoom(home.id, room.id); location.replace(`#/h/${home.id}`); }}>Yes, remove {room.name} and {mine.length} photos</button>
        ) : <button type="button" className={s.link} onClick={() => setSure(true)}>There is no such room</button>}
      </div>
      {camera && <Camera ids={ids} at={camera} photos={mine} onMove={setCamera} onPhoto={(p) => add(camera, p)} onFiles={(f) => fromFiles(camera, f)} onClose={() => setCamera(null)} />}
    </section>
  );
}

function Check({ id, a, photos, onCamera, onFiles, onChange }) {
  const c = CHECKS[id];
  return (
    <li data-state={a.state ?? "none"}>
      <h2>{c.name}{c.optional && <small> if there are any</small>}</h2>
      <p>{c.look}</p>
      <div className={s.shots}>
        {photos.map((p) => <Shot key={p.id} photo={p} name={c.name} />)}
        <button type="button" className={s.add} onClick={onCamera} aria-label={`Take a photo: ${c.name}`}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h4l1.5-2.5h5L16 7h4v12H4z" /><circle cx="12" cy="13" r="3.6" /></svg>
        </button>
        <label className={s.gallery}>From gallery<input type="file" accept="image/*" multiple onChange={(e) => { onFiles([...e.target.files]); e.target.value = ""; }} /></label>
      </div>
      <div className={s.verdicts} role="group" aria-label={`${c.name}: is anything wrong?`}>
        <button type="button" aria-pressed={a.state === "ok"} onClick={() => onChange({ state: "ok", kinds: [], note: "" })}>Fine</button>
        <button type="button" data-bad aria-pressed={a.state === "problem"} onClick={() => onChange({ state: "problem" })}>Problem</button>
      </div>
      {a.state === "problem" && (
        <div className={s.what}>
          <div className={s.kinds} role="group" aria-label="What is wrong?">
            {c.kinds.map((k) => <button key={k} type="button" aria-pressed={a.kinds.includes(k)} onClick={() => onChange({ kinds: a.kinds.includes(k) ? a.kinds.filter((x) => x !== k) : [...a.kinds, k] })}>{k}</button>)}
          </div>
          <label><span>Where is it? Any detail helps</span><textarea rows={2} maxLength={300} defaultValue={a.note} onBlur={(e) => e.target.value !== a.note && onChange({ note: e.target.value })} /></label>
          {!photos.length && <p className={s.quiet}>Please add a photo. A problem without a photo is hard to prove.</p>}
        </div>
      )}
      {a.state === null && photos.length > 0 && <p className={s.quiet}>Is it fine, or is there a problem?</p>}
    </li>
  );
}

export function usePhotoUrl(blob) {
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob]);
  useEffect(() => () => url && URL.revokeObjectURL(url), [url]);
  return url;
}

function Shot({ photo, name }) {
  const url = usePhotoUrl(photo.blob);
  const [open, setOpen] = useState(false);
  return (
    <div className={s.shot}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a photo from this phone, not from a server */}
        <img src={url} alt={`${name}, photo`} />
        {photo.dark && <span>Dark</span>}
      </button>
      {open && <button type="button" className={s.drop} onClick={() => store.deletePhoto(photo.id)}>Delete</button>}
    </div>
  );
}
