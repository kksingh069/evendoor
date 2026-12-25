// A safe error type and input checking.
import { config } from "../config.js";

// Throw this from a route to send a clear error to the browser.
export class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// Checks input against a zod schema. Bad input → 400 with a readable message.
export function validate(schema, input) {
  const result = schema.safeParse(input ?? {});
  if (!result.success) {
    const issue = result.error.issues[0];
    const err = new HttpError(400, "invalid_input", issue.message);
    err.field = issue.path.join(".") || undefined;
    throw err;
  }
  return result.data;
}

// On Vercel this header is set by Vercel itself, so a visitor can't fake it.
// Anywhere else it could be faked, so we use the real connection.
export function visitorIp(req) {
  return (config.onVercel && req.headers["x-real-ip"]) || req.socket.remoteAddress || "unknown";
}

export function readCookie(req, name) {
  for (const part of (req.headers.cookie || "").split(";")) {
    const at = part.indexOf("=");
    if (part.slice(0, at).trim() === name) {
      try {
        return decodeURIComponent(part.slice(at + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}
