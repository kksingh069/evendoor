// The landlord's answer: the private link, what it shows, one answer only.
import { after, before, beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

delete process.env.DATABASE_URL;
const { setClientForTests } = await import("../src/db.js");
const { config } = await import("../src/config.js");
const { useMemoryStore } = await import("../src/lib/store.js");
const { useMailForTests } = await import("../src/lib/mail.js");
const { createApp } = await import("../src/app.js");
const { homeSchema } = await import("../src/lib/homeSchema.js");
const users = await import("../src/models/users.js");

const files = useMemoryStore();
const sha = (d) => createHash("sha256").update(d).digest("hex");
let pg, server, base, letters, asha, home, photo, paper;
const pdf = Buffer.from("%PDF-1.4 the report");
const jpg = Buffer.from([0xff, 0xd8, 1, 2, 3]);

before(async () => {
  pg = new PGlite();
  for (const f of (await readdir("db/migrations")).sort()) await pg.exec(await readFile(`db/migrations/${f}`, "utf8"));
  setClientForTests((s, ...v) => pg.sql(s, ...v).then((r) => r.rows));
  server = createApp().listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

async function call(path, { method = "GET", body, cookie, code, origin = config.webUrl, raw } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { ...(origin && { origin }), ...(cookie && { cookie: `${config.session.cookie}=${cookie}` }), ...(code && { authorization: `Bearer ${code}` }), "content-type": raw ? raw.type : "application/json" },
    body: raw ? raw.data : body && JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* a file or nothing */ }
  return { status: res.status, text, json };
}
async function person(name) {
  const user = await users.signIn({ googleId: name, email: `${name}@example.com`, name });
  return users.startSession(user.id, 30);
}
async function addPaper(data = pdf, sealed = true) {
  const id = randomUUID();
  const q = new URLSearchParams({ kind: "report", name: "Move-in report.pdf", type: "application/pdf", sha: sha(data), made: new Date().toISOString(), bytes: data.length, parts: 1, part: 0 });
  assert.equal((await call(`/v1/homes/${home}/papers/${id}?${q}`, { method: "PUT", cookie: asha, raw: { type: "application/octet-stream", data } })).status, 201);
  if (sealed) await call("/v1/seals", { method: "POST", body: { sha256: sha(data) } });
  return id;
}
const details = (change = {}) => {
  const t = new Date().toISOString();
  return homeSchema.parse({ name: "Flat 302", homeType: "room", kind: "movein", moveIn: "2026-12-26", tenant: "Asha", owner: null, createdAt: t, changedAt: t, rooms: [{ id: "kitchen-1", type: "kitchen", name: "Kitchen", checks: { sink: { state: "problem", kinds: ["Leak"], note: "Drips" } } }], ...change });
};
const link = async (p = paper) => {
  const made = await call(`/v1/homes/${home}/approvals`, { method: "POST", cookie: asha, body: { paper: p } });
  const list = (await call("/v1/homes", { cookie: asha })).json.homes[0].approvals;
  return { status: made.status, json: made.json, id: made.json.id, code: list.find((a) => a.id === made.json.id)?.code };
};
const answer = (code, body, more) => call("/v1/approvals/answer", { method: "POST", code, body, ...more });
const yes = { answer: "agree", name: "Ravi Sharma" };

beforeEach(async () => {
  await pg.exec("TRUNCATE users, homes, photos, papers, approvals, sessions, seals, daily_limits, storage_use CASCADE");
  files.clear();
  letters = [];
  useMailForTests((m) => letters.push(m));
  asha = await person("asha");
  home = randomUUID();
  photo = randomUUID();
  await call(`/v1/homes/${home}`, { method: "PUT", cookie: asha, body: details() });
  await call(`/v1/homes/${home}/photos/${photo}?${new URLSearchParams({ room: "kitchen-1", check: "sink", source: "camera", sha: sha(jpg), taken: new Date().toISOString() })}`, { method: "PUT", cookie: asha, raw: { type: "image/jpeg", data: jpg } });
  paper = await addPaper();
});

test("the landlord sees the report without an account, agrees, and the tenant hears of it", async () => {
  const { code } = await link();
  const seen = await call("/v1/approvals", { code });
  assert.equal(seen.json.name, "Flat 302");
  assert.equal(seen.json.own, false);
  assert.ok(!seen.text.includes("asha@example.com"), "the tenant's email is not shown");
  assert.equal((await call(`/v1/approvals/photos/${photo}`, { code })).status, 200);
  assert.equal((await call("/v1/approvals/paper/0", { code })).text, pdf.toString());

  assert.equal((await answer(code, yes)).json.answer, "agree");
  const [mine] = (await call("/v1/homes", { cookie: asha })).json.homes[0].approvals;
  assert.ok(mine.opened && mine.answered);
  assert.equal(mine.name, "Ravi Sharma");
  assert.equal(letters[0].to, "asha@example.com");
  assert.equal(letters[0].subject, "Ravi Sharma agreed to your report: Flat 302");
  // Anyone holding the PDF can see that it was agreed, but not by whom.
  const check = await call(`/v1/seals/${sha(pdf)}`);
  assert.equal(check.json.landlord.answer, "agree");
  assert.ok(!check.text.includes("Ravi"));
});

test("an answer is final", async () => {
  const { code } = await link();
  await answer(code, yes);
  assert.equal((await answer(code, yes)).status, 200); // the reply got lost, sent again
  assert.equal((await answer(code, { answer: "disagree", name: "Ravi Sharma", reason: "No" })).json.error.code, "answered");
  assert.equal(letters.length, 1);
  assert.equal((await call("/v1/approvals", { code })).json.answer, "agree");
});

test("two answers at the same moment: only one is kept", async () => {
  const { code } = await link();
  const both = await Promise.all([answer(code, yes), answer(code, { answer: "disagree", name: "Someone", reason: "No" })]);
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 409]);
  assert.equal(letters.length, 1);
});

