import { existsSync } from "node:fs";
// Sign-in, the safe copy of homes and photos, and PDF seals. Google is a stand-in.
import { test, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import http from "node:http";
import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

delete process.env.DATABASE_URL;
const { setClientForTests } = await import("../src/db.js");
const { config } = await import("../src/config.js");
const { useMemoryStore } = await import("../src/lib/store.js");
const { useMailForTests } = await import("../src/lib/mail.js");
const { createApp } = await import("../src/app.js");

const WEB = config.webUrl;
const files = useMemoryStore();
let pg, server, base, google, person;
let seen = {};
before(async () => {
  pg = new PGlite();
  for (const f of (await readdir("db/migrations")).sort()) await pg.exec(await readFile(`db/migrations/${f}`, "utf8"));
  setClientForTests((s, ...v) => pg.sql(s, ...v).then((r) => r.rows));
  google = http.createServer((req, res) => {
    let body = "";
    req.on("data", (d) => (body += d)).on("end", () => {
      res.setHeader("content-type", "application/json");
      if (req.url === "/token") {
        seen = Object.fromEntries(new URLSearchParams(body));
        const right = createHash("sha256").update(seen.code_verifier).digest("base64url") === google.challenge && seen.code === "good";
        res.statusCode = right ? 200 : 400;
        res.end(JSON.stringify(right ? { access_token: "t" } : { error: "invalid_grant" }));
      } else res.end(JSON.stringify(person));
    });
  });
  for (const s of [google, (server = createApp().listen(0))]) {
    if (!s.listening) s === google && s.listen(0);
    await new Promise((r) => (s.listening ? r() : s.once("listening", r)));
  }
  base = `http://127.0.0.1:${server.address().port}`;
  const g = `http://127.0.0.1:${google.address().port}`;
  Object.assign(config.google, { clientId: "id", clientSecret: "secret", endpoints: { authorize: `${g}/authorize`, token: `${g}/token`, userinfo: `${g}/me` } });
});
after(() => { server.close(); google.close(); });
beforeEach(async () => {
  await pg.exec("TRUNCATE users, homes, photos, sessions, storage_use, seals, daily_limits CASCADE");
  files.clear();
});

const jar = (res) => Object.fromEntries(res.headers.getSetCookie().map((c) => c.split(";")[0].split(/=(.*)/s).slice(0, 2)));
const asCookie = (o) => Object.entries(o).map(([k, v]) => `${k}=${v}`).join("; ");
async function signIn(who = "asha", { code = "good", state } = {}) {
  person = { sub: who, email: `${who}@example.com`, name: who };
  const go = await fetch(`${base}/auth/google`, { redirect: "manual" });
  const url = new URL(go.headers.get("location"));
  google.challenge = url.searchParams.get("code_challenge");
  const back = await fetch(`${base}/auth/google/callback?code=${code}&state=${state ?? url.searchParams.get("state")}`, { redirect: "manual", headers: { cookie: asCookie(jar(go)) } });
  return { to: back.headers.get("location"), cookie: jar(back).ed_session, raw: back.headers.getSetCookie().join("\n") };
}
const call = (path, { cookie, method = "GET", body, type, origin = WEB } = {}) =>
  fetch(base + path, { method, headers: { ...(cookie && { cookie: `ed_session=${cookie}` }), ...(origin && { origin }), ...(body && { "content-type": type ?? "application/json" }) }, body: type ? body : body && JSON.stringify(body) });
const now = () => new Date().toISOString();
const home = (over = {}) => ({
  name: "Flat 302, HSR", homeType: "1bhk", kind: "movein", moveIn: "2026-12-26", tenant: null, owner: null,
  rooms: [{ id: "hall", type: "hall", name: "Hall", checks: { damp: { state: "problem", kinds: ["Damp"], note: "सीलन near window" } } }],
  createdAt: now(), changedAt: now(), ...over,
});
const jpeg = (fill = 1, size = 500) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(size, fill)]);
const sha = (b) => createHash("sha256").update(b).digest("hex");
const sendPhoto = (cookie, h, p, data, over = {}) =>
  call(`/v1/homes/${h}/photos/${p}?${new URLSearchParams({ room: "hall", check: "damp", source: "camera", sha: sha(data), taken: now(), ...over })}`, { cookie, method: "PUT", body: data, type: "image/jpeg" });

test("signing in with Google starts a session with a safe cookie", async () => {
  const { to, cookie, raw } = await signIn();
  assert.equal(to, `${WEB}/app?signin=done`);
  assert.match(raw, /ed_session=.*HttpOnly.*SameSite=Lax/i);
  assert.equal(seen.client_secret, "secret");
  const me = await (await call("/auth/me", { cookie })).json();
  assert.deepEqual(me, { ready: true, user: { name: "asha", email: "asha@example.com" } });
  const { rows } = await pg.query("SELECT token_hash FROM sessions");
  assert.notEqual(rows[0].token_hash, cookie);
});

