// Runs the API with a temporary in-memory database, so you can try everything
// without a Neon account. All reports disappear when you stop it.
//
//   npm run dev:memory            empty database
//   npm run dev:memory -- --sample   with invented reports, to see the full data page
//
import { readdir, readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { setClientForTests } from "../src/db.js";
import { useMemoryStore } from "../src/lib/store.js";
import { createApp } from "../src/app.js";

const dir = new URL("../db/migrations/", import.meta.url);
const pg = new PGlite();
for (const f of (await readdir(dir)).sort()) await pg.exec(await readFile(new URL(f, dir), "utf8"));
setClientForTests((s, ...v) => pg.sql(s, ...v).then((r) => r.rows));

useMemoryStore();

if (process.argv.includes("--sample")) {
  const { add } = await import("../src/models/reports.js");
  const reasons = ["painting", "cleaning", "damage", "bills", "none_given"];
  for (let i = 0; i < 37; i++) {
    const deposit = 30000 + (i % 7) * 20000;
    const outcome = ["full", "partial", "partial", "none", "full", "waiting"][i % 6];
    const returned = outcome === "full" ? deposit : outcome === "partial" ? Math.round(deposit * 0.6) : 0;
    await add({
      submissionId: randomUUID(), city: i % 3 ? "bengaluru" : "delhi-ncr", area: null, homeType: "2bhk", movedOutYear: 2025,
      rent: 15000 + (i % 5) * 4000, deposit, returned, outcome, reasons: outcome === "partial" || outcome === "none" ? [reasons[i % 3], reasons[i % 5]].filter((r, n, a) => a.indexOf(r) === n) : [],
      refundTime: returned ? ["week", "month", "quarter"][i % 3] : null, hadPhotos: i % 2 === 0, wouldSend: i % 4 ? "yes" : "no",
    });
  }
  console.log("Added 37 invented reports. For looking only: never use them as real data.");
}

const port = Number(process.env.PORT) || 4000;
createApp().listen(port, () => console.log(`Evendoor API (temporary database) on http://localhost:${port}`));
