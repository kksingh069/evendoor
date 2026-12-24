// ₹1,50,000 — Indian grouping, no paise.
const format = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
export const rupees = (n) => `₹${format.format(Math.round(n))}`;

// "₹ 1,50,000" or "150000" → 150000. Empty → null.
export function readRupees(text) {
  const digits = String(text).replace(/[^\d]/g, "").slice(0, 9);
  return digits ? Number(digits) : null;
}
export const showRupees = (n) => (n === null || n === undefined ? "" : format.format(n));