test("a wrong state, a wrong code and a cancelled sign-in start nothing", async () => {
  assert.match((await signIn("asha", { state: "forged" })).to, /signin=expired/);
  assert.match((await signIn("asha", { code: "stolen" })).to, /signin=failed/);
  assert.match((await fetch(`${base}/auth/google/callback?error=access_denied`, { redirect: "manual" })).headers.get("location"), /signin=cancelled/);
  assert.equal((await pg.query("SELECT 1 FROM sessions")).rows.length, 0);
});

test("a home and its photo come back on another device", async () => {
  const { cookie } = await signIn();
  const [h, p, data] = [randomUUID(), randomUUID(), jpeg()];
  assert.equal((await call(`/v1/homes/${h}`, { cookie, method: "PUT", body: home() })).status, 200);
  assert.equal((await sendPhoto(cookie, h, p, data)).status, 201);
  const other = (await signIn()).cookie;
  const { homes } = await (await call("/v1/homes", { cookie: other })).json();
  assert.equal(homes[0].rooms[0].checks.damp.note, "सीलन near window");
  assert.equal(homes[0].photos[0].sha, sha(data));
  const got = await call(`/v1/homes/${h}/photos/${p}`, { cookie: other });
  assert.deepEqual(Buffer.from(await got.arrayBuffer()), data);
  assert.equal(got.headers.get("cache-control"), "private, no-store");
});

test("nobody can see or change another person's home", async () => {
  const a = (await signIn("asha")).cookie;
  const b = (await signIn("bala")).cookie;
  const [h, p, data] = [randomUUID(), randomUUID(), jpeg()];
  await call(`/v1/homes/${h}`, { cookie: a, method: "PUT", body: home() });
  await sendPhoto(a, h, p, data);
  assert.deepEqual((await (await call("/v1/homes", { cookie: b })).json()).homes, []);
  assert.equal((await call(`/v1/homes/${h}`, { cookie: b, method: "PUT", body: home({ name: "Mine now" }) })).status, 404);
  assert.equal((await call(`/v1/homes/${h}/photos/${p}`, { cookie: b })).status, 404);
  assert.equal((await sendPhoto(b, h, randomUUID(), data)).status, 404);
  await call(`/v1/homes/${h}`, { cookie: b, method: "DELETE" });
  await call(`/v1/homes/${h}/photos/${p}`, { cookie: b, method: "DELETE" });
  assert.equal((await (await call("/v1/homes", { cookie: a })).json()).homes[0].photos.length, 1);
  assert.equal(files.size, 1);
});

test("without signing in, or from another website, nothing works", async () => {
  assert.equal((await call("/v1/homes")).status, 401);
  const { cookie } = await signIn();
  const id = randomUUID();
  assert.equal((await call(`/v1/homes/${id}`, { cookie, method: "PUT", body: home(), origin: "https://evil.example" })).status, 403);
  assert.equal((await call("/auth/me", { cookie, method: "DELETE", origin: null })).status, 403);
  await call("/auth/logout", { cookie, method: "POST" });
  assert.equal((await call("/v1/homes", { cookie })).status, 401);
});

test("an old copy from a second phone never replaces a newer one", async () => {
  const { cookie } = await signIn();
  const id = randomUUID();
  await call(`/v1/homes/${id}`, { cookie, method: "PUT", body: home({ name: "New", changedAt: "2026-12-26T10:00:00.000Z" }) });
  const old = await (await call(`/v1/homes/${id}`, { cookie, method: "PUT", body: home({ name: "Old", changedAt: "2026-12-26T09:00:00.000Z" }) })).json();
  assert.equal(old.saved, false);
  assert.equal((await (await call("/v1/homes", { cookie })).json()).homes[0].name, "New");
});

test("a photo sent twice is stored once; a damaged or fake one is refused", async () => {
  const { cookie } = await signIn();
  const [h, p, data] = [randomUUID(), randomUUID(), jpeg()];
  await call(`/v1/homes/${h}`, { cookie, method: "PUT", body: home() });
  await sendPhoto(cookie, h, p, data);
  assert.equal((await (await sendPhoto(cookie, h, p, data)).json()).repeated, true);
  assert.equal((await pg.query("SELECT uploads FROM storage_use")).rows[0].uploads, 1);
  assert.equal((await (await sendPhoto(cookie, h, randomUUID(), data, { sha: sha(jpeg(2)) })).json()).error.code, "changed");
  assert.equal((await (await sendPhoto(cookie, h, randomUUID(), Buffer.from("<script>"))).json()).error.code, "not_a_photo");
  assert.equal((await sendPhoto(cookie, h, randomUUID(), jpeg(1, 2_000_000))).status, 413);
});

