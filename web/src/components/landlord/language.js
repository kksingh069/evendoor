"use client";
// Which language the landlord reads. Every part of the page takes its words from useWords().
import { createContext, useContext } from "react";
import { WORDS } from "@/lib/home/landlordWords";

export const Words = createContext(WORDS.en);
export const useWords = () => useContext(Words);

const KEY = "evendoor-language";

// Their last choice, else what the tenant's message asked for (?hi), else the phone's language.
export function firstLanguage() {
  try {
    const kept = localStorage.getItem(KEY);
    if (WORDS[kept]) return kept;
  } catch { /* private window */ }
  const wantsHindi = new URLSearchParams(location.search).has("hi") || navigator.language?.startsWith("hi");
  return wantsHindi ? "hi" : "en";
}
export function keepLanguage(lang) {
  try { localStorage.setItem(KEY, lang); } catch { /* private window */ }
}
