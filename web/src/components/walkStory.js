// The words of the walk and the money story, kept apart from the 3D.
//
// show: [appears, fully here, starts leaving, gone] as scroll positions from 0 to 1.
export const BEATS = {
  start: [-1, -1, 0.045, 0.075],
  plan: [0.1, 0.135, 0.19, 0.215],
  key: [0.235, 0.265, 0.33, 0.36],
  leave: [0.452, 0.47, 0.483, 0.497],
  nails: [0.505, 0.522, 0.57, 0.585],
  paint: [0.6, 0.618, 0.662, 0.677],
  hole: [0.69, 0.706, 0.742, 0.757],
  proof: [0.772, 0.79, 0.852, 0.868],
  street: [0.93, 0.965, 2, 2],
};
export const ORDER = Object.keys(BEATS);

// Example cuts, as a share of the deposit. `fair` = a cut the tenant really owes.
export const CUTS = {
  nails: { at: 0.53, share: 0.08, fair: false },
  paint: { at: 0.625, share: 0.24, fair: false },
  hole: { at: 0.712, share: 0.06, fair: true },
};
const BACK = [0.815, 0.848]; // the stamp lands, unfair cuts come back

const nice = (n) => Math.round(n / 100) * 100;
export const cutAmount = (deposit, name) => nice(deposit * CUTS[name].share);
export const withoutProof = (deposit) => deposit - Object.keys(CUTS).reduce((sum, k) => sum + cutAmount(deposit, k), 0);
export const withProof = (deposit) => deposit - Object.keys(CUTS).filter((k) => CUTS[k].fair).reduce((sum, k) => sum + cutAmount(deposit, k), 0);

const step = (t, a, b) => {
  const x = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

// How much of the deposit is left at this scroll position.
export function depositAt(t, deposit) {
  let left = deposit;
  for (const name of Object.keys(CUTS)) {
    const { at, fair } = CUTS[name];
    left -= cutAmount(deposit, name) * step(t, at, at + 0.022) * (fair ? 1 : 1 - step(t, ...BACK));
  }
  return left;
}

export function opacityAt(name, t) {
  const [a, b, c, d] = BEATS[name];
  if (t < a || t > d) return 0;
  if (t < b) return step(t, a, b);
  return t <= c ? 1 : 1 - step(t, c, d);
}