test("we stop before the free storage does", async () => {
  const { cookie } = await signIn();
  const h = randomUUID();
  await call(`/v1/homes/${h}`, { cookie, method: "PUT", body: home() });
  const month = now().slice(0, 7);
  await pg.query("INSERT INTO storage_use VALUES ($1, $2)", [month, config.storage.uploadsPerMonth]);
  const r = await sendPhoto(cookie, h, randomUUID(), jpeg());
  assert.equal(r.status, 507);
  assert.match((await r.json()).error.message, /safe on this phone/);
  assert.equal(files.size, 0);
});

test("deleting a home or the account removes the photos too", async () => {
  const { cookie } = await signIn();
  const ids = [randomUUID(), randomUUID()];
  for (const h of ids) {
    await call(`/v1/homes/${h}`, { cookie, method: "PUT", body: home() });
    await sendPhoto(cookie, h, randomUUID(), jpeg());
  }
  assert.equal((await call(`/v1/homes/${ids[0]}`, { cookie, method: "DELETE" })).status, 204);
  assert.equal(files.size, 1);
  assert.equal((await call("/auth/me", { cookie, method: "DELETE" })).status, 204);
  assert.equal(files.size, 0);
  assert.equal((await pg.query("SELECT 1 FROM homes")).rows.length, 0);
});

const pdf = (size) => Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(size, 7)]);
const PART = config.storage.partBytes;
async function sendPaper(cookie, h, id, data, over = {}) {
  const parts = Math.ceil(data.length / PART);
  let last;
  for (let part = 0; part < parts; part++) {
    const about = new URLSearchParams({ kind: "agreement", name: "Agreement.pdf", type: "application/pdf", sha: sha(data), made: now(), bytes: data.length, parts, part, ...over });
    last = await call(`/v1/homes/${h}/papers/${id}?${about}`, { cookie, method: "PUT", body: data.subarray(part * PART, (part + 1) * PART), type: "application/octet-stream" });
  }
  return last;
}

test("a big paper is sent in parts and comes back the same", async () => {
  const { cookie } = await signIn();
  const [h, id, data] = [randomUUID(), randomUUID(), pdf(PART * 2 + 100)];
  await call(`/v1/homes/${h}`, { cookie, method: "PUT", body: home() });
  assert.equal((await (await sendPaper(cookie, h, id, data)).json()).complete, true);
  const [paper] = (await (await call("/v1/homes", { cookie })).json()).homes[0].papers;
  assert.equal(paper.name, "Agreement.pdf");
  const got = [];
  for (let i = 0; i < paper.parts; i++) got.push(Buffer.from(await (await call(`/v1/homes/${h}/papers/${id}/${i}`, { cookie })).arrayBuffer()));
  assert.equal(sha(Buffer.concat(got)), paper.sha);
  await call(`/v1/homes/${h}/papers/${id}`, { cookie, method: "DELETE" });
  assert.equal(files.size, 0);
});

test("a half-sent paper is not listed, and nobody else can open a paper", async () => {
  const a = (await signIn("asha")).cookie;
  const b = (await signIn("bala")).cookie;
  const [h, id, data] = [randomUUID(), randomUUID(), pdf(PART + 10)];
  await call(`/v1/homes/${h}`, { cookie: a, method: "PUT", body: home() });
  await sendPaper(a, h, id, data.subarray(0, PART), { parts: 2, bytes: data.length });
  assert.deepEqual((await (await call("/v1/homes", { cookie: a })).json()).homes[0].papers, []);
  assert.equal((await call(`/v1/homes/${h}/papers/${id}/0`, { cookie: b })).status, 404);
  assert.equal((await sendPaper(b, h, randomUUID(), pdf(10))).status, 404);
});

test("only PDFs and photos are kept as papers, and a home has a limit", async () => {
  const { cookie } = await signIn();
  const h = randomUUID();
  await call(`/v1/homes/${h}`, { cookie, method: "PUT", body: home() });
  assert.equal((await (await sendPaper(cookie, h, randomUUID(), Buffer.from("<script>alert(1)</script>"))).json()).error.code, "not_a_paper");
  for (let i = 0; i < config.storage.papersPerHome; i++) assert.equal((await sendPaper(cookie, h, randomUUID(), pdf(10))).status, 201);
  assert.equal((await (await sendPaper(cookie, h, randomUUID(), pdf(10))).json()).error.code, "too_many_papers");
  await call("/auth/me", { cookie, method: "DELETE" });
  assert.equal(files.size, 0);
});

