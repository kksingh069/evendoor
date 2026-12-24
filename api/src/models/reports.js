// Everything that reads or writes survey answers.
import { sql } from "../db.js";

export async function exists(submissionId) {
  const rows = await sql`SELECT 1 FROM reports WHERE submission_id = ${submissionId}`;
  return rows.length > 0;
}

// Adds one to today's count and returns it, in a single step, so two reports
// arriving at the same moment can't both see the old number.
export async function countToday(day, who) {
  const [row] = await sql`
    INSERT INTO daily_limits (day, who, count) VALUES (${day}, ${who}, 1)
    ON CONFLICT (day, who) DO UPDATE SET count = daily_limits.count + 1
    RETURNING count`;
  return row.count;
}

export async function forgetOldLimits(day) {
  await sql`DELETE FROM daily_limits WHERE day < ${day}::date`;
}

// Returns false if this submission was already saved (a double tap or a retry).
export async function add(r) {
  const rows = await sql`
    INSERT INTO reports (submission_id, city, area, home_type, moved_out_year, rent, deposit,
                         returned, outcome, reasons, refund_time, had_photos, would_send)
    VALUES (${r.submissionId}, ${r.city}, ${r.area}, ${r.homeType}, ${r.movedOutYear}, ${r.rent}, ${r.deposit},
            ${r.returned}, ${r.outcome}, ${r.reasons}, ${r.refundTime ?? null}, ${r.hadPhotos}, ${r.wouldSend})
    ON CONFLICT (submission_id) DO NOTHING
    RETURNING id`;
  return rows.length > 0;
}

// One row per city, plus one for everything together (city = null).
// "settled" leaves out people still waiting, since their story isn't over.
export async function totals() {
  return sql`
    SELECT city,
           count(*)::int                                                              AS reports,
           count(*) FILTER (WHERE outcome <> 'waiting')::int                          AS settled,
           count(*) FILTER (WHERE outcome = 'waiting')::int                           AS waiting,
           count(*) FILTER (WHERE outcome = 'full')::int                              AS full_back,
           count(*) FILTER (WHERE outcome = 'partial')::int                           AS partly_back,
           count(*) FILTER (WHERE outcome = 'none')::int                              AS none_back,
           count(*) FILTER (WHERE returned > 0)::int                                  AS refunded,
           count(*) FILTER (WHERE refund_time IN ('week', 'month'))::int              AS within_month,
           count(*) FILTER (WHERE outcome <> 'waiting' AND had_photos)::int           AS with_photos,
           count(*) FILTER (WHERE outcome = 'full' AND had_photos)::int               AS with_photos_full,
           count(*) FILTER (WHERE outcome <> 'waiting' AND NOT had_photos)::int       AS no_photos,
           count(*) FILTER (WHERE outcome = 'full' AND NOT had_photos)::int           AS no_photos_full,
           count(*) FILTER (WHERE would_send = 'yes')::int                            AS would_send,
           coalesce(sum(deposit) FILTER (WHERE outcome <> 'waiting'), 0)::float8      AS deposits,
           coalesce(sum(deposit - returned) FILTER (WHERE outcome <> 'waiting'), 0)::float8 AS kept,
           percentile_cont(0.5) WITHIN GROUP (ORDER BY deposit::float8 / rent)        AS median_months
    FROM reports
    WHERE NOT hidden
    GROUP BY GROUPING SETS ((city), ())`;
}

export async function reasonCounts() {
  return sql`
    SELECT city, reason, count(*)::int AS people
    FROM reports, unnest(reasons) AS reason
    WHERE NOT hidden
    GROUP BY city, reason
    ORDER BY people DESC, reason`;
}
