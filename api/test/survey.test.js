// Runs the real API against a real (in-memory) Postgres.
import { test, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

delete process.env.DATABASE_URL;
const { setClientForTests } = await import("../src/db.js");
const { config } = await import("../src/config.js");
const { makePass } = await import("../src/lib/pass.js");
const { createApp } = await import("../src/app.js");

let pg, server, base;
before(async () => {
  pg = new PGlite();
  for (const f of (await readdir("db/migrations")).sort()) await pg.exec(await readFile(`db/migrations/${f}`, "utf8"));
  setClientForTests((s, ...v) => pg.sql(s, ...v).then((r) => r.rows));
  server = createApp().listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());
beforeEach(() => pg.exec("TRUNCATE reports, daily_limits"));

const readyPass = () => makePass(Date.now() - 60_000);
const answer = (over = {}) => ({
  submissionId: randomUUID(), pass: readyPass(), city: "bengaluru", area: "HSR Layout", homeType: "2bhk",
  movedOutYear: 2025, rent: 30000, deposit: 150000, returned: 120000, reasons: ["painting"],
  refundTime: "month", hadPhotos: false, wouldSend: "yes", ...over,
});
async function send(body) {
  const res = await fetch(`${base}/v1/reports`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return { status: res.status, body: await res.json() };
}
const stats = async () => (await fetch(`${base}/v1/stats`)).json();
const city = (s, id) => s.cities.find((c) => c.id === id);
const saved = async () => (await pg.query("SELECT * FROM reports ORDER BY id")).rows;
// Adds many reports without meeting the daily limit.
async function addMany(n, over = {}) {
  for (let i = 0; i < n; i++) {
    await pg.exec("TRUNCATE daily_limits");
    const r = await send(answer(over));
    assert.equal(r.status, 201, JSON.stringify(r.body));
  }
}

test("a good report is saved, and the outcome is worked out by the server", async () => {
  assert.equal((await send(answer({ outcome: "full" }))).status, 201);
  const [row] = await saved();
  assert.equal(row.outcome, "partial");
  assert.deepEqual(row.reasons, ["painting"]);
});

test("a double tap saves one report, even when both arrive together", async () => {
  const body = answer();
  const results = await Promise.all([send(body), send(body), send(body)]);
  assert.ok(results.every((r) => r.body.saved));
  assert.equal((await saved()).length, 1);
});

test("a retry still works after the pass has expired", async () => {
  const body = answer();
  await send(body);
  const again = await send({ ...body, pass: makePass(Date.now() - 48 * 3600_000) });
  assert.deepEqual([again.status, again.body.repeated], [200, true]);
});

test("no pass, a fake pass, a too-fast pass and an old pass are refused", async () => {
  const codes = [];
  for (const pass of ["", "123.abc", makePass(), makePass(Date.now() - 48 * 3600_000), makePass(Date.now() + 9e6)]) {
    codes.push((await send(answer({ pass }))).body.error.code);
  }
  assert.deepEqual(codes, ["bad_pass", "bad_pass", "too_fast", "old_pass", "too_fast"]);
  assert.equal((await saved()).length, 0);
});

test("a bot that fills the hidden field is told 'saved' but nothing is stored", async () => {
  assert.equal((await send(answer({ website: "http://spam.example" }))).status, 201);
  assert.equal((await saved()).length, 0);
});

test("one connection can send only a few reports a day", async () => {
  const codes = await Promise.all(Array.from({ length: config.survey.perDay + 3 }, () => send(answer()).then((r) => r.status)));
  assert.equal(codes.filter((c) => c === 201).length, config.survey.perDay);
  assert.equal(codes.filter((c) => c === 429).length, 3);
});

test("the IP address is never stored", async () => {
  await send(answer());
  const all = JSON.stringify([await saved(), (await pg.query("SELECT * FROM daily_limits")).rows]);
  assert.ok(!all.includes("127.0.0.1"));
});

test("amounts that can't be true are refused with a helpful message", async () => {
  const bad = [
    [{ returned: 200000 }, "returned"],
    [{ rent: 1000, deposit: 150000 }, "deposit"],
    [{ rent: 30000.5 }, "rent"],
    [{ reasons: [] }, "reasons"],
    [{ refundTime: null }, "refundTime"],
    [{ movedOutYear: 2099 }, "movedOutYear"],
    [{ city: "mumbai" }, "city"],
    [{ area: "call 9876543210" }, "area"],
    [{ area: "<script>" }, "area"],
  ];
  for (const [over, field] of bad) {
    const r = await send(answer(over));
    assert.deepEqual([r.status, r.body.error.field], [400, field], JSON.stringify(over));
  }
});

test("answers that don't belong together are dropped", async () => {
  await send(answer({ returned: 150000 }));
  await send(answer({ waiting: true, returned: 5000 }));
  await send(answer({ returned: 0, refundTime: "week" }));
  const rows = await saved();
  assert.deepEqual(rows.map((r) => [r.outcome, r.returned, r.reasons.length, r.refund_time]), [
    ["full", 150000, 0, "month"], ["waiting", 0, 0, null], ["none", 0, 1, null],
  ]);
});

test("Hindi area names are fine", async () => {
  assert.equal((await send(answer({ city: "delhi-ncr", area: "लक्ष्मी नगर" }))).status, 201);
});

test("10-report rule: 9 reports show no numbers, the 10th opens the city", async () => {
  await addMany(9);
  let c = city(await stats(), "bengaluru");
  assert.deepEqual(c, { id: "bengaluru", name: "Bengaluru", reports: 9, needed: 1, ready: false });
  await addMany(1, { returned: 150000 });
  c = city(await stats(), "bengaluru");
  assert.equal(c.ready, true);
  assert.deepEqual(c.outcomes, { of: 10, full: 10, partly: 90, none: 0 });
  assert.equal(c.moneyKept.percent, 18);
  assert.equal(c.medianMonths, 5);
  // Only 9 people had cuts and nobody had photos, so those stay hidden.
  assert.deepEqual([c.reasons, c.cuts, c.photos], [[], null, null]);
});

test("photos are compared only when both sides have 10 reports", async () => {
  await addMany(10, { hadPhotos: true, returned: 150000 });
  await addMany(9);
  assert.equal(city(await stats(), "bengaluru").photos, null);
  await addMany(1);
  assert.deepEqual(city(await stats(), "bengaluru").photos, { with: { percent: 100, of: 10 }, without: { percent: 0, of: 10 } });
});

test("a reason given by one or two people is left out", async () => {
  await addMany(10);
  await addMany(2, { reasons: ["notice"] });
  assert.deepEqual(city(await stats(), "bengaluru").reasons, [{ reason: "painting", percent: 83 }]);
});

test("people still waiting don't change the refund numbers, and hidden reports count nowhere", async () => {
  await addMany(10, { returned: 150000 });
  await addMany(2, { waiting: true });
  await pg.exec("UPDATE reports SET hidden = true WHERE id = (SELECT max(id) FROM reports)");
  const s = await stats();
  assert.equal(s.total, 11);
  assert.equal(city(s, "bengaluru").outcomes.full, 100);
});

test("with no reports at all, stats still answer", async () => {
  assert.deepEqual([(await stats()).total, city(await stats(), "delhi-ncr").needed], [0, 10]);
});

test("only our website may call the API from a browser", async () => {
  const from = async (origin) => (await fetch(`${base}/v1/stats`, { headers: { origin } })).headers.get("access-control-allow-origin");
  assert.equal(await from("http://localhost:3000"), "http://localhost:3000");
  assert.equal(await from("https://evil.example"), null);
});
