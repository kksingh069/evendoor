// What the admin area reads and changes. No query here returns a photo, a paper's
// name, a check's note, the landlord's name, or a deposit, a cut and its reason:
// those belong to the person only.
import { sql } from "../db.js";

export async function overview(month) {
  const [row] = await sql`
    SELECT (SELECT count(*)::int FROM users)                                                       AS people,
           (SELECT count(*)::int FROM users WHERE created_at > now() - interval '7 days')          AS new_people,
           (SELECT count(*)::int FROM users WHERE last_seen_at > now() - interval '7 days')        AS active_people,
           (SELECT count(*)::int FROM homes)                                                       AS homes,
           (SELECT count(*)::int FROM photos)                                                      AS photos,
           (SELECT count(*)::int FROM papers)                                                      AS papers,
           (SELECT count(*)::int FROM seals)                                                       AS seals,
           (SELECT count(*)::int FROM approvals WHERE kind = 'report' AND answer = 'agree')        AS agreed,
           (SELECT count(*)::int FROM settlements s JOIN approvals a ON a.id = s.approval_id WHERE s.turn <> 'done' AND a.closed_at IS NULL AND a.expires_at > now()) AS settling,
           (SELECT count(*)::int FROM settlements WHERE turn = 'done')                             AS settled,
           (SELECT count(*)::int FROM papers WHERE kind = 'letter')                                AS letters,
           ((SELECT coalesce(sum(bytes), 0) FROM photos) + (SELECT coalesce(sum(bytes), 0) FROM papers))::float8 AS bytes,
           coalesce((SELECT uploads FROM storage_use WHERE month = ${month}), 0)                   AS uploads,
           (SELECT count(*)::int FROM reports WHERE NOT hidden)                                    AS answers,
           (SELECT count(*)::int FROM reports WHERE NOT hidden AND created_at > now() - interval '7 days') AS new_answers`;
  return row;
}

// How far each person got. One row per stage.
export const stages = () => sql`
  SELECT stage, count(*)::int AS people FROM (
    SELECT CASE WHEN EXISTS (SELECT 1 FROM papers p JOIN homes h ON h.id = p.home_id WHERE h.user_id = u.id AND p.kind = 'report') THEN 'report'
                WHEN EXISTS (SELECT 1 FROM photos p JOIN homes h ON h.id = p.home_id WHERE h.user_id = u.id) THEN 'photos'
                WHEN EXISTS (SELECT 1 FROM homes h WHERE h.user_id = u.id) THEN 'home'
                ELSE 'joined' END AS stage
    FROM users u) s
  GROUP BY stage`;

export async function people({ q = "", stage = null, due = false, id = null, limit = 50, offset = 0 }) {
  return sql`
    SELECT *, count(*) OVER ()::int AS total FROM (
      SELECT c.*, CASE WHEN reports > 0 THEN 'report' WHEN photos > 0 THEN 'photos' WHEN homes > 0 THEN 'home' ELSE 'joined' END AS stage
      FROM (
        SELECT u.id::text AS id, u.name, u.email, u.created_at, u.last_seen_at, u.follow_up_on::text AS follow_up_on,
               coalesce(u.follow_up_on <= (now() AT TIME ZONE 'Asia/Kolkata')::date, false) AS due,
               (SELECT count(*)::int FROM homes h WHERE h.user_id = u.id) AS homes,
               (SELECT count(*)::int FROM photos p JOIN homes h ON h.id = p.home_id WHERE h.user_id = u.id) AS photos,
               (SELECT count(*)::int FROM papers p JOIN homes h ON h.id = p.home_id WHERE h.user_id = u.id) AS papers,
               (SELECT count(*)::int FROM papers p JOIN homes h ON h.id = p.home_id WHERE h.user_id = u.id AND p.kind = 'report') AS reports,
               ((SELECT coalesce(sum(p.bytes), 0) FROM photos p JOIN homes h ON h.id = p.home_id WHERE h.user_id = u.id)
                + (SELECT coalesce(sum(p.bytes), 0) FROM papers p JOIN homes h ON h.id = p.home_id WHERE h.user_id = u.id))::float8 AS bytes
        FROM users u
        WHERE (${id}::bigint IS NULL OR u.id = ${id}::bigint)
          AND (${q}::text = '' OR position(lower(${q}::text) IN lower(coalesce(u.name, '') || ' ' || u.email)) > 0)
      ) c
    ) p
    WHERE (${stage}::text IS NULL OR stage = ${stage}::text) AND (NOT ${due}::boolean OR due)
    ORDER BY created_at DESC, id DESC LIMIT ${limit} OFFSET ${offset}`;
}

