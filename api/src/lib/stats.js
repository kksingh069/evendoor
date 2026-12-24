// Turns raw counts into what the public may see.
//
// The 10-report rule: a group smaller than `minGroup` gets no numbers at all,
// only how many reports it has. This protects people (in a group of two, one
// person could work out the other's answer) and stops tiny samples looking like facts.
import { config } from "../config.js";

const { goal, minGroup, minReason } = config.survey;
const percent = (part, whole) => Math.round((part / whole) * 100);
const share = (part, whole) => (whole >= minGroup ? { percent: percent(part, whole), of: whole } : null);

export const CITIES = [
  { id: "delhi-ncr", name: "Delhi-NCR" },
  { id: "bengaluru", name: "Bengaluru" },
];

function cityView(city, row, reasons) {
  const reports = row?.reports ?? 0;
  const base = { ...city, reports, needed: Math.max(0, minGroup - reports) };
  if (reports < minGroup) return { ...base, ready: false };

  const cuts = row.partly_back + row.none_back;
  const withPhotos = share(row.with_photos_full, row.with_photos);
  const noPhotos = share(row.no_photos_full, row.no_photos);
  return {
    ...base,
    ready: true,
    medianMonths: Math.round(row.median_months * 10) / 10,
    wouldSend: share(row.would_send, reports),
    // Three shares that add up to one group, so all are shown or none.
    outcomes:
      row.settled >= minGroup
        ? {
            of: row.settled,
            full: percent(row.full_back, row.settled),
            partly: percent(row.partly_back, row.settled),
            none: percent(row.none_back, row.settled),
          }
        : null,
    moneyKept: row.settled >= minGroup ? { percent: percent(row.kept, row.deposits), of: row.settled } : null,
    withinMonth: share(row.within_month, row.refunded),
    photos: withPhotos && noPhotos ? { with: withPhotos, without: noPhotos } : null,
    reasons:
      cuts >= minGroup
        ? reasons
            .filter((r) => r.city === city.id && r.people >= minReason)
            .map((r) => ({ reason: r.reason, percent: percent(r.people, cuts) }))
        : [],
    cuts: cuts >= minGroup ? cuts : null,
  };
}

export function publicStats(rows, reasons) {
  const all = rows.find((r) => r.city === null);
  return {
    total: all?.reports ?? 0,
    goal,
    minGroup,
    cities: CITIES.map((c) => cityView(c, rows.find((r) => r.city === c.id), reasons)),
  };
}
