// Everything the move-in report knows, in one place. Components read it with useHomes();
// every change is written to the phone first, and to the safe copy when signed in.
import { useSyncExternalStore } from "react";
import { roomsFor } from "./checklist";
import * as db from "./db";
import { cleanEmail, loadPasses, reportFacts, savePasses } from "./mail";
import { beforePhotos, isAfter, keyOf } from "./moveout";
import { isOurs } from "./papers";
import * as remote from "./remote";

let state = { loaded: false, broken: false, homes: [], photos: [], papers: [], me: null, canSignIn: false, sync: "idle", left: 0, trouble: null, passes: {}, codeFor: null, mailing: null };
const listeners = new Set();
function set(change) {
  state = { ...state, ...change };
  listeners.forEach((l) => l());
}
const subscribe = (l) => (listeners.add(l), () => listeners.delete(l));
const server = state;
export const useHomes = () => useSyncExternalStore(subscribe, () => state, () => server);

const now = () => new Date().toISOString();
const newest = (a, b) => b.made.localeCompare(a.made);
const byDate = (a, b) => b.createdAt.localeCompare(a.createdAt);

export async function start() {
  if (state.loaded) return;
  try {
    const [homes, photos, papers] = await Promise.all([db.all("homes"), db.all("photos"), db.all("papers")]);
    set({ loaded: true, passes: loadPasses(), homes: homes.sort(byDate), photos: photos.sort((a, b) => a.taken.localeCompare(b.taken)), papers: papers.sort(newest) });
  } catch {
    // Some private windows have no database. Say so before anyone takes 40 photos.
    set({ loaded: true, broken: true });
    return;
  }
  addEventListener("online", sync);
  // Coming back to this page: the landlord may have answered meanwhile.
  document.addEventListener("visibilitychange", () => { if (!document.hidden && state.homes.some(waitsForLandlord)) sync(); });
  await checkSignIn();
}

export async function checkSignIn() {
  const { ready, user } = await remote.me();
  set({ canSignIn: ready, me: user });
  // Google already confirmed this address, so no code is needed for it.
  if (user && !state.passes[cleanEmail(user.email)]) {
    const mine = await remote.myMailPass().catch(() => null);
    if (mine) keepPass(mine.email, mine.pass);
  }
  sync();
}

// ---- homes ----
export async function addHome(details) {
  const t = now();
  const home = { id: crypto.randomUUID(), ...details, rooms: roomsFor(details.homeType), createdAt: t, changedAt: t, contentAt: t, savedAt: null, account: state.me?.email ?? null };
  await db.put("homes", home);
  set({ homes: [home, ...state.homes] });
  navigator.storage?.persist?.(); // asks the browser not to clear our photos when space is low
  later();
  return home.id;
}

// `contentAt` is the last change that belongs in the PDF. Changing where it is emailed does not.
export async function changeHome(id, change, { inPdf = true } = {}) {
  const old = state.homes.find((h) => h.id === id);
  if (!old) return;
  const home = { ...old, ...(typeof change === "function" ? change(old) : change), changedAt: now() };
  home.contentAt = inPdf ? home.changedAt : (old.contentAt ?? old.changedAt);
  set({ homes: state.homes.map((h) => (h.id === id ? home : h)) });
  await db.put("homes", home);
  later();
}

export function setCheck(homeId, roomId, checkId, change) {
  return changeHome(homeId, (h) => ({
    rooms: h.rooms.map((r) => (r.id === roomId ? { ...r, checks: { ...r.checks, [checkId]: { state: null, kinds: [], note: "", ...r.checks[checkId], ...change } } } : r)),
  }));
}

export async function deleteHome(id) {
  const home = state.homes.find((h) => h.id === id);
  await db.removeHome(id, state.photos.filter((p) => p.home === id).map((p) => p.id), state.papers.filter((p) => p.home === id).map((p) => p.id));
  if (home?.savedAt) await db.put("gone", { id, path: `/v1/homes/${id}`, account: home.account });
  set({ homes: state.homes.filter((h) => h.id !== id), photos: state.photos.filter((p) => p.home !== id), papers: state.papers.filter((p) => p.home !== id) });
  later();
}

