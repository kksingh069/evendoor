"use client";
// An address the browser can show for a photo that is kept on this phone.
import { useEffect, useMemo } from "react";

export function usePhotoUrl(blob) {
  const url = useMemo(() => (blob ? URL.createObjectURL(blob) : null), [blob]);
  useEffect(() => () => url && URL.revokeObjectURL(url), [url]);
  return url;
}
