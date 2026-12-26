"use client";
// Sends the photos somebody added, one after another. After a break only the missing ones go again.
import { useRef, useState } from "react";

export function useSendPhotos(source) {
  const arrived = useRef(new Set()); // photos the server already has
  const [step, setStep] = useState(0); // which photo is on its way
  async function send(photos) {
    try {
      for (const [i, p] of photos.entries()) {
        if (arrived.current.has(p.id)) continue;
        setStep(i + 1);
        await source.sendPhoto(p);
        arrived.current.add(p.id);
      }
    } finally {
      setStep(0);
    }
  }
  return { step, send };
}
