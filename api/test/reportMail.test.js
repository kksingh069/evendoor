// Emailing the finished PDF: codes, passes, limits and sending in parts.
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

const files = useMemoryStore();
let pg, server, base, letters;
before(async () => {
  pg = new PGlite();
  for (const f of (await readdir("db/migrations")).sort()) await pg.exec(await readFile(`db/migrations/${f}`, "utf8"));
  setClientForTests((s, ...v) => pg.sql(s, ...v).then((r) => r.rows));
  server = createApp().listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}/v1/report-mail`;
});
after(() => server.close());
beforeEach(async () => {
  await pg.exec("TRUNCATE email_codes, report_mails, daily_limits, storage_use, users CASCADE");
  files.clear();
  letters = [];
  useMailForTests((m) => letters.push(m));
});

const call = async (path, body, options = {}) => {
  const res = await fetch(base + path, { method: "POST", headers: { "content-type": "application/json", ...options.headers }, body: JSON.stringify(body), ...options.more });
  return { status: res.status, ...(await res.json()) };
};
const putPart = async (id, part, data) => {
  const res = await fetch(`${base}/${id}/${part}`, { method: "PUT", headers: { "content-type": "application/octet-stream" }, body: data });
  return { status: res.status, ...(await res.json()) };
};
const email = "asha@example.com";
async function confirm(to = email) {
  await call("/code", { email: to });
  return (await call("/confirm", { email: to, code: letters.at(-1).subject.slice(0, 6) })).pass;
}
const pdf = Buffer.concat([Buffer.from("%PDF-1.4 "), Buffer.alloc(4000, 7)]);
const mail = (pass, more = {}, data = pdf) => ({
  id: randomUUID(), email, pass,
  report: { home: "Flat 302", late: false, moveIn: "2026-12-26", photos: 8, done: 5, of: 24, problems: [{ text: "Hall, damp check", note: "Bubbling paint. <img src=x>" }] },
  file: { name: "Move-in report Flat 302.pdf", sha: createHash("sha256").update(data).digest("hex"), parts: 1 },
  ...more,
});

test("a confirmed address gets the exact PDF and what is in it", async () => {
  const m = mail(await confirm());
  assert.equal((await call("", m)).status, 201);
  assert.equal((await putPart(m.id, 0, pdf)).sent, true);
  const [code, report] = letters;
  assert.equal(report.to, email);
  assert.equal(report.subject, "Move-in report: Flat 302");
  assert.ok(report.attachments[0].content.equals(pdf) && report.attachments[0].filename.endsWith(".pdf"));
  assert.match(report.text, /Hall, damp check \(Bubbling paint/);
  assert.ok(!report.html.includes("<img src=x>"));
  assert.match(report.html, /<a class="t" href="http:\/\/localhost:3000\/verify" style="color:#f6ead6">/);
  for (const l of [code, report]) for (const [, file] of l.html.matchAll(/\/email\/([\w-]+\.\w+)/g)) assert.ok(existsSync(new URL(`../../web/public/email/${file}`, import.meta.url)), file);
  // What it said is gone, and asking again does not send it twice.
  assert.equal((await pg.query("SELECT data FROM report_mails")).rows[0].data, null);
  assert.equal((await call("", m)).sent, true);
  assert.equal((await putPart(m.id, 0, pdf)).sent, true);
  assert.equal(letters.length, 2);
});

test("nobody can send to an address they did not confirm", async () => {
  const pass = await confirm();
  assert.equal((await call("", mail("1.x"))).code ?? (await call("", mail("1.x"))).error.code, "confirm_email");
  assert.equal((await call("", mail(pass, { email: "stranger@example.com" }))).status, 403);
  assert.equal((await call("", mail(`${Date.now() + 9e12}.${pass.split(".")[1]}`))).status, 403);
  assert.equal(letters.length, 1);
});

test("a code can't be guessed, and works once", async () => {
  await call("/code", { email });
  const right = letters[0].subject.slice(0, 6);
  const wrong = right === "000000" ? "000001" : "000000";
  for (let i = 0; i < config.reportMail.codeTries; i++) assert.equal((await call("/confirm", { email, code: wrong })).error.code, "wrong_code");
  assert.equal((await call("/confirm", { email, code: right })).error.code, "code_over");
  const pass = await confirm();
  assert.ok(pass);
  assert.equal((await call("/confirm", { email, code: letters.at(-1).subject.slice(0, 6) })).error.code, "code_over");
});

test("one address can't be flooded with codes", async () => {
  let last;
  for (let i = 0; i <= config.reportMail.codesPerAddress; i++) last = await call("/code", { email: i % 2 ? email : " ASHA@example.com" });
  assert.equal(last.status, 429);
  assert.equal(letters.length, config.reportMail.codesPerAddress);
});

test("a big PDF comes in parts, in any order, and nothing of it stays", async () => {
  const pass = await confirm();
  const big = Buffer.concat([pdf, pdf, pdf]);
  const m = mail(pass, {}, big);
  m.file.parts = 3;
  await call("", m);
  const cut = (i) => big.subarray(i * pdf.length, (i + 1) * pdf.length);
  assert.equal((await putPart(m.id, 2, cut(2))).sent, false);
  assert.equal((await putPart(m.id, 0, cut(0))).sent, false);
  assert.equal((await putPart(m.id, 0, cut(0))).sent, false); // the same part twice
  assert.equal((await putPart(m.id, 1, cut(1))).sent, true);
  assert.ok(letters[1].attachments[0].content.equals(big));
  assert.equal(files.size, 0);
});

test("a changed file is refused, and when Gmail is down it can be tried again", async () => {
  const m = mail(await confirm());
  await call("", m);
  assert.equal((await putPart(m.id, 0, Buffer.concat([pdf, Buffer.from("x")]))).error.code, "changed");
  useMailForTests(() => { throw new Error("refused"); });
  assert.equal((await putPart(m.id, 0, pdf)).status, 502);
  useMailForTests((l) => letters.push(l));
  assert.equal((await putPart(m.id, 0, pdf)).sent, true);
});

test("without Gmail set up it says so, and signed-out people get no pass", async () => {
  useMailForTests(null);
  assert.equal((await call("/code", { email })).status, 503);
  assert.equal((await call("/my-pass", {}, { headers: { origin: config.webUrl } })).status, 401);
  assert.equal((await call("/my-pass", {})).status, 403);
});
