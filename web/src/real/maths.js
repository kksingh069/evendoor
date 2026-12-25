export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, k) => a + (b - a) * k;
// 0 before a, 1 after b, smooth between.
export const ease = (x, a, b) => {
  const k = clamp((x - a) / (b - a));
  return k * k * (3 - 2 * k);
};

// A smooth line through points, without overshooting them (Fritsch–Carlson).
export function makeCurve(xs, ys) {
  const n = xs.length;
  const d = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  const m = [0];
  for (let i = 1; i < n - 1; i++) m.push(d[i - 1] * d[i] <= 0 ? 0 : (3 * (xs[i + 1] - xs[i - 1])) / ((2 * xs[i + 1] - xs[i] - xs[i - 1]) / d[i - 1] + (xs[i + 1] + xs[i] - 2 * xs[i - 1]) / d[i]));
  m.push(0);
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const t = (x - xs[i]) / h;
    return ys[i] * (1 + 2 * t) * (1 - t) ** 2 + m[i] * h * t * (1 - t) ** 2 + ys[i + 1] * t * t * (3 - 2 * t) + m[i + 1] * h * t * t * (t - 1);
  };
}
// Rows of [x, a, b, c…] → one function giving [a, b, c…] at x.
export function track(rows) {
  const xs = rows.map((r) => r[0]);
  const curves = rows[0].slice(1).map((_, i) => makeCurve(xs, rows.map((r) => r[i + 1])));
  return (x) => curves.map((c) => c(x));
}
