// Everything the move-in report knows, in one place. Components read it with useHomes();
// every change is written to the phone first, and to the safe copy when signed in.
import { useSyncExternalStore } from "react";
import { roomsFor } from "./checklist";
import * as db from "./db";
import * as remote from "./remote";

let state = { loaded: false, broken: false, homes: [], photos: [], pdfs: [], me: null, canSignIn: false, sync: "idle", left: 0, trouble: null };
const listeners = new Set();
function set(change) {
  state = { ...state, ...change };
  listeners.forEach((l) => l());
}
const subscribe = (l) => (listeners.add(l), () => listeners.delete(l));
const server = state;
export const useHomes = () => useSyncExternalStore(subscribe, () => state, () => server);

const now = () => new Date().toISOString();
const byDate = (a, b) => b.createdAt.localeCompare(a.createdAt);

export async function start() {
  if (state.loaded) return;
  try {
    const [homes, photos, pdfs] = await Promise.all([db.all("homes"), db.all("photos"), db.all("pdfs")]);
    set({ loaded: true, homes: homes.sort(byDate), photos: photos.sort((a, b) => a.taken.localeCompare(b.taken)), pdfs });
  } catch {
    // Some private windows have no database. Say so before anyone takes 40 photos.
    set({ loaded: true, broken: true });
    return;
  }
  addEventListener("online", sync);
  await checkSignIn();
}

export async function checkSignIn() {
  const { ready, user } = await remote.me();
  set({ canSignIn: ready, me: user });
  sync();
}

// ---- homes ----
export async function addHome(details) {
  const t = now();
  const home = { id: crypto.randomUUID(), ...details, rooms: roomsFor(details.homeType), createdAt: t, changedAt: t, savedAt: null, account: state.me?.email ?? null };
  await db.put("homes", home);
  set({ homes: [home, ...state.homes] });
  navigator.storage?.persist?.(); // asks the browser not to clear our photos when space is low
  later();
  return home.id;
}

export async function changeHome(id, change) {
  const old = state.homes.find((h) => h.id === id);
  if (!old) return;
  const home = { ...old, ...(typeof change === "function" ? change(old) : change), changedAt: now() };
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
  await db.removeHome(id, state.photos.filter((p) => p.home === id).map((p) => p.id));
  if (home?.savedAt) await db.put("gone", { id, path: `/v1/homes/${id}`, account: home.account });
  set({ homes: state.homes.filter((h) => h.id !== id), photos: state.photos.filter((p) => p.home !== id), pdfs: state.pdfs.filter((p) => p.id !== id) });
  later();
}

export async function deleteRoom(homeId, roomId) {
  for (const p of state.photos.filter((x) => x.home === homeId && x.room === roomId)) await deletePhoto(p.id);
  await changeHome(homeId, (h) => ({ rooms: h.rooms.filter((r) => r.id !== roomId) }));
}

// ---- photos ----
export async function addPhoto(homeId, roomId, checkId, photo) {
  const p = { ...photo, home: homeId, room: roomId, check: checkId, received: null };
  await db.put("photos", p); // if the phone is full, this fails before we say "saved"
  set({ photos: [...state.photos, p] });
  await changeHome(homeId, {}); // the home is newer now, so other devices will look again
}

export async function deletePhoto(id) {
  const p = state.photos.find((x) => x.id === id);
  if (!p) return;
  await db.remove("photos", id);
  if (p.received) await db.put("gone", { id, path: `/v1/homes/${p.home}/photos/${id}`, account: state.homes.find((h) => h.id === p.home)?.account });
  set({ photos: state.photos.filter((x) => x.id !== id) });
  await changeHome(p.home, {});
}

// ---- the PDF and its seal ----
export async function savePdf(homeId, blob, sha) {
  const pdf = { id: homeId, blob, sha, made: now(), sealedAt: null };
  await db.put("pdfs", pdf);
  set({ pdfs: [...state.pdfs.filter((p) => p.id !== homeId), pdf] });
  await sealAll();
}

async function sealAll() {
  for (const pdf of state.pdfs.filter((p) => !p.sealedAt)) {
    const sealedAt = await remote.seal(pdf.sha).catch(() => null);
    if (!sealedAt) return; // no internet: tried again when it is back
    const done = { ...pdf, sealedAt };
    // A newer PDF may have been made while we were asking.
    if (state.pdfs.find((p) => p.id === pdf.id)?.sha !== pdf.sha) continue;
    await db.put("pdfs", done);
    set({ pdfs: state.pdfs.map((p) => (p.id === pdf.id ? done : p)) });
  }
}

// ---- the safe copy ----
let timer;
function later() {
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
      const { id: _id, savedAt: _s, account: _a, ...data } = home;
      await remote.send("PUT", `/v1/homes/${id}`, data);
      await mark("homes", id, { savedAt: home.changedAt, account });
    }
    for (;;) {
      const waiting = state.photos.filter((p) => !p.received && state.homes.some((h) => h.id === p.home && mine(h, state.me)));
      set({ left: waiting.length });
      const p = waiting.find((x) => x.home === id);
      if (!p) break;
      const { received } = await remote.sendPhoto(p);
      await mark("photos", p.id, { received: received ?? now() });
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
  for (const { photos, ...data } of homes) {
    const local = state.homes.find((h) => h.id === data.id);
    // Photos can arrive after the home itself, so look for missing ones every time.
    for (const p of photos) {
      if (state.photos.some((x) => x.id === p.id)) continue;
      const blob = await remote.getPhoto(data.id, p.id);
      const photo = { ...p, home: data.id, blob };
      await db.put("photos", photo);
      set({ photos: [...state.photos, photo] });
    }
    if (local && local.changedAt >= data.changedAt) continue; // ours is the same or newer
    // Deleted on the other device, after both had it.
    for (const p of state.photos.filter((x) => x.home === data.id && x.received && !photos.some((y) => y.id === x.id))) {
      await db.remove("photos", p.id);
      set({ photos: state.photos.filter((x) => x.id !== p.id) });
    }
    const home = { ...data, savedAt: data.changedAt, account };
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
  set({ me: null, sync: "idle" });
}
