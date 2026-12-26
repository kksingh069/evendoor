// Who is asking, and may they make changes?
import { config } from "../config.js";
import { HttpError, readCookie } from "../lib/http.js";
import * as users from "../models/users.js";

export async function requireUser(req, _res, next) {
  req.user = await users.bySession(readCookie(req, config.session.cookie));
  if (!req.user) throw new HttpError(401, "signed_out", "Please sign in again.");
  next();
}

export const isAdmin = (user) => Boolean(user) && config.adminEmails.includes(user.email.toLowerCase());

// Everyone else gets the same answer as for a page that does not exist.
export async function requireAdmin(req, _res, next) {
  req.user = await users.bySession(readCookie(req, config.session.cookie));
  if (!isAdmin(req.user)) throw new HttpError(404, "not_found", "This route does not exist.");
  next();
}

// Changes made with the cookie must come from our own website (stops CSRF).
export function sameOrigin(req, _res, next) {
  if (req.method === "GET" || req.method === "HEAD") return next();
  if (!config.webOrigins.includes(req.headers.origin)) throw new HttpError(403, "bad_origin", "This request must come from the Evendoor website.");
  next();
}

export const paperPath = (homeId, paperId, part) => `homes/${homeId}/papers/${paperId}/${part}`;
export const landlordPhotoPath = (homeId, approvalId, photoId) => `homes/${homeId}/approvals/${approvalId}/${photoId}.jpg`;
export const photoPath = (homeId, photoId) => `homes/${homeId}/${photoId}.jpg`;