export async function deleteRoom(homeId, roomId) {
  for (const p of state.photos.filter((x) => x.home === homeId && x.room === roomId)) await deletePhoto(p.id);
  await changeHome(homeId, (h) => ({ rooms: h.rooms.filter((r) => r.id !== roomId) }));
}

// ---- moving out ----
// These changes never touch `contentAt`: the move-in report stays as it was.
const changeMoveOut = (homeId, change) =>
  changeHome(homeId, (h) => ({ moveOut: { ...h.moveOut, ...change(h.moveOut), changedAt: now() } }), { inPdf: false });

export const startMoveOut = (homeId, day) => {
  const t = now();
  return changeHome(homeId, { moveOut: { day, startedAt: t, changedAt: t, checks: {} } }, { inPdf: false });
};
export function setMoveOutCheck(homeId, roomId, checkId, change) {
  const key = keyOf(roomId, checkId);
  return changeMoveOut(homeId, ({ checks }) => ({ checks: { ...checks, [key]: { state: null, kinds: [], note: "", ...checks[key], ...change } } }));
}
// `before` is the move-in photo it repeats, or null. A new try replaces the last one.
export async function addAfterPhoto(homeId, roomId, checkId, before, photo) {
  const last = before && state.photos.find((p) => p.home === homeId && p.before === before);
  await addPhoto(homeId, roomId, checkId, { ...photo, stage: "out", before });
  if (last) await deletePhoto(last.id);
}
export async function cancelMoveOut(homeId) {
  for (const p of state.photos.filter((x) => x.home === homeId && isAfter(x))) await deletePhoto(p.id);
  await changeHome(homeId, { moveOut: null }, { inPdf: false });
}

// ---- photos ----
// The home is newer after a photo comes or goes, so other devices will look again.
const photosChanged = (p) => (isAfter(p) ? changeMoveOut(p.home, () => ({})) : changeHome(p.home, {}));

export async function addPhoto(homeId, roomId, checkId, photo) {
  const p = { stage: "in", before: null, ...photo, home: homeId, room: roomId, check: checkId, received: null };
  await db.put("photos", p); // if the phone is full, this fails before we say "saved"
  set({ photos: [...state.photos, p] });
  await photosChanged(p);
}

export async function deletePhoto(id) {
  const p = state.photos.find((x) => x.id === id);
  if (!p) return;
  await db.remove("photos", id);
  if (p.received) await db.put("gone", { id, path: `/v1/homes/${p.home}/photos/${id}`, account: state.homes.find((h) => h.id === p.home)?.account });
  set({ photos: state.photos.filter((x) => x.id !== id) });
  await photosChanged(p);
}

// ---- papers: the finished report, the agreement, receipts ----
export async function addPaper(homeId, { kind, name, type, blob, sha }) {
  const paper = { id: crypto.randomUUID(), home: homeId, kind, name: name.slice(0, 120), type, blob, sha, bytes: blob.size, made: now(), sealedAt: null, received: null, used: false,
    ...(kind === "report" && { mailTo: state.homes.find((h) => h.id === homeId)?.email || null, mailId: crypto.randomUUID(), mailedAt: null, mailError: null }) };
  await db.put("papers", paper);
  set({ papers: [paper, ...state.papers] });
  // A new report replaces older ones, but never one that was sent or saved: somebody may have it.
  if (isOurs(kind)) {
    const replaced = state.papers.filter((p) => p.home === homeId && p.kind === kind && p.id !== paper.id && !p.used);
    for (const old of replaced) await deletePaper(old.id);
  }
  await sealAll();
  later();
}

export const usedPaper = (id) => mark("papers", id, { used: true });

export async function deletePaper(id) {
  const p = state.papers.find((x) => x.id === id);
  if (!p) return;
  await db.remove("papers", id);
  if (p.received) await db.put("gone", { id, path: `/v1/homes/${p.home}/papers/${id}`, account: state.homes.find((h) => h.id === p.home)?.account });
  set({ papers: state.papers.filter((x) => x.id !== id) });
  later();
}

// Only our own reports are dated. Other papers stay private: not even a fingerprint is sent without an account.
async function sealAll() {
  for (const { id, sha } of state.papers.filter((p) => isOurs(p.kind) && !p.sealedAt)) {
    const sealedAt = await remote.seal(sha).catch(() => null);
    if (!sealedAt) return; // no internet: tried again when it is back
    await mark("papers", id, { sealedAt });
  }
}

