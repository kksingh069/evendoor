"use client";
// A full-screen camera that moves through the checks of one room.
// Photos taken here are marked "taken in the app": they can't come from an old gallery.
import { useEffect, useRef, useState } from "react";
import { CHECKS } from "@/lib/home/checklist";
import { makePhoto } from "@/lib/home/photo";
import s from "./camera.module.css";

export default function Camera({ ids, at, photos, onMove, onPhoto, onFiles, onClose }) {
  const box = useRef(null);
  const video = useRef(null);
  const track = useRef(null);
  const [state, setState] = useState("opening"); // opening → live, or blocked
  const [torch, setTorch] = useState(null); // null: this phone can't switch it
  const [dark, setDark] = useState(false);
  const [flash, setFlash] = useState(0);
  const busy = useRef(false);

  useEffect(() => {
    let stream;
    let gone = false;
    const dialog = box.current;
    dialog.showModal();
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1440 } } });
        if (gone) return stream.getTracks().forEach((t) => t.stop());
        track.current = stream.getVideoTracks()[0];
        video.current.srcObject = stream;
        await video.current.play();
        if (track.current.getCapabilities?.().torch) setTorch(false);
        setState("live");
      } catch {
        if (!gone) setState("blocked");
      }
    })();
    return () => {
      gone = true;
      stream?.getTracks().forEach((t) => t.stop());
      dialog.close();
    };
  }, []);

  async function shoot() {
    const v = video.current;
    if (busy.current || !v?.videoWidth) return;
    busy.current = true;
    setFlash((n) => n + 1);
    navigator.vibrate?.(15);
    const photo = await makePhoto(v, v.videoWidth, v.videoHeight, "camera");
    setDark(photo.dark);
    await onPhoto(photo);
    busy.current = false;
  }
  function light() {
    track.current.applyConstraints({ advanced: [{ torch: !torch }] }).then(() => setTorch(!torch)).catch(() => setTorch(null));
  }
  const move = (id) => { setDark(false); onMove(id); };

  const c = CHECKS[at];
  const i = ids.indexOf(at);
  const count = photos.filter((p) => p.check === at).length;

  return (
    <dialog ref={box} className={s.camera} aria-label="Camera" onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <video ref={video} playsInline muted data-live={state === "live"} />
      {flash > 0 && <i key={flash} className={s.flash} />}
      <div className={s.top}>
        <button type="button" onClick={onClose}>Close</button>
        <span>{i + 1} of {ids.length}</span>
        {torch !== null && <button type="button" aria-pressed={torch} onClick={light}>{torch ? "Light off" : "Light on"}</button>}
      </div>
      {state === "blocked" && (
        <div className={s.blocked}>
          <h2>The camera is not available</h2>
          <p>Allow the camera for this site in your browser settings, or add photos another way.</p>
          <label className="button">Choose photos<input type="file" accept="image/*" multiple onChange={(e) => { onFiles([...e.target.files]); e.target.value = ""; }} /></label>
        </div>
      )}
      <div className={s.bottom}>
        <div className={s.words}>
          <h2>{c.name}</h2>
          <p>{dark ? "That photo is very dark. Turn on a light and take it again." : c.look}</p>
        </div>
        <div className={s.controls}>
          <button type="button" disabled={i === 0} onClick={() => move(ids[i - 1])}>Back</button>
          <button type="button" className={s.shutter} disabled={state !== "live"} onClick={shoot} aria-label="Take the photo"><b>{count || ""}</b></button>
          {i < ids.length - 1 ? <button type="button" data-main={count > 0} onClick={() => move(ids[i + 1])}>Next</button> : <button type="button" data-main={count > 0} onClick={onClose}>Done</button>}
        </div>
        <span className="hush" role="status">{count ? `${count} photos of ${c.name}` : ""}</span>
      </div>
    </dialog>
  );
}
