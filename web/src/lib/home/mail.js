// What the report email says about a home, and small checks for addresses.
import { CHECKS, answer, progress } from "./checklist";

export const cleanEmail = (s) => String(s ?? "").trim().toLowerCase();
export const looksLikeEmail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail(s));

export function reportFacts(home, photos) {
  const p = progress(home, photos);
  return {
    home: home.name,
    late: home.kind === "later",
    moveIn: home.moveIn,
    photos: photos.length,
    done: p.done,
    of: p.of,
    problems: p.problems.map(({ room, check }) => {
      const a = answer(room, check);
      return { text: `${room.name}, ${CHECKS[check].name.toLowerCase()}`, note: [a.kinds.join(", "), a.note.trim()].filter(Boolean).join(". ") };
    }),
  };
}

// Proof that an address was confirmed, kept in this browser.
const KEY = "evendoor-mail";
export function loadPasses() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}
export function savePasses(passes) {
  try {
    localStorage.setItem(KEY, JSON.stringify(passes));
  } catch { /* storage is off: the code is asked again next time */ }
}