// ---- emailing the finished PDF ----
function keepPass(email, pass) {
  const passes = { ...state.passes, [email]: pass };
  if (!pass) delete passes[email];
  set({ passes });
  savePasses(passes);
}
export async function askCode(email) {
  await remote.mailCode(cleanEmail(email));
  set({ codeFor: cleanEmail(email) }); // the box may move on the page, so it is remembered here
}
export async function confirmEmail(email, code) {
  keepPass(cleanEmail(email), await remote.confirmCode(cleanEmail(email), code));
  sync();
}
// Returns true when this address was confirmed before.
export async function setEmail(homeId, email) {
  await changeHome(homeId, { email: cleanEmail(email) }, { inPdf: false });
  const pdf = state.papers.find((p) => p.home === homeId && p.kind === "report");
  if (pdf && !pdf.mailedAt) await mailAgain(pdf.id);
  return Boolean(state.passes[cleanEmail(email)]);
}
export async function mailAgain(paperId) {
  const pdf = state.papers.find((p) => p.id === paperId);
  await mark("papers", paperId, { mailTo: state.homes.find((h) => h.id === pdf?.home)?.email || null, mailId: crypto.randomUUID(), mailedAt: null, mailError: null });
  sync();
}

// Sends the newest PDF of each home, once it has its date and the address is confirmed.
async function mailAll() {
  for (const home of state.homes) {
    const pdf = state.papers.find((p) => p.home === home.id && p.kind === "report");
    const pass = state.passes[pdf?.mailTo];
    if (!pass || !pdf.sealedAt || pdf.mailedAt || pdf.mailError) continue;
    set({ mailing: pdf.id });
    try {
      await remote.mailReport({ id: pdf.mailId, email: pdf.mailTo, pass, report: reportFacts(home, beforePhotos(state.photos).filter((p) => p.home === home.id)), paper: pdf });
      await mark("papers", pdf.id, { mailedAt: now(), used: true });
    } catch (err) {
      if (err.code === "confirm_email") keepPass(pdf.mailTo, null);
      else if (!err.offline) await mark("papers", pdf.id, { mailError: err.message });
    }
    set({ mailing: null });
  }
}

// ---- the landlord ----
const waitsForLandlord = (h) => (h.approvals ?? []).some((a) => !a.answer && !a.closed) || h.settlement?.turn === "landlord";
export async function askLandlord(homeId, paperId) {
  await remote.makeLink(homeId, paperId);
  await usedPaper(paperId); // it must not be replaced: somebody may have it
  await fetchAll();
}
export async function stopLink(homeId, id) {
  await remote.closeLink(homeId, id);
  await fetchAll();
}

export async function askSettlement(homeId, paperId, deposit) {
  await remote.makeSettlement(homeId, paperId, deposit);
  await usedPaper(paperId);
  await fetchAll();
}
export async function replyToCuts(homeId, { id, round }, replies) {
  try {
    await remote.replyToCuts(homeId, id, round, replies);
  } finally {
    await fetchAll(); // also after "something changed meanwhile"
  }
}

// ---- the safe copy ----
let timer;
function later() {
  if (state.sync === "saved") set({ sync: "saving" }); // "Saved" must not stay up while something is waiting
  clearTimeout(timer);
  timer = setTimeout(sync, 1500);
}

export const mine = (home, me) => !home.account || home.account === me?.email;

let running = false;
let again = false;
export async function sync() {
  if (running) {
    again = true;
    return;
  }
  running = true;
  try {
    await sealAll();
    await mailAll();
    if (state.me) {
      set({ sync: "saving", trouble: null });
      await sendAll();
      await fetchAll();
      set({ sync: "saved", left: 0 });
    }
  } catch (err) {
    if (err.code === "signed_out") set({ me: null, sync: "idle" });
    else set({ sync: err.offline ? "waiting" : "trouble", trouble: err.offline ? null : err.message });
  }
  running = false;
  if (again) {
    again = false;
    later();
  }
}

