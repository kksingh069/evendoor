// Google sign-in (OAuth 2.0 with PKCE):
//   1. send the person to Google's "Choose an account" page
//   2. Google sends back a one-time code; our server swaps it for a token
//   3. read their id, email and name once, then forget the token
import { createHash } from "node:crypto";
import { config } from "../config.js";
import { HttpError } from "./http.js";

const failed = () => new HttpError(401, "sign_in_failed", "Google did not accept the sign-in. Please try again.");

export function authorizeUrl(state, verifier) {
  const params = new URLSearchParams({
    client_id: config.google.clientId,
    redirect_uri: config.google.callbackUrl,
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  return `${config.google.endpoints.authorize}?${params}`;
}

export async function fetchPerson(code, verifier) {
  const res = await fetch(config.google.endpoints.token, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: config.google.clientId,
      client_secret: config.google.clientSecret,
      redirect_uri: config.google.callbackUrl,
      grant_type: "authorization_code",
      code_verifier: verifier,
    }),
  });
  const { access_token: token } = await res.json().catch(() => ({}));
  if (!res.ok || !token) throw failed();

  const who = await fetch(config.google.endpoints.userinfo, { headers: { authorization: `Bearer ${token}` } });
  const p = await who.json().catch(() => ({}));
  if (!who.ok || !p.sub || !p.email || p.email_verified === false) throw failed();
  return { googleId: String(p.sub), email: p.email, name: p.name || null };
}
