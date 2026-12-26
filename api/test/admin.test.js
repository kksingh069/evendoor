// The admin area: who gets in, what it shows, and what it must never show.
import { test, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

delete process.env.DATABASE_URL;
const { setClientForTests } = await import("../src/db.js");
const { config } = await import("../src/config.js");
const { useMemoryStore } = await import("../src/lib/store.js");
const { createApp } = await import("../src/app.js");
const { useMailForTests } = await import("../src/lib/mail.js");
const users = await import("../src/models/users.js");

const files = useMemoryStore();
const HOME = "11111111-1111-4111-8111-111111111111";
const SHA = "a".repeat(64);
let pg, server, base, boss, asha, ashaId;
before(async () => {
  pg = new PGlite();
  for (const f of (await readdir("db/migrations")).sort()) await pg.exec(await readFile(`db/migrations/${f}`, "utf8"));
  setClientForTests((s, ...v) => pg.sql(s, ...v).then((r) => r.rows));
  config.adminEmails = ["boss@example.com"];
  Object.assign(config.google, { clientId: "id", clientSecret: "secret" });
  server = createApp().listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());
beforeEach(async () => {
  await pg.exec("TRUNCATE users, homes, photos, papers, sessions, storage_use, reports, admin_log, admin_notes CASCADE");
  files.clear();
  boss = await users.startSession((await users.signIn({ googleId: "1", email: "Boss@example.com", name: "Boss" })).id, 1);
  ashaId = String((await users.signIn({ googleId: "2", email: "asha@example.com", name: "Asha Rao" })).id);
  asha = await users.startSession(ashaId, 1);
});

async function call(path, { cookie = boss, method = "GET", body, origin = config.webUrl } = {}) {
  const res = await fetch(base + path, { method, headers: { cookie: `ed_session=${cookie}`, origin, ...(body && { "content-type": "application/json" }) }, body: body && JSON.stringify(body) });
  return { status: res.status, body: res.status === 204 ? null : await res.json() };
}
const admin = (path, options) => call(`/v1/admin${path}`, options);
async function fillHome() {
  const data = { name: "Flat 302", homeType: "1bhk", moveIn: "2026-12-26", tenant: "TENANT-NAME", owner: "OWNER-NAME", createdAt: "2026-12-26T00:00:00Z", rooms: [{ id: "hall", checks: { damp: { state: "problem", note: "PRIVATE-NOTE" }, floor: { state: "ok" }, wall: { state: null } } }] };
  await pg.query("INSERT INTO homes (id, user_id, data, changed_at) VALUES ($1, $2, $3, now())", [HOME, ashaId, JSON.stringify(data)]);
  await pg.query("INSERT INTO photos (id, home_id, room_id, check_id, source, sha256, bytes, taken_at) VALUES ('22222222-2222-4222-8222-222222222222', $1, 'hall', 'damp', 'camera', $2, 1000, now())", [HOME, SHA]);
  await pg.query("INSERT INTO papers (id, home_id, kind, name, type, sha256, bytes, parts, parts_here, made_at) VALUES ('33333333-3333-4333-8333-333333333333', $1, 'report', 'SECRET-FILE.pdf', 'application/pdf', $2, 2000, 1, '{0}', now())", [HOME, SHA]);
  files.set(`homes/${HOME}/22222222-2222-4222-8222-222222222222.jpg`, "x");
  files.set(`homes/${HOME}/papers/33333333-3333-4333-8333-333333333333/0`, "x");
}
const answer = () => pg.query("INSERT INTO reports (submission_id, city, home_type, moved_out_year, rent, deposit, returned, outcome, had_photos, would_send) VALUES (gen_random_uuid(), 'bengaluru', '1bhk', 2025, 20000, 100000, 0, 'none', false, 'yes') RETURNING id");

test("only the admin gets in, and others can't tell the area exists", async () => {
  for (const path of ["/overview", "/people", `/people/${ashaId}`, "/answers", "/log"]) {
    assert.equal((await admin(path)).status, 200, path);
    assert.equal((await admin(path, { cookie: asha })).status, 404, path);
    assert.equal((await admin(path, { cookie: "" })).status, 404, path);
  }
  assert.equal((await admin(`/people/${ashaId}`, { cookie: asha, method: "DELETE", body: { email: "asha@example.com" } })).status, 404);
  assert.equal((await call("/auth/me")).body.user.admin, true);
  assert.equal((await call("/auth/me", { cookie: asha })).body.user.admin, undefined);
  config.adminEmails = [];
  assert.equal((await admin("/overview")).status, 404);
  config.adminEmails = ["boss@example.com"];
});

test("another website can't use the admin's login", async () => {
  assert.equal((await admin(`/people/${ashaId}`, { method: "DELETE", body: { email: "asha@example.com" }, origin: "https://evil.example" })).status, 403);
});

test("the numbers and the stages add up", async () => {
  await fillHome();
  await answer();
  const { body } = await admin("/overview");
  assert.deepEqual([body.people, body.homes, body.photos, body.papers, body.bytes, body.answers], [2, 1, 1, 1, 3000, 1]);
  assert.deepEqual(body.stages, { joined: 1, home: 0, photos: 0, report: 1 });
});

test("a person's page shows progress, never notes on checks, names or files", async () => {
  await fillHome();
  const { body } = await admin(`/people/${ashaId}`);
  assert.deepEqual([body.stage, body.homes[0].fine, body.homes[0].problems, body.homes[0].photos, body.homes[0].papers.report], ["report", 1, 1, 1, 1]);
  assert.doesNotMatch(JSON.stringify(body), /PRIVATE-NOTE|SECRET-FILE|TENANT-NAME|OWNER-NAME/);
  // Being admin opens nobody's photo or paper either.
  assert.equal((await call(`/v1/homes/${HOME}/photos/22222222-2222-4222-8222-222222222222`)).status, 404);
  assert.equal((await call(`/v1/homes/${HOME}/papers/33333333-3333-4333-8333-333333333333/0`)).status, 404);
});

test("settling shows as a step, never as an amount, a cut or a name", async () => {
  await fillHome();
  const link = (id, kind, answer) => pg.query("INSERT INTO approvals (id, home_id, sha256, kind, snapshot, expires_at, answer, name) VALUES ($1, $2, $5, $3, '{}', now() + interval '1 day', $4, 'SECRET-LANDLORD')", [id, HOME, kind, answer, SHA]);
  await link("44444444-4444-4444-8444-444444444444", "report", "agree");
  await link("55555555-5555-4555-8555-555555555555", "settle", null);
  await pg.query("INSERT INTO settlements (approval_id, deposit, turn, cuts) VALUES ('55555555-5555-4555-8555-555555555555', 54321, 'tenant', '[{\"why\": \"SECRET-CUT\"}]')");
  const { body: all } = await admin("/overview");
  assert.deepEqual([all.agreed, all.settling, all.settled, all.letters], [1, 1, 0, 0]);
  const { body: one } = await admin(`/people/${ashaId}`);
  assert.deepEqual([one.homes[0].agreed, one.homes[0].settlement], [true, "tenant"]);
  assert.doesNotMatch(JSON.stringify([all, one]), /SECRET|54321/);
  await pg.query("UPDATE approvals SET closed_at = now() WHERE kind = 'settle'"); // the tenant turned the link off
  assert.equal((await admin("/overview")).body.settling, 0);
  assert.equal((await admin(`/people/${ashaId}`)).body.homes[0].settlement, null);
});

test("search and stage filters", async () => {
  await fillHome();
  const names = async (q) => (await admin(`/people?${q}`)).body.rows.map((p) => p.name);
  assert.deepEqual(await names("q=ASHA"), ["Asha Rao"]);
  assert.deepEqual(await names("q=%25"), []); // % is a plain sign, not "anything"
  assert.deepEqual(await names("stage=joined"), ["Boss"]);
  assert.equal((await admin("/people?stage=wrong")).status, 400);
});

test("notes and follow-ups, with a record of each", async () => {
  const { body: note } = await admin(`/people/${ashaId}/notes`, { method: "POST", body: { body: " Call on Monday " } });
  assert.equal(note.body, "Call on Monday");
  assert.equal((await admin(`/people/${ashaId}/notes`, { method: "POST", body: { body: "  " } })).status, 400);
  await admin(`/people/${ashaId}/follow-up`, { method: "PUT", body: { on: "2020-01-01" } });
  assert.deepEqual((await admin("/overview")).body.due.map((p) => p.name), ["Asha Rao"]);
  await admin(`/people/${ashaId}/follow-up`, { method: "PUT", body: { on: "2090-01-01" } });
  assert.equal((await admin("/overview")).body.due.length, 0);
  await admin(`/people/${ashaId}/notes/${note.id}`, { method: "DELETE" });
  const { body } = await admin(`/people/${ashaId}`);
  assert.deepEqual([body.notes.length, body.follow_up_on], [0, "2090-01-01"]);
  assert.equal((await admin("/log")).body.rows.length, 4);
  assert.equal((await admin("/people/999999/notes", { method: "POST", body: { body: "x" } })).status, 404);
});

test("signing someone out ends their sessions only", async () => {
  await admin(`/people/${ashaId}/sign-out`, { method: "POST" });
  assert.equal((await call("/auth/me", { cookie: asha })).body.user, null);
  assert.equal((await call("/auth/me")).body.user.name, "Boss");
});

test("deleting needs the right email, removes the files, and never the admin", async () => {
  await fillHome();
  assert.equal((await admin(`/people/${ashaId}`, { method: "DELETE", body: { email: "someone@example.com" } })).status, 400);
  assert.equal(files.size, 2);
  assert.equal((await admin(`/people/${ashaId}`, { method: "DELETE", body: { email: "Asha@example.com" } })).status, 204);
  assert.equal(files.size, 0);
  assert.equal((await admin(`/people/${ashaId}`)).status, 404);
  const { rows } = (await admin("/log")).body;
  assert.equal(rows[0].action, "Deleted an account");
  assert.doesNotMatch(JSON.stringify(rows), /asha/i);
  const me = (await admin("/people")).body.rows[0].id;
  assert.equal((await admin(`/people/${me}`, { method: "DELETE", body: { email: "boss@example.com" } })).status, 409);
});

test("hiding an answer takes it out of the public numbers", async () => {
  const id = (await answer()).rows[0].id;
  assert.equal((await call("/v1/stats")).body.total, 1);
  await admin(`/answers/${id}`, { method: "PUT", body: { hidden: true } });
  assert.equal((await call("/v1/stats")).body.total, 0);
  assert.equal((await admin("/answers")).body.rows[0].hidden, true);
  await admin(`/answers/${id}`, { method: "PUT", body: { hidden: false } });
  assert.equal((await call("/v1/stats")).body.total, 1);
});

test("a data link gives one person their own files back, and nothing else", async () => {
  await fillHome();
  const made = await admin(`/people/${ashaId}/data-link`, { method: "POST" });
  const token = made.body.url.split("#")[1];
  const open = (path = "", t = token) => fetch(`${base}/v1/my-data${path}`, { headers: { authorization: `Bearer ${t}` } });
  assert.equal((await admin(`/people/${ashaId}`)).body.link.opened_at, null);

  const { homes } = await (await open()).json();
  assert.deepEqual([homes[0].name, homes[0].photos.length, homes[0].papers.length], ["Flat 302", 1, 1]);
  assert.equal(await (await open(`/${HOME}/photos/22222222-2222-4222-8222-222222222222`)).text(), "x");
  assert.equal(await (await open(`/${HOME}/papers/33333333-3333-4333-8333-333333333333/0`)).text(), "x");
  assert.equal((await open("/not-a-home/photos/not-a-photo")).status, 404);
  assert.notEqual((await admin(`/people/${ashaId}`)).body.link.opened_at, null);

  // The code is not stored, not in the activity list, and does not sign anybody in.
  assert.doesNotMatch(JSON.stringify((await pg.query("SELECT * FROM data_links")).rows) + JSON.stringify((await admin("/log")).body), new RegExp(token));
  assert.equal((await call("/v1/homes", { cookie: token })).status, 401);

  // Somebody else's link does not open this home.
  const me = (await admin("/people?q=boss")).body.rows[0].id;
  const other = (await admin(`/people/${me}/data-link`, { method: "POST" })).body.url.split("#")[1];
  assert.equal((await open(`/${HOME}/photos/22222222-2222-4222-8222-222222222222`, other)).status, 404);

  const second = (await admin(`/people/${ashaId}/data-link`, { method: "POST" })).body.url.split("#")[1];
  assert.equal((await open()).status, 404, "a new link replaces the old one");
  await pg.query("UPDATE data_links SET expires_at = now() - interval '1 minute'");
  assert.equal((await open("", second)).status, 404, "it stops after 48 hours");
  await admin(`/people/${ashaId}/data-link`, { method: "DELETE" });
  assert.equal((await open("", "")).status, 404);
  assert.equal((await admin(`/people/${ashaId}/data-link`, { method: "POST", cookie: asha })).status, 404);
});

test("the data link is emailed to the person, and the admin doesn't see it", async () => {
  await fillHome();
  const letters = [];
  useMailForTests((m) => letters.push(m));
  const { body } = await admin(`/people/${ashaId}/data-link`, { method: "POST" });
  assert.deepEqual([body.sent, body.url], [true, undefined]);
  assert.deepEqual([letters[0].to, letters[0].from.name], ["asha@example.com", "Evendoor"]);
  const token = /my-data#([\w-]{43})/.exec(letters[0].text)[1];
  assert.equal((await fetch(`${base}/v1/my-data`, { headers: { authorization: `Bearer ${token}` } })).status, 200);

  // A name can't put its own HTML into the email.
  await pg.query("UPDATE users SET name = '<img/src=x> Rao' WHERE id = $1", [ashaId]);
  await admin(`/people/${ashaId}/data-link`, { method: "POST" });
  assert.doesNotMatch(letters[1].html, /<img\/src/);

  // Gmail says no: the admin still gets a link to send by hand.
  useMailForTests(() => { throw new Error("refused"); });
  const failed = (await admin(`/people/${ashaId}/data-link`, { method: "POST" })).body;
  assert.equal(failed.sent, false);
  assert.match(failed.url, /my-data#/);
  useMailForTests(null);
});
