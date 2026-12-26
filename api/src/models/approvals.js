// The landlord's answers. The link's code is a signature made from the id, so it is
// stored nowhere and can still be shown to the tenant again.
import { sql } from "../db.js";
import { safeEqual } from "../lib/crypto.js";
import { sign } from "../lib/pass.js";

export const codeFor = (id) => `${id}.${sign(`approval:${id}`).slice(0, 24)}`;
export function idFrom(code) {
  const id = /^([0-9a-f-]{36})\.[\w-]{24}$/.exec(code ?? "")?.[1];
  return id && safeEqual(code, codeFor(id)) ? id : null;
}

// "ravi.sharma@gmail.com" → "r…@gmail.com". Enough to recognise, not enough to write to.
export const hint = (email) => (email ? email.replace(/^(.).*(@.*)$/, "$1…$2") : null);

// What the tenant sees.
export async function list(userId) {
  const rows = await sql`
    SELECT a.* FROM approvals a JOIN homes h ON h.id = a.home_id WHERE h.user_id = ${userId} AND a.kind = 'report' ORDER BY a.created_at DESC`;
  return rows.map((a) => ({
    home: a.home_id, id: a.id, paper: a.paper_id, sha: a.sha256, code: a.closed_at ? null : codeFor(a.id),
    created: a.created_at, expires: a.expires_at, opened: a.opened_at, closed: a.closed_at,
    answer: a.answer, name: a.name, reason: a.reason, items: a.items, photos: a.photos, email: hint(a.email), answered: a.answered_at,
  }));
}

// The finished, dated move-in report this is about.
export async function report(userId, homeId, paperId) {
  const [row] = await sql`
    SELECT p.id, p.sha256, h.data, s.sealed_at FROM papers p JOIN homes h ON h.id = p.home_id JOIN seals s ON s.sha256 = p.sha256
    WHERE p.id = ${paperId} AND p.home_id = ${homeId} AND h.user_id = ${userId} AND p.kind = 'report' AND cardinality(p.parts_here) = p.parts`;
  return row ?? null;
}
export const photosOf = (homeId, stages) => sql`
  SELECT id, room_id, check_id, stage, before_id, source, taken_at FROM photos WHERE home_id = ${homeId} AND stage = ANY(${stages}) ORDER BY taken_at`;
export const photoForLink = (p) => ({ id: p.id, room: p.room_id, check: p.check_id, stage: p.stage, before: p.before_id, source: p.source, taken: p.taken_at });

export async function openFor(paperId) {
  const [row] = await sql`SELECT id, answer, expires_at > now() AS works FROM approvals WHERE paper_id = ${paperId} AND closed_at IS NULL`;
  return row ?? null;
}
// Older links nobody answered stop working, so the landlord can't answer the wrong report.
export const closeUnanswered = (homeId, kind) => sql`UPDATE approvals SET closed_at = now() WHERE home_id = ${homeId} AND kind = ${kind} AND answer IS NULL AND closed_at IS NULL`;
export const create = (id, homeId, r, snapshot, days) => sql`
  INSERT INTO approvals (id, home_id, paper_id, sha256, snapshot, expires_at)
  VALUES (${id}, ${homeId}, ${r.id}, ${r.sha256}, ${JSON.stringify(snapshot)}::jsonb, now() + make_interval(days => ${days}))
  ON CONFLICT DO NOTHING`;
export const close = (userId, homeId, id) => sql`
  UPDATE approvals SET closed_at = coalesce(closed_at, now())
  WHERE id = ${id} AND home_id = (SELECT h.id FROM homes h WHERE h.id = ${homeId} AND h.user_id = ${userId})`;

// What the landlord's link opens.
export async function find(id) {
  const [row] = await sql`
    SELECT a.*, a.expires_at > now() AS works, h.user_id, u.email AS owner_email, u.name AS owner_name, p.name AS paper_name, p.parts AS paper_parts, s.sealed_at
    FROM approvals a JOIN homes h ON h.id = a.home_id JOIN users u ON u.id = h.user_id
    LEFT JOIN papers p ON p.id = a.paper_id LEFT JOIN seals s ON s.sha256 = a.sha256
    WHERE a.id = ${id}`;
  return row ?? null;
}
export const opened = (id) => sql`UPDATE approvals SET opened_at = now() WHERE id = ${id} AND opened_at IS NULL`;

// One answer, ever. Two taps at the same moment can't both win.
export async function answer(id, a) {
  const rows = await sql`
    UPDATE approvals SET answer = ${a.answer}, name = ${a.name}, reason = ${a.reason}, items = ${JSON.stringify(a.items)}::jsonb, photos = ${JSON.stringify(a.photos)}::jsonb, device = ${a.device}, answered_at = now(), opened_at = coalesce(opened_at, now())
    WHERE id = ${id} AND answer IS NULL AND closed_at IS NULL AND expires_at > now() RETURNING answered_at`;
  return rows[0]?.answered_at ?? null;
}
export const setEmail = (id, email) => sql`UPDATE approvals SET email = coalesce(email, ${email}) WHERE id = ${id}`;

// ---- the landlord's photos ----
export const photosFrom = (id) => sql`SELECT id, sha256 FROM approval_photos WHERE approval_id = ${id} ORDER BY received_at`;
export const addPhoto = (approvalId, id, sha, bytes) => sql`
  INSERT INTO approval_photos (id, approval_id, sha256, bytes) VALUES (${id}, ${approvalId}, ${sha}, ${bytes}) ON CONFLICT (id) DO NOTHING`;
// For deleting a home or an account: every photo landlords sent about it.
export const photosAbout = (userId, homeId = null) => sql`
  SELECT p.id, p.approval_id, a.home_id FROM approval_photos p JOIN approvals a ON a.id = p.approval_id JOIN homes h ON h.id = a.home_id
  WHERE h.user_id = ${userId} AND (${homeId}::uuid IS NULL OR h.id = ${homeId}::uuid)`;
// The tenant opening one: only photos that came with an answer.
export async function answeredPhoto(userId, homeId, approvalId, photo) {
  const [row] = await sql`
    SELECT a.photos FROM approvals a JOIN homes h ON h.id = a.home_id
    WHERE a.id = ${approvalId} AND a.home_id = ${homeId} AND h.user_id = ${userId}`;
  return Boolean(row?.photos.some((p) => p.id === photo));
}

// ---- reminders ----
// Claims and returns them in one step, so two runs can't send the same one.
export const claimReminders = (days, most) => sql`
  UPDATE approvals a SET reminded_at = now() FROM homes h, users u
  WHERE h.id = a.home_id AND u.id = h.user_id AND a.id IN (
    SELECT id FROM approvals WHERE kind = 'report' AND answer IS NULL AND closed_at IS NULL AND reminded_at IS NULL AND expires_at > now()
      AND created_at < now() - make_interval(days => ${days}) ORDER BY created_at LIMIT ${most})
  RETURNING a.id, a.home_id, a.snapshot, a.opened_at, u.email AS owner_email`;
export const unclaimReminder = (id) => sql`UPDATE approvals SET reminded_at = NULL WHERE id = ${id}`;

// For the public "was this changed?" page: the answer and its date, never a name.
export async function forFile(sha) {
  const [row] = await sql`SELECT answer, answered_at FROM approvals WHERE sha256 = ${sha} AND kind = 'report' AND answer IS NOT NULL ORDER BY answered_at DESC LIMIT 1`;
  return row ? { answer: row.answer, at: row.answered_at } : null;
}