async function sendAll() {
  const account = state.me.email;
  for (const g of (await db.all("gone")).filter((x) => x.account === account)) {
    await remote.send("DELETE", g.path);
    await db.remove("gone", g.id);
  }
  for (const { id } of state.homes.filter((h) => mine(h, state.me))) {
    const home = state.homes.find((h) => h.id === id);
    if (!home) continue;
    if (home.savedAt !== home.changedAt || home.account !== account) {
      const { id: _id, savedAt: _s, account: _a, approvals: _p, settlement: _m, ...data } = home;
      await remote.send("PUT", `/v1/homes/${id}`, data);
      await mark("homes", id, { savedAt: home.changedAt, account });
    }
    for (;;) {
      const waits = (p) => !p.received && state.homes.some((h) => h.id === p.home && mine(h, state.me));
      const [photos, papers] = [state.photos.filter(waits), state.papers.filter(waits)];
      set({ left: photos.length + papers.length });
      const photo = photos.find((x) => x.home === id);
      const paper = !photo && papers.find((x) => x.home === id);
      if (photo) await mark("photos", photo.id, { received: (await remote.sendPhoto(photo)).received ?? now() });
      else if (paper) await mark("papers", paper.id, { received: (await remote.sendPaper(paper)) ?? now() });
      else break;
    }
  }
}

// Changes a note about saving without counting as a change by the person.
async function mark(store, id, change) {
  const old = state[store].find((x) => x.id === id);
  if (!old) return; // deleted while it was being sent
  const next = { ...old, ...change };
  set({ [store]: state[store].map((x) => (x.id === id ? next : x)) });
  await db.put(store, next);
}

// Brings homes made on another device, and newer changes made there.
async function fetchAll() {
  const account = state.me.email;
  const { homes } = await remote.send("GET", "/v1/homes");
  for (const { photos, papers, approvals = [], settlement = null, ...data } of homes) {
    const local = state.homes.find((h) => h.id === data.id);
    // The landlord's answers only ever come from the server.
    const theirs = { approvals, settlement };
    if (local && JSON.stringify({ approvals: local.approvals ?? [], settlement: local.settlement ?? null }) !== JSON.stringify(theirs)) await mark("homes", local.id, theirs);
    // Photos can arrive after the home itself, so look for missing ones every time.
    for (const p of photos) {
      if (state.photos.some((x) => x.id === p.id)) continue;
      const blob = await remote.getPhoto(data.id, p.id);
      const photo = { ...p, home: data.id, blob };
      await db.put("photos", photo);
      set({ photos: [...state.photos, photo] });
    }
    for (const p of papers) {
      if (state.papers.some((x) => x.id === p.id)) continue;
      const paper = { ...p, home: data.id, blob: await remote.getPaper(data.id, p), used: true };
      await db.put("papers", paper);
      set({ papers: [paper, ...state.papers].sort(newest) });
    }
    // Papers have no "changed" time of their own: gone there and received before means deleted there.
    for (const p of state.papers.filter((x) => x.home === data.id && x.received && !papers.some((y) => y.id === x.id))) {
      await db.remove("papers", p.id);
      set({ papers: state.papers.filter((x) => x.id !== p.id) });
    }
    if (local && local.changedAt >= data.changedAt) continue; // ours is the same or newer
    // Deleted on the other device, after both had it.
    for (const p of state.photos.filter((x) => x.home === data.id && x.received && !photos.some((y) => y.id === x.id))) {
      await db.remove("photos", p.id);
      set({ photos: state.photos.filter((x) => x.id !== p.id) });
    }
    const home = { ...data, ...theirs, savedAt: data.changedAt, account };
    await db.put("homes", home);
    set({ homes: [home, ...state.homes.filter((h) => h.id !== data.id)].sort(byDate) });
  }
}

export async function signOut() {
  await remote.send("POST", "/auth/logout").catch(() => {});
  set({ me: null, sync: "idle", trouble: null });
}

// Deletes the account and its safe copy. What is on this phone stays.
export async function deleteAccount() {
  await remote.send("DELETE", "/auth/me");
  const account = state.me.email;
  for (const h of state.homes.filter((x) => x.account === account)) await mark("homes", h.id, { account: null, savedAt: null });
  for (const p of state.photos.filter((x) => x.received)) await mark("photos", p.id, { received: null });
  for (const p of state.papers.filter((x) => x.received)) await mark("papers", p.id, { received: null });
  set({ me: null, sync: "idle" });
}
