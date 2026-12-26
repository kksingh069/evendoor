// Settling the deposit through the API: the link, the turns, the bills and the emails.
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
async function addPaper(data = pdf, kind = "moveout") {
  const id = randomUUID();
  const q = new URLSearchParams({ kind, name: "Move-in report.pdf", type: "application/pdf", sha: sha(data), made: new Date().toISOString(), bytes: data.length, parts: 1, part: 0 });
  assert.equal((await call(`/v1/homes/${home}/papers/${id}?${q}`, { method: "PUT", cookie: asha, raw: { type: "application/octet-stream", data } })).status, 201);
  await call("/v1/seals", { method: "POST", body: { sha256: sha(data) } });
  return id;
}
const now = () => new Date().toISOString();
const details = () => homeSchema.parse({
  name: "Flat 302", homeType: "room", kind: "movein", moveIn: "2026-01-05", tenant: "Asha", owner: "Ravi", createdAt: now(), changedAt: now(),
  rooms: [{ id: "kitchen-1", type: "kitchen", name: "Kitchen", checks: { sink: { state: "ok", kinds: [], note: "" } } }],
  moveOut: { day: "2026-12-26", startedAt: now(), changedAt: now(), checks: { "kitchen-1/sink": { state: "changed", kinds: ["Rust"], note: "" } } },
});
const sendPhoto = (id, more) => {
  const q = new URLSearchParams({ room: "kitchen-1", check: "sink", source: "camera", sha: sha(jpg), taken: now(), ...more });
  return call(`/v1/homes/${home}/photos/${id}?${q}`, { method: "PUT", cookie: asha, raw: { type: "image/jpeg", data: jpg } });
};
const settlement = async (cookie = asha) => (await call("/v1/homes", { cookie })).json.homes[0].settlement;
const start = async (deposit = 50000) => {
  const made = await call(`/v1/homes/${home}/settlement`, { method: "POST", cookie: asha, body: { paper, deposit } });
  return { ...made, ...(await settlement()) };
};
const cut = (amount, more = {}) => ({ id: randomUUID(), item: "kitchen-1/sink", why: "New tap", amount, bills: [], ...more });
const cuts = (code, list, round = 1, more = {}) => call("/v1/settle/cuts", { method: "POST", code, body: { round, name: "Ravi Sharma", cuts: list }, ...more });
const reply = (id, replies, round = 1, cookie = asha) => call(`/v1/homes/${home}/settlement/${id}/reply`, { method: "POST", cookie, body: { round, replies } });

beforeEach(async () => {
  await pg.exec("TRUNCATE users, homes, photos, papers, approvals, sessions, seals, daily_limits, storage_use CASCADE");
  files.clear();
  letters = [];
  useMailForTests((m) => letters.push(m));
  asha = await person("asha");
  [home, photo] = [randomUUID(), randomUUID()];
  await call(`/v1/homes/${home}`, { method: "PUT", cookie: asha, body: details() });
  await sendPhoto(photo, {});
  paper = await addPaper();
});

test("list, question, lower, accept: the refund is right and both sides see it", async () => {
  const after = randomUUID();
  await sendPhoto(after, { stage: "out", before: photo });
  const { code, id } = await start();
  const seen = (await call("/v1/settle", { code })).json;
  assert.deepEqual([seen.deposit, seen.turn, seen.photos.length, seen.moveOut.checks["kitchen-1/sink"].state], [50000, "landlord", 2, "changed"]);
  assert.equal((await call(`/v1/approvals/photos/${after}`, { code })).status, 200);
  assert.equal((await call("/v1/approvals/paper/0", { code })).status, 200);

  const [tap, paint] = [cut(3000), cut(12000, { item: null, why: "Painting" })];
  assert.equal((await cuts(code, [tap, paint])).json.turn, "tenant");
  assert.match(letters.at(-1).subject, /Ravi Sharma wants to cut ₹15,000/);
  assert.equal((await cuts(code, [tap])).json.error.code, "moved_on", "not their turn any more");

  const r = await reply(id, { [tap.id]: { accept: true }, [paint.id]: { accept: false, offer: 4000, note: "3 years old" } });
  assert.deepEqual([r.json.turn, r.json.round, r.json.sums.accepted], ["landlord", 2, 3000]);
  const done = await cuts(code, [{ ...paint, amount: 4000 }], 2);
  assert.deepEqual([done.json.turn, done.json.sums.refund], ["done", 43000]);
  assert.match(letters.at(-1).subject, /Settled: ₹43,000/);
  const mine = await settlement();
  assert.equal(mine.history.length, 3);
  assert.ok(mine.settled);
  assert.equal((await reply(id, {}, 2)).json.error.code, "moved_on");
  assert.equal((await start()).json.error.code, "settled");
  await pg.query("UPDATE approvals SET expires_at = now() - interval '1 day'");
  assert.equal((await call("/v1/settle", { code })).status, 200, "a settled link never expires");
});

