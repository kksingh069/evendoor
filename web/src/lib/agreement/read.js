// Reads PDFs and photos inside the visitor's browser. Nothing is sent to any server.
//
// A PDF made on a computer has its words inside, so reading is instant. A scanned PDF or
// a photo is only a picture, so Tesseract has to look at each letter. That takes longer.
const MAX_PAGES = 30;
const MAX_PICTURES = 12;
const MAX_MB = 25;

// A problem the person can fix. Its message is shown as it is.
export class ReadError extends Error {
  isReadError = true;
}

// Makes the photo reader only if a picture turns up: it is about 6 MB to load.
function photoReader(say) {
  let worker;
  let page = "";
  const start = async () => {
    say("Getting the photo reader ready");
    const { createWorker } = (await import("tesseract.js")).default;
    return createWorker("eng", 1, {
      workerPath: "/reader/photo.worker.min.js",
      corePath: "/reader/core",
      langPath: "/reader/lang",
      workerBlobURL: false,
      logger: (m) => m.status === "recognizing text" && say(page, m.progress),
      errorHandler: () => {},
    });
  };
  return {
    async read(canvas, label) {
      page = label;
      worker ??= start();
      const w = await worker;
      const look = async (c) => {
        const { data } = await w.recognize(c);
        return { text: data.text, sure: data.confidence };
      };
      let best = await look(canvas);
      // Barely readable? The photo may be sideways.
      for (const turn of [90, 270]) {
        if (best.sure >= 50) break;
        const next = await look(turned(canvas, turn));
        if (next.sure > best.sure) best = next;
      }
      return best;
    },
    stop: async () => (await worker?.catch(() => null))?.terminate(),
  };
}

function draw(width, height, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  paint(ctx);
  return canvas;
}

function turned(c, degrees) {
  return draw(c.height, c.width, (ctx) => {
    ctx.translate(c.height / 2, c.width / 2);
    ctx.rotate((degrees * Math.PI) / 180);
    ctx.drawImage(c, -c.width / 2, -c.height / 2);
  });
}

async function photoToCanvas(file) {
  let picture;
  try {
    picture = await createImageBitmap(file);
  } catch {
    throw new ReadError(`“${file.name}” can't be opened here. If it is a HEIC photo, take a screenshot of it and use that.`);
  }
  const scale = Math.min(1, 2400 / Math.max(picture.width, picture.height));
  const canvas = draw(picture.width * scale, picture.height * scale, (ctx) => ctx.drawImage(picture, 0, 0, ctx.canvas.width, ctx.canvas.height));
  picture.close();
  return canvas;
}

async function openPdf(file) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "/reader/pdf.worker.min.mjs";
  try {
    return await pdfjs.getDocument({ data: await file.arrayBuffer(), wasmUrl: "/reader/wasm/", isEvalSupported: false }).promise;
  } catch (err) {
    if (err?.name === "PasswordException") throw new ReadError("This PDF has a password. Open it, print it to a new PDF without the password, and try again.");
    throw new ReadError("This PDF can't be opened. It may be damaged. A photo of each page works too.");
  }
}

const isPdf = (f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);
const isPhoto = (f) => f.type.startsWith("image/") || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name);

// say(words, part) reports progress; part is 0 to 1 when known.
// Returns { pages: [text], sure } where `sure` is null for a PDF with real words in it.
export async function readFiles(files, say) {
  for (const f of files) {
    if (/\.docx?$/i.test(f.name)) throw new ReadError("Word files can't be read here yet. Save it as a PDF, or copy the words and paste them.");
    if (!isPdf(f) && !isPhoto(f)) throw new ReadError(`“${f.name}” is not a PDF or a photo.`);
    if (f.size > MAX_MB * 1024 * 1024) throw new ReadError(`“${f.name}” is over ${MAX_MB} MB. Please use a smaller file.`);
  }
  const photos = photoReader(say);
  const pages = [];
  const sure = [];
  const look = async (canvas, label) => {
    if (sure.length >= MAX_PICTURES) throw new ReadError(`We can read up to ${MAX_PICTURES} scanned pages at a time. Please choose only the pages with the rules.`);
    const r = await photos.read(canvas, label);
    canvas.width = canvas.height = 0; // give the memory back; phones have little
    sure.push(r.sure);
    pages.push(r.text);
  };
  try {
    for (const [i, file] of files.entries()) {
      if (!isPdf(file)) {
        say("Opening the photo");
        await look(await photoToCanvas(file), files.length > 1 ? `Reading photo ${i + 1} of ${files.length}` : "Reading the photo");
        continue;
      }
      say("Opening the PDF");
      const pdf = await openPdf(file);
      if (pdf.numPages > MAX_PAGES) throw new ReadError(`This PDF has ${pdf.numPages} pages. We can read up to ${MAX_PAGES}.`);
      for (let n = 1; n <= pdf.numPages; n++) {
        const label = `Reading page ${n} of ${pdf.numPages}`;
        say(label, 0);
        const page = await pdf.getPage(n);
        const { items } = await page.getTextContent();
        const text = items.map((t) => t.str + (t.hasEOL ? "\n" : "")).join("");
        // A scanned page may still hold a few typed words, such as a stamp-paper number.
        if (text.replace(/\s/g, "").length > 150) {
          pages.push(text);
          continue;
        }
        const size = page.getViewport({ scale: 1 });
        const viewport = page.getViewport({ scale: 2200 / Math.max(size.width, size.height) });
        const canvas = draw(viewport.width, viewport.height, () => {});
        await page.render({ canvas, viewport }).promise;
        await look(canvas, label);
      }
      await pdf.loadingTask.destroy();
    }
  } finally {
    await photos.stop();
  }
  return { pages, sure: sure.length ? Math.min(...sure) : null };
}
