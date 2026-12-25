// Codes for confirming an email address, and PDFs waiting to be sent.
import { sql } from "../db.js";

export const saveCode = (who, codeHash, minutes) => sql`
  INSERT INTO email_codes (who, code_hash, expires_at) VALUES (${who}, ${codeHash}, now() + make_interval(mins => ${minutes}))
  ON CONFLICT (who) DO UPDATE SET code_hash = EXCLUDED.code_hash, expires_at = EXCLUDED.expires_at, tries = 0`;

// Counts the try and reads the code in one step, so fast guesses can't share one count.
export async function tryCode(who, maxTries) {
  const [row] = await sql`
    UPDATE email_codes SET tries = tries + 1 WHERE who = ${who} AND expires_at > now() AND tries < ${maxTries} RETURNING code_hash`;
  return row?.code_hash ?? null;
}
export const dropCode = (who) => sql`DELETE FROM email_codes WHERE who = ${who}`;

export const start = (id, data) => sql`INSERT INTO report_mails (id, data) VALUES (${id}, ${JSON.stringify(data)}::jsonb) ON CONFLICT (id) DO NOTHING`;
export async function find(id) {
  const [row] = await sql`SELECT data, sent_at FROM report_mails WHERE id = ${id}`;
  return row ?? null;
}
export async function partArrived(id, part) {
  const [row] = await sql`
    UPDATE report_mails SET arrived = CASE WHEN ${part}::int = ANY(arrived) THEN arrived ELSE arrived || ${part}::int END
    WHERE id = ${id} RETURNING arrived`;
  return row?.arrived ?? [];
}
// Only one request may send it, even if the last part comes twice at the same moment.
export async function claim(id) {
  return (await sql`UPDATE report_mails SET sent_at = now() WHERE id = ${id} AND sent_at IS NULL RETURNING id`).length > 0;
}
export const unclaim = (id) => sql`UPDATE report_mails SET sent_at = NULL WHERE id = ${id}`;
export const forgetWords = (id) => sql`UPDATE report_mails SET data = NULL WHERE id = ${id}`;

// Things nobody finished yesterday. Returns them, so their files can be removed too.
export async function clearOld() {
  await sql`DELETE FROM email_codes WHERE expires_at < now()`;
  return sql`DELETE FROM report_mails WHERE created_at < now() - interval '1 day' RETURNING id, arrived`;
}
