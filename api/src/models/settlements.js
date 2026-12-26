// Settlements in the database. Whose turn it is and the round are part of every change, so two
// people pressing at the same moment can't overwrite each other.
import { sql } from "../db.js";
import { sums } from "../lib/settle.js";
import { codeFor } from "./approvals.js";

export const shape = (s) => ({
  deposit: s.deposit, turn: s.turn, round: s.round, cuts: s.cuts, history: s.history, settled: s.settled_at, sums: sums(s.deposit, s.cuts),
});

// The newest settlement of each home, as the tenant sees it.
export async function list(userId) {
  const rows = await sql`
    SELECT DISTINCT ON (a.home_id) a.*, s.* FROM settlements s JOIN approvals a ON a.id = s.approval_id JOIN homes h ON h.id = a.home_id
    WHERE h.user_id = ${userId} AND a.closed_at IS NULL ORDER BY a.home_id, a.created_at DESC`;
  return rows.map((r) => ({
    home: r.home_id, id: r.id, paper: r.paper_id, code: codeFor(r.id), created: r.created_at, expires: r.expires_at, opened: r.opened_at, name: r.name, bills: r.photos, ...shape(r),
  }));
}

export async function find(id) {
  const [row] = await sql`SELECT * FROM settlements WHERE approval_id = ${id}`;
  return row ?? null;
}

// The finished, dated move-out report the landlord will see.
export async function report(userId, homeId, paperId) {
  const [row] = await sql`
    SELECT p.id, p.sha256, h.data FROM papers p JOIN homes h ON h.id = p.home_id JOIN seals s ON s.sha256 = p.sha256
    WHERE p.id = ${paperId} AND p.home_id = ${homeId} AND h.user_id = ${userId} AND p.kind = 'moveout' AND cardinality(p.parts_here) = p.parts`;
  return row ?? null;
}
export async function isSettled(homeId) {
  const [row] = await sql`SELECT 1 FROM settlements s JOIN approvals a ON a.id = s.approval_id WHERE a.home_id = ${homeId} AND s.turn = 'done' AND a.closed_at IS NULL`;
  return Boolean(row);
}

export const create = (id, homeId, r, snapshot, deposit, days) => sql`
  WITH link AS (
    INSERT INTO approvals (id, home_id, paper_id, sha256, snapshot, expires_at, kind)
    VALUES (${id}, ${homeId}, ${r.id}, ${r.sha256}, ${JSON.stringify(snapshot)}::jsonb, now() + make_interval(days => ${days}), 'settle')
    ON CONFLICT DO NOTHING RETURNING id)
  INSERT INTO settlements (approval_id, deposit) SELECT id, ${deposit} FROM link`;

// `was` is the settlement as it was read. False when somebody was faster.
// A finished one counts as answered, so its link keeps working.
export async function step(was, { by, turn, cuts, name = null, bills = null }) {
  const entry = JSON.stringify([{ by, at: new Date().toISOString(), round: was.round, cuts }]);
  const done = turn === "done";
  const rows = await sql`
    WITH moved AS (
      UPDATE settlements SET turn = ${turn}, round = round + ${by === "tenant" && !done ? 1 : 0}, cuts = ${JSON.stringify(cuts)}::jsonb,
        history = history || ${entry}::jsonb, settled_at = CASE WHEN ${done} THEN now() END
      WHERE approval_id = ${was.approval_id} AND turn = ${was.turn} AND round = ${was.round} RETURNING approval_id)
    UPDATE approvals SET name = coalesce(${name}, name), photos = coalesce(${bills && JSON.stringify(bills)}::jsonb, photos),
      answer = CASE WHEN ${done} THEN 'agree' END, answered_at = CASE WHEN ${done} THEN now() END, opened_at = coalesce(opened_at, now())
    WHERE id = (SELECT approval_id FROM moved) RETURNING id`;
  return rows.length > 0;
}