test("a home with bad details is refused with a clear message", async () => {
  const { cookie } = await signIn();
  const put = async (over) => (await (await call(`/v1/homes/${randomUUID()}`, { cookie, method: "PUT", body: home(over) })).json()).error;
  assert.equal((await put({ name: " " })).message, "Please give this home a name.");
  assert.equal((await put({ moveIn: "tomorrow" })).field, "moveIn");
  assert.equal((await call("/v1/homes/not-an-id", { cookie, method: "PUT", body: home() })).status, 404);
});

test("a seal keeps its first date, and a changed file has none", async () => {
  const print = sha("the pdf");
  const seal = () => call("/v1/seals", { method: "POST", body: { sha256: print } });
  const first = await (await seal()).json();
  await pg.query("UPDATE seals SET sealed_at = sealed_at - interval '3 days'");
  const again = await (await seal()).json();
  assert.ok(new Date(again.sealedAt) < new Date(first.sealedAt));
  assert.equal((await call(`/v1/seals/${print}`)).status, 200);
  assert.equal((await call(`/v1/seals/${sha("the pdf, changed")}`)).status, 404);
  assert.equal((await call("/v1/seals", { method: "POST", body: { sha256: "abc" } })).status, 400);
});

test("one connection can't seal without end, and that doesn't use up its survey answers", async () => {
  let last;
  for (let i = 0; i <= config.sealsPerDay; i++) last = await call("/v1/seals", { method: "POST", body: { sha256: sha(`file ${i}`) } });
  assert.equal(last.status, 429);
  assert.equal((await pg.query("SELECT 1 FROM daily_limits")).rows.length, 1);
});

test("the first sign-in sends a welcome, later ones a notice, and deleting says goodbye", async () => {
  const letters = [];
  useMailForTests((m) => letters.push(m));
  await signIn("ravi");
  const { cookie } = await signIn("ravi");
  await call("/auth/me", { cookie, method: "DELETE" });
  assert.deepEqual(letters.map((m) => m.subject), ["Welcome to Evendoor", "New sign-in to Evendoor", "Your Evendoor account is deleted"]);
  assert.ok(letters.every((m) => m.to === "ravi@example.com" && m.html.includes("/email/logo.png") && m.text.length > 100));
  // Every picture an email points to is really on the website.
  for (const m of letters) for (const [, file] of m.html.matchAll(/\/email\/([\w-]+\.\w+)/g)) assert.ok(existsSync(new URL(`../../web/public/email/${file}`, import.meta.url)), file);

  // Email is down: signing in still works.
  useMailForTests(() => { throw new Error("refused"); });
  assert.match((await signIn("ravi")).to, /signin=done/);
  useMailForTests(null);
});

test("moving out: the new photo remembers which one it repeats, and what changed comes back", async () => {
  const { cookie } = await signIn();
  const [h, before, after] = [randomUUID(), randomUUID(), randomUUID()];
  const moveOut = { day: "2027-11-30", startedAt: now(), changedAt: now(), checks: { "hall/damp": { state: "changed", kinds: ["Black mould"], note: "Bigger" } } };
  const contentAt = now();
  assert.equal((await call(`/v1/homes/${h}`, { cookie, method: "PUT", body: home({ moveOut, contentAt }) })).status, 200);
  await sendPhoto(cookie, h, before, jpeg(1));
  assert.equal((await sendPhoto(cookie, h, after, jpeg(2), { stage: "out", before })).status, 201);
  const [got] = (await (await call("/v1/homes", { cookie })).json()).homes;
  assert.deepEqual(got.moveOut, moveOut);
  assert.equal(got.contentAt, contentAt);
  const find = (id) => got.photos.find((p) => p.id === id);
  assert.deepEqual([find(before).stage, find(before).before], ["in", null]);
  assert.deepEqual([find(after).stage, find(after).before], ["out", before]);
});

test("move-out photos have their own limit, so a full move-in report never blocks them", async () => {
  const { cookie } = await signIn();
  const h = randomUUID();
  await call(`/v1/homes/${h}`, { cookie, method: "PUT", body: home() });
  const was = config.storage.photosPerHome;
  config.storage.photosPerHome = 1;
  try {
    assert.equal((await sendPhoto(cookie, h, randomUUID(), jpeg(1))).status, 201);
    assert.equal((await sendPhoto(cookie, h, randomUUID(), jpeg(2))).status, 409);
    assert.equal((await sendPhoto(cookie, h, randomUUID(), jpeg(3), { stage: "out" })).status, 201);
  } finally {
    config.storage.photosPerHome = was;
  }
});
