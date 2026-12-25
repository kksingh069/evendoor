// Copies the PDF reader and the photo reader into public/reader, so the browser gets
// them from our own site. No other company learns that someone is checking an agreement.
// Runs by itself before `npm run dev` and `npm run build`.
import { cp, mkdir, rm } from "node:fs/promises";

const from = new URL("../node_modules/", import.meta.url);
const to = new URL("../public/reader/", import.meta.url);
const FILES = {
  "pdfjs-dist/legacy/build/pdf.worker.min.mjs": "pdf.worker.min.mjs",
  "pdfjs-dist/wasm": "wasm", // for some scanned PDFs
  "tesseract.js/dist/worker.min.js": "photo.worker.min.js",
  "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz": "lang/eng.traineddata.gz",
};
for (const kind of ["relaxedsimd-", "simd-", ""]) {
  const name = `tesseract-core-${kind}lstm.wasm.js`;
  FILES[`tesseract.js-core/${name}`] = `core/${name}`;
}

await rm(to, { recursive: true, force: true });
await mkdir(new URL("core/", to), { recursive: true });
await mkdir(new URL("lang/", to), { recursive: true });
await Promise.all(Object.entries(FILES).map(([a, b]) => cp(new URL(a, from), new URL(b, to), { recursive: true })));