test("disagreeing needs a reason, and only real checks can be marked", async () => {
  const { code } = await link();
  assert.equal((await answer(code, { answer: "disagree", name: "Ravi" })).status, 400);
  assert.equal((await answer(code, { answer: "agree", name: " " })).status, 400);
  const r = await answer(code, { answer: "disagree", name: "Ravi", reason: "The sink was new <img src=x>", items: ["kitchen-1/sink", "kitchen-1/sink", "x/y"] });
  assert.deepEqual(r.json.items, ["kitchen-1/sink"]);
  assert.match(letters[0].text, /They marked something in: Kitchen/);
  assert.ok(!letters[0].html.includes("<img src=x"));
});

test("a tenant can't answer their own report", async () => {
  const { code } = await link();
  assert.equal((await call("/v1/approvals", { code, cookie: asha })).json.own, true);
  assert.equal((await call("/v1/homes", { cookie: asha })).json.homes[0].approvals[0].opened, null);
  assert.equal((await answer(code, yes, { cookie: asha })).json.error.code, "own_link");
});

test("later changes don't change what was sent", async () => {
  const { code } = await link();
  const later = randomUUID();
  await call(`/v1/homes/${home}`, { method: "PUT", cookie: asha, body: details({ name: "Another name", changedAt: new Date(Date.now() + 5000).toISOString() }) });
  await call(`/v1/homes/${home}/photos/${later}?${new URLSearchParams({ room: "kitchen-1", check: "sink", source: "camera", sha: sha(jpg), taken: new Date().toISOString() })}`, { method: "PUT", cookie: asha, raw: { type: "image/jpeg", data: jpg } });
  const seen = (await call("/v1/approvals", { code })).json;
  assert.equal(seen.name, "Flat 302");
  assert.equal(seen.photos.length, 1);
  assert.equal((await call(`/v1/approvals/photos/${later}`, { code })).status, 404);
});