test("no cuts settles at once", async () => {
  const { code } = await start(20000);
  assert.equal((await cuts(code, [])).json.sums.refund, 20000);
});

test("a bill belongs to its cut, and only the tenant and the landlord can open it", async () => {
  const { code, id } = await start();
  const bill = randomUUID();
  assert.equal((await call(`/v1/approvals/photos/${bill}?sha=${sha(jpg)}`, { method: "PUT", code, raw: { type: "image/jpeg", data: jpg } })).status, 201);
  const url = `/v1/homes/${home}/approvals/${id}/photos/${bill}`;
  assert.equal((await call(url, { cookie: asha })).status, 404, "not before the list is sent");
  const r = await cuts(code, [cut(900, { bills: [bill, randomUUID()] })]);
  assert.deepEqual(r.json.cuts[0].bills, [bill]);
  assert.equal((await call(url, { cookie: asha })).status, 200);
  assert.equal((await call(url, { cookie: await person("eve") })).status, 404);
});

test("nobody can play both sides, and strangers get nothing", async () => {
  const { code, id } = await start();
  assert.equal((await cuts(code, [], 1, { cookie: asha })).json.error.code, "own_link");
  const c = cut(500);
  await cuts(code, [c]);
  assert.equal((await reply(id, { [c.id]: { accept: true } }, 1, await person("eve"))).status, 404);
  assert.equal((await call("/v1/settle", { code: `${code.slice(0, -1)}${code.at(-1) === "a" ? "b" : "a"}` })).json.error.code, "no_link");
});

test("the two kinds of links stay apart", async () => {
  const settle = await start();
  assert.equal((await call("/v1/approvals", { code: settle.code })).json.error.code, "no_link");
  const report = await addPaper(Buffer.from("%PDF-1.4 move-in"), "report");
  await call(`/v1/homes/${home}/approvals`, { method: "POST", cookie: asha, body: { paper: report } });
  const h = (await call("/v1/homes", { cookie: asha })).json.homes[0];
  assert.equal(h.approvals.length, 1);
  assert.equal(h.settlement.id, settle.id, "a new move-in link does not close the settlement");
  assert.equal((await call("/v1/settle", { code: h.approvals[0].code })).json.error.code, "no_link");
});

test("two answers at the same moment: only one counts", async () => {
  const { code } = await start();
  const both = await Promise.all([cuts(code, [cut(100)]), cuts(code, [cut(200)])]);
  assert.deepEqual(both.map((r) => r.status).sort(), [200, 409]);
  assert.equal((await settlement()).history.length, 1);
});

test("a cut on a room that is not in this home loses the link to it; a wrong amount is refused", async () => {
  const { code } = await start();
  assert.equal((await cuts(code, [cut(10.5)])).status, 400);
  assert.equal((await cuts(code, [cut(-5)])).status, 400);
  assert.equal((await cuts(code, [cut(60000)])).json.error.code, "over_deposit");
  assert.equal((await cuts(code, [cut(10, { item: "attic-9/walls" })])).json.cuts[0].item, null);
});

test("settlement emails use pictures that exist, and escape what people wrote", async () => {
  const { code } = await start();
  await cuts(code, [cut(10, { why: "<b>tap</b>" })]);
  assert.ok(!letters[0].html.includes("<b>tap"));
  for (const [, file] of letters[0].html.matchAll(/\/email\/([\w-]+\.\w+)/g)) assert.ok(existsSync(new URL(`../../web/public/email/${file}`, import.meta.url)), file);
});
