// Accounts and sign-in sessions.
import { sql } from "../db.js";
import { randomToken, sha256 } from "../lib/crypto.js";

export async function signIn({ googleId, email, name }) {
  const [user] = await sql`
    INSERT INTO users (google_id, email, name) VALUES (${googleId}, ${email}, ${name})
    ON CONFLICT (google_id) DO UPDATE SET email = EXCLUDED.email, name = EXCLUDED.name
    RETURNING id, email, name, (xmax = 0) AS is_new`; // xmax is 0 only for a row that was just added
  return user;
}

// Returns the token for the cookie. Only its hash is stored.
export async function startSession(userId, days) {
  const token = randomToken();
  await sql`DELETE FROM sessions WHERE expires_at < now()`;
  await sql`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (${sha256(token)}, ${userId}, now() + make_interval(days => ${days}))`;
  return token;
}

export async function bySession(token) {
  if (!token) return null;
  const [user] = await sql`
    SELECT u.id, u.email, u.name FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ${sha256(token)} AND s.expires_at > now()`;
  return user ?? null;
}

// At most one write an hour per person.
export const seen = (id) => sql`UPDATE users SET last_seen_at = now() WHERE id = ${id} AND (last_seen_at IS NULL OR last_seen_at < now() - interval '1 hour')`;

export const endSession = (token) => sql`DELETE FROM sessions WHERE token_hash = ${sha256(token || "")}`;

// Homes, photos and sessions go with it (ON DELETE CASCADE).
export const remove = (id) => sql`DELETE FROM users WHERE id = ${id}`;
