// Sign in with Google, sign out, and who am I.
//
//   GET    /auth/google            → to Google
//   GET    /auth/google/callback   → back from Google; we start a session
//   GET    /auth/me                → { ready, user }  (ready: is sign-in switched on here?)
//   POST   /auth/logout
//   DELETE /auth/me                → deletes the account, homes, photos and papers
import { Router } from "express";
import { config } from "../config.js";
import { randomToken, safeEqual } from "../lib/crypto.js";
import * as emails from "../lib/emails.js";
import { readCookie } from "../lib/http.js";
import { sendLater } from "../lib/mail.js";
import { authorizeUrl, fetchPerson } from "../lib/google.js";
import { photoStore } from "../lib/store.js";
import { isAdmin, requireUser, sameOrigin } from "../middleware/auth.js";
import { filesOf } from "./homes.js";
import * as users from "../models/users.js";

export const authRouter = Router();
const APP = `${config.webUrl}/app`;
const ready = () => Boolean(config.google.clientId && config.google.clientSecret && photoStore.ready());

const cookie = (ms) => ({
  httpOnly: true, // page JavaScript can't read it
  secure: config.isProduction, // only over HTTPS when live
  sameSite: "lax", // other sites can't use it to make changes
  path: "/",
  maxAge: ms,
});
const TEN_MINUTES = 10 * 60 * 1000;

authRouter.get("/google", (_req, res) => {
  if (!ready()) return res.redirect(302, `${APP}?signin=off`);
  // `state` proves the sign-in started here. `verifier` (PKCE) makes a stolen code useless.
  const state = randomToken(16);
  const verifier = randomToken(32);
  res.cookie("ed_state", state, cookie(TEN_MINUTES));
  res.cookie("ed_pkce", verifier, cookie(TEN_MINUTES));
  res.redirect(302, authorizeUrl(state, verifier));
});

authRouter.get("/google/callback", async (req, res) => {
  const state = readCookie(req, "ed_state");
  const verifier = readCookie(req, "ed_pkce");
  res.clearCookie("ed_state", { path: "/" });
  res.clearCookie("ed_pkce", { path: "/" });
  const { code, error } = req.query;
  if (error) return res.redirect(302, `${APP}?signin=cancelled`);
  if (typeof code !== "string" || !state || !verifier || !safeEqual(req.query.state, state)) return res.redirect(302, `${APP}?signin=expired`);
  try {
    const user = await users.signIn(await fetchPerson(code, verifier));
    res.cookie(config.session.cookie, await users.startSession(user.id, config.session.days), cookie(config.session.days * 86_400_000));
    sendLater(user.is_new ? emails.welcome(user) : emails.signedIn(user, { userAgent: req.headers["user-agent"] }));
    res.redirect(302, `${APP}?signin=done`);
  } catch (err) {
    console.error("Google sign-in failed:", err.message);
    res.redirect(302, `${APP}?signin=failed`);
  }
});

authRouter.get("/me", async (req, res) => {
  const user = ready() ? await users.bySession(readCookie(req, config.session.cookie)) : null;
  if (user) await users.seen(user.id);
  res.set("Cache-Control", "no-store").json({ ready: ready(), user: user && { name: user.name, email: user.email, ...(isAdmin(user) && { admin: true }) } });
});

authRouter.post("/logout", sameOrigin, async (req, res) => {
  await users.endSession(readCookie(req, config.session.cookie));
  res.clearCookie(config.session.cookie, { path: "/" });
  res.status(204).end();
});

authRouter.delete("/me", sameOrigin, requireUser, async (req, res) => {
  await photoStore.remove(await filesOf(req.user.id));
  await users.remove(req.user.id);
  sendLater(emails.accountDeleted(req.user));
  res.clearCookie(config.session.cookie, { path: "/" });
  res.status(204).end();
});
