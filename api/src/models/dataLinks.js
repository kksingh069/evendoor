// Private links for giving a person their data back.
import { sql } from "../db.js";
import { randomToken, sha256 } from "../lib/crypto.js";

// Returns the token once. Only its hash is stored, so it can't be shown again.
export async function create(userId, hours) {
  const token = randomToken();
  const [{ expires_at }] = await sql`
    INSERT INTO data_links (user_id, token_hash, expires_at) VALUES (${userId}, ${sha256(token)}, now() + make_interval(hours => ${hours}))
    ON CONFLICT (user_id) DO UPDATE SET token_hash = EXCLUDED.token_hash, expires_at = EXCLUDED.expires_at, opened_at = NULL, created_at = now()
    RETURNING expires_at`;
  return { token, expires_at };
}

export async function ownerOf(token) {
  const [row] = await sql`
    UPDATE data_links SET opened_at = coalesce(opened_at, now())
    WHERE token_hash = ${sha256(token)} AND expires_at > now() RETURNING user_id`;
  return row?.user_id ?? null;
}

export async function of(userId) {
  const [row] = await sql`SELECT created_at, expires_at, opened_at FROM data_links WHERE user_id = ${userId} AND expires_at > now()`;
  return row ?? null;
}

export const remove = (userId) => sql`DELETE FROM data_links WHERE user_id = ${userId}`;