test("the same report keeps one link; a new report turns the old one off", async () => {
  const [a, b] = await Promise.all([link(), link()]);
  assert.equal(a.id, b.id);
  const next = await link(await addPaper(Buffer.from("%PDF-1.4 newer")));
  assert.notEqual(next.id, a.id);
  assert.equal((await call("/v1/approvals", { code: a.code })).json.error.code, "link_off");
  assert.equal((await call("/v1/approvals", { code: next.code })).status, 200);
});

test("a link can be turned off, gets old, and can't be guessed", async () => {
  const one = await link();
  const wrong = one.code.slice(0, -1) + (one.code.endsWith("A") ? "B" : "A");
  for (const code of [wrong, one.id, "x", undefined]) assert.equal((await call("/v1/approvals", { code })).status, 404);
  await pg.query("UPDATE approvals SET expires_at = now() - interval '1 minute'");
  assert.equal((await call("/v1/approvals", { code: one.code })).json.error.code, "link_old");
  const two = await link(); // the old one made room for a new link
  assert.notEqual(two.id, one.id);
  assert.equal((await call(`/v1/homes/${home}/approvals/${two.id}`, { method: "DELETE", cookie: asha })).status, 204);
  assert.equal((await answer(two.code, yes)).json.error.code, "link_off");
  assert.notEqual((await link()).id, two.id); // after turning off, the next link is a different one
});

test("an answered report stays readable, however old", async () => {
  const { code } = await link();
  await answer(code, yes);
  await pg.query("UPDATE approvals SET expires_at = now() - interval '1 year'");
  assert.equal((await call("/v1/approvals", { code })).json.answeredBy, "Ravi Sharma");
});

test("only the owner makes links, and only for a dated report", async () => {
  const eve = await person("eve");
  const make = (o) => call(`/v1/homes/${home}/approvals`, { method: "POST", body: { paper }, ...o });
  assert.equal((await make({ cookie: eve })).status, 409);
  assert.equal((await make({})).status, 401);
  assert.equal((await make({ cookie: asha, origin: "https://evil.example" })).status, 403);
  const undated = await addPaper(Buffer.from("%PDF-1.4 no date"), false);
  assert.equal((await make({ cookie: asha, body: { paper: undated } })).json.error.code, "not_ready");
  const { id, code } = await link();
  await call(`/v1/homes/${home}/approvals/${id}`, { method: "DELETE", cookie: eve });
  // Eve's delete names Asha's home, so it must not work.
  assert.equal((await call("/v1/approvals", { code })).status, 200);
});

test("the landlord can get a copy after confirming an email", async () => {
  const { code } = await link();
  await call("/v1/report-mail/code", { method: "POST", body: { email: "ravi@example.com" } });
  const { pass } = (await call("/v1/report-mail/confirm", { method: "POST", body: { email: "ravi@example.com", code: letters[0].subject.slice(0, 6) } })).json;
  const copy = (p = pass) => call("/v1/approvals/copy", { method: "POST", code, body: { email: "ravi@example.com", pass: p } });
  assert.equal((await copy()).json.error.code, "no_answer");
  await answer(code, yes);
  assert.equal((await copy("1.x")).status, 403);
  assert.equal((await copy()).json.email, "r…@example.com");
  assert.ok(letters.at(-1).attachments[0].content.equals(pdf));
  assert.equal((await call("/v1/homes", { cookie: asha })).json.homes[0].approvals[0].email, "r…@example.com");
  for (const m of letters) for (const [, file] of m.html.matchAll(/\/email\/([\w-]+\.\w+)/g)) assert.ok(existsSync(new URL(`../../web/public/email/${file}`, import.meta.url)), file);
});

test("deleting the PDF keeps the answer; deleting the home removes everything", async () => {
  const { code } = await link();
  await answer(code, yes);
  await call(`/v1/homes/${home}/papers/${paper}`, { method: "DELETE", cookie: asha });
  const seen = await call("/v1/approvals", { code });
  assert.equal(seen.json.answer, "agree");
  assert.equal(seen.json.pdf, null);
  await call(`/v1/homes/${home}`, { method: "DELETE", cookie: asha });
  assert.equal((await call("/v1/approvals", { code })).status, 404);
});