export async function person(id) {
  const [who] = await people({ id });
  if (!who) return null;
  delete who.total;
  const homes = await sql`
    SELECT h.data->>'name' AS name, h.data->>'homeType' AS home_type, h.data->>'moveIn' AS move_in, h.data->>'createdAt' AS made_at, h.changed_at,
           (SELECT count(*)::int FROM photos p WHERE p.home_id = h.id) AS photos,
           (SELECT count(*)::int FROM jsonb_array_elements(h.data->'rooms') r, jsonb_each(r->'checks') c WHERE c.value->>'state' = 'ok') AS fine,
           (SELECT count(*)::int FROM jsonb_array_elements(h.data->'rooms') r, jsonb_each(r->'checks') c WHERE c.value->>'state' = 'problem') AS problems,
           EXISTS (SELECT 1 FROM approvals a WHERE a.home_id = h.id AND a.kind = 'report' AND a.answer = 'agree') AS agreed,
           (SELECT s.turn FROM settlements s JOIN approvals a ON a.id = s.approval_id 
             WHERE a.home_id = h.id AND a.closed_at IS NULL AND (s.turn = 'done' OR a.expires_at > now()) ORDER BY a.created_at DESC LIMIT 1) AS settlement,
           (SELECT coalesce(jsonb_object_agg(kind, n), '{}') FROM (SELECT kind, count(*)::int AS n FROM papers p WHERE p.home_id = h.id GROUP BY kind) k) AS papers
    FROM homes h WHERE h.user_id = ${id} ORDER BY h.changed_at DESC`;
  const notes = await sql`SELECT id::text AS id, body, created_at FROM admin_notes WHERE user_id = ${id} ORDER BY id DESC`;
  const [{ devices }] = await sql`SELECT count(*)::int AS devices FROM sessions WHERE user_id = ${id} AND expires_at > now()`;
  return { ...who, devices, homes, notes };
}

export const addNote = (userId, body) => sql`INSERT INTO admin_notes (user_id, body) VALUES (${userId}, ${body}) RETURNING id::text AS id, body, created_at`;
export const removeNote = (userId, id) => sql`DELETE FROM admin_notes WHERE id = ${id} AND user_id = ${userId} RETURNING id`;
export const followUp = (userId, on) => sql`UPDATE users SET follow_up_on = ${on}::date WHERE id = ${userId}`;
export const signOutEverywhere = (userId) => sql`DELETE FROM sessions WHERE user_id = ${userId}`;

export const answers = ({ limit, offset }) => sql`
  SELECT id::text AS id, city, area, home_type, moved_out_year, rent, deposit, returned, outcome, reasons, refund_time, had_photos, would_send, hidden, created_at,
         count(*) OVER ()::int AS total
  FROM reports ORDER BY reports.id DESC LIMIT ${limit} OFFSET ${offset}`;
export const hideAnswer = (id, hidden) => sql`UPDATE reports SET hidden = ${hidden} WHERE id = ${id} RETURNING id`;

export const log = (admin, action, about) => sql`INSERT INTO admin_log (admin, action, about) VALUES (${admin}, ${action}, ${about})`;
export const history = () => sql`SELECT id::text AS id, admin, action, about, created_at FROM admin_log ORDER BY admin_log.id DESC LIMIT 100`;
