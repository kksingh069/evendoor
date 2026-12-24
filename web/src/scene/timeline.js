// The camera's path through the flat.
//
// Each stop says WHAT to look at and how much of it must fit on screen, not where
// the camera stands. The distance is worked out from the screen's shape, so the
// same path works on a wide monitor and a tall phone.
//
//   at      scroll position, 0 to 1
//   look    point to look at (metres; the flat's centre is 0,0,0)
//   from    direction from that point to the camera
//   fit     [width, height] in metres that must be visible
//   tall    [width, height] to use on a tall phone screen instead of fit
//   max     furthest the camera may stand (keeps it inside a room)
//   stand   exact place for the camera instead (to walk through the doorway)
export const STOPS = [
  { at: 0.0, look: [0, 0, 0.4], from: [0, 1, 0.02], fit: [12.6, 9.6] },
  { at: 0.07, look: [0, 0, 0.3], from: [0, 1, 0.05], fit: [11.6, 8.8] },
  { at: 0.14, look: [0.6, 0.3, 0.2], from: [0.3, 1, 0.55], fit: [14, 10.4] },
  { at: 0.21, look: [0, 0.4, 0.2], from: [0.5, 0.85, 0.95], fit: [13.2, 10] },
  { at: 0.28, look: [-0.8, 0.7, 0.8], from: [-0.1, 0.55, 1], fit: [10.6, 7] },
  { at: 0.36, look: [-4, 1.15, 3.5], from: [0.03, 0.1, 1], fit: [2.2, 2.9] },
  { at: 0.405, look: [-4, 1.15, 3.5], from: [0.02, 0.05, 1], fit: [1.7, 2.4] },
  { at: 0.434, look: [-3.95, 1.3, -0.5], stand: [-4.0, 1.4, 3.75] },
  { at: 0.466, look: [-3.62, 1.35, -0.5], from: [0.05, 0.02, 1], fit: [2.6, 2.3], max: 3.6 },
  { at: 0.51, look: [-3.95, 1.56, -0.5], from: [0.1, 0, 1], fit: [1.05, 0.95], max: 3.4 },
  { at: 0.555, look: [-3.95, 1.56, -0.5], from: [0.04, 0.02, 1], fit: [1.0, 0.9], max: 3.4 },
  { at: 0.605, look: [-2.85, 1.5, -0.5], from: [0, 0.02, 1], fit: [1.5, 1.35], max: 3.4 },
  { at: 0.65, look: [-2.85, 1.5, -0.5], from: [-0.05, 0.02, 1], fit: [1.45, 1.3], max: 3.4 },
  { at: 0.695, look: [-1.72, 1.52, -0.5], from: [-0.1, 0, 1], fit: [0.95, 0.85], max: 3.4 },
  { at: 0.735, look: [-1.72, 1.52, -0.5], from: [-0.04, 0.01, 1], fit: [0.9, 0.8], max: 3.4 },
  { at: 0.785, look: [-2.85, 1.42, 0.3], from: [0, 0.02, 1], fit: [1.5, 1.5], max: 2.9 },
  { at: 0.85, look: [-2.85, 1.42, 0.3], from: [0, 0.03, 1], fit: [1.45, 1.45], max: 2.9 },
  { at: 0.885, look: [-1.8, 1.2, 0.3], from: [0.1, 1.3, 0.7], fit: [7, 6] },
  { at: 0.94, look: [0, 1, -2], from: [0.42, 0.62, 1], fit: [24, 17], tall: [14, 14] },
  { at: 1.0, look: [1, 2.5, -9], from: [0.36, 0.4, 1], fit: [44, 30], tall: [16, 16] },
];

// Smooth curve through the stops that never swings past one (Fritsch–Carlson),
// so the camera can pause without drifting back.
export function makeCurve(times, values) {
  const n = times.length;
  const slope = [];
  for (let i = 0; i < n - 1; i++) slope.push((values[i + 1] - values[i]) / (times[i + 1] - times[i]));
  const m = values.map((_, i) => {
    if (i === 0) return slope[0];
    if (i === n - 1) return 0;
    const a = slope[i - 1];
    const b = slope[i];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  m[0] = 0;
  return (t) => {
    if (t <= times[0]) return values[0];
    if (t >= times[n - 1]) return values[n - 1];
    let i = 0;
    while (t > times[i + 1]) i++;
    const h = times[i + 1] - times[i];
    const s = (t - times[i]) / h;
    const s2 = s * s;
    const s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * values[i] + (s3 - 2 * s2 + s) * h * m[i] + (-2 * s3 + 3 * s2) * values[i + 1] + (s3 - s2) * h * m[i + 1];
  };
}

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
// 0 before a, 1 after b, eased in between.
export const ease = (t, a, b) => {
  const x = clamp((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};
// Same, with a small overshoot, for things that land or pop up.
export const pop = (t, a, b) => {
  const x = clamp((t - a) / (b - a)) - 1;
  return 1 + 2.2 * x * x * x + 1.2 * x * x;
};
