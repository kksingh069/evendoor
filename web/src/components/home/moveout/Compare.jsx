"use client";
// Both photos on top of each other, with a line to slide between then and now.
import { useEffect, useRef, useState } from "react";
import { showTime } from "@/lib/home/dates";
import { usePhotoUrl } from "../usePhotoUrl";
import m from "./moveout.module.css";

export default function Compare({ name, before, after, onClose }) {
  const box = useRef(null);
  const [at, setAt] = useState(50);
  const [was, now] = [usePhotoUrl(before.blob), usePhotoUrl(after.blob)];
  useEffect(() => {
    const dialog = box.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={box} className={m.compare} aria-label={`${name}, then and now`} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <div className={m.both} style={{ "--at": `${at}%` }}>
        {/* eslint-disable @next/next/no-img-element -- photos from this phone */}
        <img src={now} alt={`${name}, move-out`} />
        <img src={was} alt={`${name}, move-in`} />
        {/* eslint-enable @next/next/no-img-element */}
        <i aria-hidden="true" />
        <input type="range" min="0" max="100" value={at} aria-label="Slide between move-in and move-out" onChange={(e) => setAt(Number(e.target.value))} />
      </div>
      <p><span>Move-in<br />{showTime(before.taken)}</span><span>Move-out<br />{showTime(after.taken)}</span></p>
      <button type="button" className="button" onClick={onClose}>Close</button>
    </dialog>
  );
}
