// The tools all our PDFs are made with: paper size, fonts, text and photos.
import { jsPDF } from "jspdf";

export const INK = [34, 24, 16];
export const SOFT = [110, 96, 82];
export const RED = [160, 38, 26];
export const GREEN = [30, 96, 62];
export const [W, H, M] = [210, 297, 16]; // A4 and margin, in mm
export const HALF = (W - 2 * M - 8) / 2; // two columns with a gap

async function font(url) {
  const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer());
  let s = "";
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
}

// Smaller copies for the PDF: about 5 MB for 40 photos, fine for WhatsApp.
export async function shrink(blob) {
  const picture = await createImageBitmap(blob);
  const scale = Math.min(1, 1000 / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  canvas.getContext("2d").drawImage(picture, 0, 0, canvas.width, canvas.height);
  picture.close();
  const out = { data: canvas.toDataURL("image/jpeg", 0.72), ratio: canvas.width / canvas.height };
  canvas.width = canvas.height = 0;
  return out;
}

const PLAIN = /^[\u0020-\u017f\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026\u20b9]*$/;

// A new document. `page.y` is how far down the page we are.
export async function newPdf() {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const [rozha, alegreya] = await Promise.all([font("/app/rozha.ttf"), font("/app/alegreya.ttf")]);
  doc.addFileToVFS("rozha.ttf", rozha);
  doc.addFont("rozha.ttf", "Rozha", "normal");
  doc.addFileToVFS("alegreya.ttf", alegreya);
  doc.addFont("alegreya.ttf", "Alegreya", "normal");

  const page = { doc, y: M, room, write, rule, finish };
  // Starts a new page when there is less than `h` left on this one.
  function room(h) {
    if (page.y + h > H - 20) {
      doc.addPage();
      page.y = M;
    }
  }
  // Hindi and other scripts need letter-joining that PDF tools can't do, so the browser
  // draws those lines as a picture.
  function drawn(text, x, at, size, colour, width) {
    const k = 10; // pixels per mm
    const px = size * 0.3528 * k;
    const canvas = document.createElement("canvas");
    let ctx = canvas.getContext("2d");
    const css = `${px}px "Alegreya Sans", "Noto Sans Devanagari", sans-serif`;
    ctx.font = css;
    const lines = [];
    let line = "";
    for (const word of text.split(/\s+/)) {
      if (line && ctx.measureText(`${line} ${word}`).width > width * k) {
        lines.push(line);
        line = word;
      } else line = line ? `${line} ${word}` : word;
    }
    lines.push(line);
    canvas.width = width * k;
    canvas.height = Math.ceil(lines.length * px * 1.5);
    ctx = canvas.getContext("2d");
    ctx.font = css;
    ctx.fillStyle = `rgb(${colour})`;
    lines.forEach((l, i) => ctx.fillText(l, 0, px * (1.1 + i * 1.5)));
    doc.addImage(canvas.toDataURL("image/png"), "PNG", x, at - size * 0.3528, width, canvas.height / k);
    return canvas.height / k;
  }
  // Writes text and returns its height.
  function write(text, x, at, { size = 10.5, colour = INK, head = false, width = W - M - x, align } = {}) {
    if (!PLAIN.test(text)) return drawn(text, x, at, size, colour, width);
    doc.setFont(head ? "Rozha" : "Alegreya", "normal").setFontSize(size).setTextColor(...colour);
    const lines = doc.splitTextToSize(text, width);
    doc.text(lines, x, at, { lineHeightFactor: 1.3, align });
    return lines.length * size * 0.3528 * 1.3;
  }
  function rule(at, colour = INK, w = 0.4) {
    doc.setDrawColor(...colour).setLineWidth(w).line(M, at, W - M, at);
  }
  // Puts the same line under every page and returns the file.
  function finish(title) {
    const pages = doc.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i);
      write("Times are from the phone. To check that this file was not changed, open evendoor.vercel.app/verify", M, H - 9, { size: 8, colour: SOFT, width: 150 });
      write(`${i} of ${pages}`, W - M, H - 9, { size: 8, colour: SOFT, align: "right", width: 20 });
    }
    doc.setProperties({ title, creator: "Evendoor" });
    return doc.output("blob");
  }
  return page;
}

const clean = (name) => name.replace(/[^\p{L}\p{M}\p{N} _-]/gu, "").slice(0, 50).trim();
export const fileName = (what, home) => `${what} ${clean(home.name)}.pdf`;