const sendPhoto = (code, id = randomUUID(), more = {}) => call(`/v1/approvals/photos/${id}?sha=${sha(jpg)}`, { method: "PUT", code, raw: { type: "image/jpeg", data: jpg }, ...more }).then((r) => ({ ...r, id }));

test("the landlord's own photos come with a disagreement, and only the chosen ones", async () => {
  const { code, id } = await link();
  const [kept, dropped] = [await sendPhoto(code), await sendPhoto(code)];
  assert.equal((await sendPhoto(code, kept.id)).status, 200); // sent twice, stored once
  assert.equal((await sendPhoto(code, randomUUID(), { cookie: asha })).status, 403);
  const theirs = `/v1/homes/${home}/approvals/${id}/photos/`;
  assert.equal((await call(theirs + kept.id, { cookie: asha })).status, 404); // not before the answer
  const r = await answer(code, { answer: "disagree", name: "Ravi", photos: [kept.id, randomUUID()] });
  assert.deepEqual(r.json.landlordPhotos.map((p) => p.id), [kept.id]);
  assert.match(letters[0].text, /They added 1 photo of their own/);
  assert.equal((await call(theirs + kept.id, { cookie: asha })).status, 200);
  assert.equal((await call(theirs + dropped.id, { cookie: asha })).status, 404);
  assert.equal((await call(theirs + kept.id, { cookie: await person("eve") })).status, 404);
  assert.equal((await call(`/v1/approvals/photos/${kept.id}`, { code })).status, 200);
  assert.equal((await sendPhoto(code)).json.error.code, "answered");
  await call(`/v1/homes/${home}`, { method: "DELETE", cookie: asha });
  assert.equal(files.size, 0, "deleting the home removes the landlord's photos too");
});

test("a landlord can't fill our storage", async () => {
  const { code } = await link();
  for (let i = 0; i < config.approvals.uploads; i++) await sendPhoto(code);
  assert.equal((await sendPhoto(code)).json.error.code, "too_many_photos");
  assert.equal((await answer(code, { answer: "disagree", name: "Ravi", photos: Array.from({ length: 7 }, () => randomUUID()) })).status, 400);
});

test("one reminder, only when there is no answer after three days", async () => {
  const run = async () => (await call("/v1/reminders/run")).json.sent;
  const { code } = await link();
  assert.equal(await run(), 0);
  await pg.query("UPDATE approvals SET created_at = now() - interval '4 days'");
  useMailForTests(() => { throw new Error("refused"); });
  assert.equal(await run(), 0);
  useMailForTests((m) => letters.push(m));
  const both = await Promise.all([run(), run()]);
  assert.equal(both[0] + both[1], 1);
  assert.equal(await run(), 0);
  assert.match(letters[0].text, /Nobody has opened the link yet/);
  for (const [, file] of letters[0].html.matchAll(/\/email\/([\w-]+\.\w+)/g)) assert.ok(existsSync(new URL(`../../web/public/email/${file}`, import.meta.url)), file);
  await pg.query("UPDATE approvals SET reminded_at = NULL");
  await answer(code, yes);
  assert.equal(await run(), 0);
});

test("the landlord's link shows only move-in photos, never the move-out ones", async () => {
  const id = randomUUID();
  const q = new URLSearchParams({ room: "kitchen-1", check: "sink", source: "camera", stage: "out", before: photo, sha: sha(jpg), taken: new Date().toISOString() });
  assert.equal((await call(`/v1/homes/${home}/photos/${id}?${q}`, { method: "PUT", cookie: asha, raw: { type: "image/jpeg", data: jpg } })).status, 201);
  const { code } = await link();
  const seen = (await call("/v1/approvals", { code })).json.photos.map((p) => p.id);
  assert.deepEqual(seen, [photo]);
  assert.equal((await call(`/v1/approvals/photos/${id}`, { code })).status, 404);
});
