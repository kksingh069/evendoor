// The whole walk on one ruler. Everything is placed by "screens scrolled", from 0 to LENGTH.
import { clamp, ease } from "./maths";

export const LENGTH = 31;

// Where each part begins and ends. Parts overlap a little so one becomes the next.
export const DESK = [0, 8.2];
export const DOOR = [7.9, 14.4];
export const WALL = [12.6, 26.6];
export const HOME = [26.2, 31];

// Words: [appear, fully there, start leaving, gone]
export const WORDS = {
  open: [-1, -0.5, 0.7, 1.2],
  clause: [1.9, 2.3, 3.0, 3.35],
  key: [4.2, 4.7, 5.6, 6.0],
  lock: [9.0, 9.35, 10.1, 10.4],
  nail: [15.0, 15.4, 16.5, 16.8],
  paint: [17.7, 18.1, 19.2, 19.5],
  hole: [20.4, 20.8, 21.9, 22.2],
  proof: [23.2, 23.6, 24.5, 24.8],
  wear: [25.3, 25.6, 26.3, 26.6],
  end: [28.6, 29.2, 99, 100],
};

// Example cuts, as a share of the deposit. `back` = when proof brings the money back.
export const CUTS = {
  nail: { at: 15.5, share: 0.08, back: 23.7 },
  paint: { at: 18.2, share: 0.24, back: 25.6 },
  hole: { at: 20.9, share: 0.06, back: null },
};
const nice = (n) => Math.round(n / 100) * 100;
export const cutAmount = (deposit, name) => nice(deposit * CUTS[name].share);
const total = (deposit, which) => Object.keys(CUTS).filter(which).reduce((sum, k) => sum + cutAmount(deposit, k), 0);
export const withoutProof = (deposit) => deposit - total(deposit, () => true);
export const withProof = (deposit) => deposit - total(deposit, (k) => CUTS[k].back === null);

export function depositAt(u, deposit) {
  let left = deposit;
  for (const [name, { at, back }] of Object.entries(CUTS)) {
    left -= cutAmount(deposit, name) * ease(u, at, at + 0.7) * (back === null ? 1 : 1 - ease(u, back, back + 0.7));
  }
  return left;
}

// 0 to 1 inside one part.
export const within = (u, [a, b]) => clamp((u - a) / (b - a));
