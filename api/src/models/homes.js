// Move-in reports and their photos. Every query names the user, so one person can
// never read or change another person's home, even by guessing its id.
import { sql } from "../db.js";

export async function list(userId) {
  const homes = await sql`SELECT id, data, changed_at FROM homes WHERE user_id = ${userId} ORDER BY changed_at DESC`;
  const photos = await sql`
    SELECT p.id, p.home_id, p.room_id, p.check_id, p.stage, p.before_id, p.source, p.sha256, p.taken_at, p.received_at
    FROM photos p JOIN homes h ON h.id = p.home_id WHERE h.user_id = ${userId} ORDER BY p.taken_at`;
  const papers = await sql`
    SELECT p.id, p.home_id, p.kind, p.name, p.type, p.sha256, p.bytes, p.parts, p.made_at, s.sealed_at, p.received_at
    FROM papers p JOIN homes h ON h.id = p.home_id LEFT JOIN seals s ON s.sha256 = p.sha256
    WHERE h.user_id = ${userId} AND cardinality(p.parts_here) = p.parts ORDER BY p.made_at`;
  return homes.map((h) => ({
    ...h.data,
    id: h.id,
    photos: photos
      .filter((p) => p.home_id === h.id)
      .map((p) => ({ id: p.id, room: p.room_id, check: p.check_id, stage: p.stage, before: p.before_id, source: p.source, sha: p.sha256, taken: p.taken_at, received: p.received_at })),
    papers: papers
      .filter((p) => p.home_id === h.id)
      .map((p) => ({ id: p.id, kind: p.kind, name: p.name, type: p.type, sha: p.sha256, bytes: p.bytes, parts: p.parts, made: p.made_at, sealedAt: p.sealed_at, received: p.received_at })),
  }));
}

export async function count(userId) {
  const [row] = await sql`SELECT count(*)::int AS n FROM homes WHERE user_id = ${userId}`;
  return row.n;
}

export async function ownerOf(homeId) {
  const [row] = await sql`SELECT user_id FROM homes WHERE id = ${homeId}`;
  return row ? row.user_id : null;
}

// The newest change wins. An older copy from a second phone never replaces it.
export async function save(userId, id, data) {
  const rows = await sql`
    INSERT INTO homes (id, user_id, data, changed_at) VALUES (${id}, ${userId}, ${JSON.stringify(data)}::jsonb, ${data.changedAt})
    ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, changed_at = EXCLUDED.changed_at, received_at = now()
      WHERE homes.user_id = EXCLUDED.user_id AND homes.changed_at <= EXCLUDED.changed_at
    RETURNING id`;
  return rows.length > 0;
}

export const remove = (userId, id) => sql`DELETE FROM homes WHERE id = ${id} AND user_id = ${userId}`;

export async function photo(userId, homeId, id) {
  const [row] = await sql`
    SELECT p.id, p.sha256 FROM photos p JOIN homes h ON h.id = p.home_id
    WHERE p.id = ${id} AND p.home_id = ${homeId} AND h.user_id = ${userId}`;
  return row ?? null;
}

export async function photoIds(userId, homeId = null) {
  const rows = await sql`
    SELECT p.id, p.home_id, p.stage FROM photos p JOIN homes h ON h.id = p.home_id
    WHERE h.user_id = ${userId} AND (${homeId}::uuid IS NULL OR h.id = ${homeId}::uuid)`;
  return rows;
}

export async function addPhoto(homeId, id, p, bytes) {
  const [row] = await sql`
    INSERT INTO photos (id, home_id, room_id, check_id, stage, before_id, source, sha256, bytes, taken_at)
    VALUES (${id}, ${homeId}, ${p.room}, ${p.check}, ${p.stage}, ${p.before ?? null}, ${p.source}, ${p.sha}, ${bytes}, ${p.taken})
    ON CONFLICT (id) DO NOTHING RETURNING received_at`;
  return row?.received_at ?? null;
}

export const removePhoto = (homeId, id) => sql`DELETE FROM photos WHERE id = ${id} AND home_id = ${homeId}`;

// ---- papers ----
export async function paper(userId, homeId, id) {
  const [row] = await sql`
    SELECT p.id, p.type, p.parts, p.parts_here FROM papers p JOIN homes h ON h.id = p.home_id
    WHERE p.id = ${id} AND p.home_id = ${homeId} AND h.user_id = ${userId}`;
  return row ?? null;
}

export async function paperParts(userId, homeId = null) {
  return sql`
    SELECT p.id, p.home_id, p.parts FROM papers p JOIN homes h ON h.id = p.home_id
    WHERE h.user_id = ${userId} AND (${homeId}::uuid IS NULL OR h.id = ${homeId}::uuid)`;
}

export const addPaper = (homeId, id, p) => sql`
  INSERT INTO papers (id, home_id, kind, name, type, sha256, bytes, parts, made_at)
  VALUES (${id}, ${homeId}, ${p.kind}, ${p.name}, ${p.type}, ${p.sha}, ${p.bytes}, ${p.parts}, ${p.made})
  ON CONFLICT (id) DO NOTHING`;

// Notes that a part is stored. Returns how many are here now.
export async function partArrived(id, part) {
  const [row] = await sql`
    UPDATE papers SET parts_here = CASE WHEN ${part} = ANY(parts_here) THEN parts_here ELSE parts_here || ${part}::smallint END
    WHERE id = ${id} RETURNING cardinality(parts_here) AS here, received_at`;
  return row;
}

export const removePaper = (homeId, id) => sql`DELETE FROM papers WHERE id = ${id} AND home_id = ${homeId}`;

// Takes one upload from this month's allowance, in one step, so two uploads can't both
// take the last one. False when the month or the space is used up.
export async function takeUpload(month, bytes, limits) {
  const [space] = await sql`SELECT (SELECT coalesce(sum(bytes), 0) FROM photos) + (SELECT coalesce(sum(bytes), 0) FROM papers) + (SELECT coalesce(sum(bytes), 0) FROM approval_photos) AS used`;
  if (Number(space.used) + bytes > limits.totalBytes) return false;
  const rows = await sql`
    INSERT INTO storage_use (month, uploads) VALUES (${month}, 1)
    ON CONFLICT (month) DO UPDATE SET uploads = storage_use.uploads + 1 WHERE storage_use.uploads < ${limits.uploadsPerMonth}
    RETURNING uploads`;
  return rows.length > 0;
}
