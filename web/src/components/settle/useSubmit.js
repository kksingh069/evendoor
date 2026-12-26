"use client";
// Sending a list of cuts: the bill photos first, then the list itself.
import { useState } from "react";
import { useWords } from "../landlord/language";
import { useSendPhotos } from "../landlord/useSendPhotos";

export const sumOf = (cuts) => cuts.reduce((n, c) => n + (c.amount ?? 0), 0);

export function useSubmit({ source, data, onDone }) {
  const t = useWords();
  const { step, send } = useSendPhotos(source);
  const [total, setTotal] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function submit(name, cuts, photos) {
    setBusy(true);
    setError(null);
    setTotal(photos.length);
    try {
      await send(photos);
      onDone(await source.sendCuts({ round: data.round, name, cuts }));
    } catch (err) {
      // Sent before, but the answer got lost: show how it stands now.
      if (err.code === "moved_on") return onDone(await source.settlement());
      setError(err.offline ? t.notSent : t.error(err));
      setBusy(false);
    }
  }
  const button = (label) => (busy ? (step ? t.sendingPhoto(step, total) : t.sending) : label);
  return { busy, button, error, setError, submit };
}
