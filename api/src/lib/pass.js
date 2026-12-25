// The "form pass": proof that a real page was opened a little while ago.
//
// Opening the survey gets a pass: "<time>.<signature>". Sending the survey needs
// it back. A bot that posts straight to the API has no pass, and one that asks
// for a pass and posts at once is too fast.
import { createHmac, timingSafeEqual } from "node:crypto";
import { config } from "../config.js";
import { HttpError } from "./http.js";

export function sign(text) {
  if (!config.formSecret) throw new Error("FORM_SECRET is not set.");
  return createHmac("sha256", config.formSecret).update(text).digest("base64url");
}

export function makePass(now = Date.now()) {
  return `${now}.${sign(`pass:${now}`)}`;
}

export function checkPass(pass, now = Date.now()) {
  const [time, signature = ""] = String(pass || "").split(".");
  const expected = Buffer.from(sign(`pass:${time}`));
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    throw new HttpError(400, "bad_pass", "This form could not be checked. Please reload the page and try again.");
  }
  const age = (now - Number(time)) / 1000;
  if (age < config.survey.minSeconds) {
    throw new HttpError(400, "too_fast", "That was very quick. Please check your answers and send again.");
  }
  if (age > config.survey.passHours * 3600) {
    throw new HttpError(400, "old_pass", "This form was open for too long. Please send it again.");
  }
}

// Turns an IP address into a code that changes every day and can't be turned back.
// `what` keeps separate counts for separate things.
export function whoToday(ip, day, what = "who") {
  return sign(`${what}:${day}:${ip}`);
}
