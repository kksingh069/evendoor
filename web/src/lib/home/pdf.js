// Makes the report PDF on the phone. Works without internet.
import { jsPDF } from "jspdf";
import { CHECKS, answer, progress } from "./checklist";

const INK = [34, 24, 16];
const SOFT = [110, 96, 82];
const RED = [160, 38, 26];
const GREEN = [30, 96, 62];
const [W, H, M] = [210, 297, 16]; // A4 and margin, in mm

const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric" });
const clock = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
export const showDay = (d) => day.format(new Date(d));
export const showTime = (d) => clock.format(new Date(d));

async function font(url) {
  const bytes = new Uint8Array(await (await fetch(url)).arrayBuffer());
  let s = "";
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
}

// Smaller copies for the PDF: about 5 MB for 40 photos, fine for WhatsApp.
async function shrink(blob) {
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

export async function makePdf(home, photos, say = () => {}) {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const [anek, mukta] = await Promise.all([font("/app/anek-bold.ttf"), font("/app/mukta.ttf")]);
  doc.addFileToVFS("anek.ttf", anek);
  doc.addFont("anek.ttf", "Anek", "normal");
  doc.addFileToVFS("mukta.ttf", mukta);
  doc.addFont("mukta.ttf", "Mukta", "normal");

  let y = M;
  const room = (h) => {
    if (y + h > H - 20) {
      doc.addPage();
      y = M;
    }
  };
  // Hindi and other scripts need letter-joining that PDF tools can't do, so the browser
  // draws those lines as a picture.
  function drawn(text, x, at, size, colour, width) {
    const k = 10; // pixels per mm
    const px = size * 0.3528 * k;
    const canvas = document.createElement("canvas");
    let ctx = canvas.getContext("2d");
    const css = `${px}px Mukta, "Noto Sans Devanagari", sans-serif`;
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
    doc.setFont(head ? "Anek" : "Mukta", "normal").setFontSize(size).setTextColor(...colour);
    const lines = doc.splitTextToSize(text, width);
    doc.text(lines, x, at, { lineHeightFactor: 1.3, align });
    return lines.length * size * 0.3528 * 1.3;
  }
  const rule = (at, colour = INK, w = 0.4) => doc.setDrawColor(...colour).setLineWidth(w).line(M, at, W - M, at);

  const p = progress(home, photos);
  const late = home.kind === "later";
  const times = photos.map((x) => x.taken).sort();

  // ---- first page ----
  y = 30;
  y += write(late ? "Condition report" : "Move-in report", M, y, { size: 34, head: true });
  y += write(home.name, M, y, { size: 16 }) + 4;
  rule(y, INK, 0.8);
  y += 9;
  const facts = [
    ["Moved in", showDay(home.moveIn)],
    ["Photos taken", times.length ? (showDay(times[0]) === showDay(times.at(-1)) ? showDay(times[0]) : `${showDay(times[0])} to ${showDay(times.at(-1))}`) : "None"],
    ["Photos", `${photos.length} in ${p.rooms.filter((r) => r.checks.some((c) => c.photo)).length} rooms`],
    ...(home.tenant ? [["Tenant", home.tenant]] : []),
    ...(home.owner ? [["Owner", home.owner]] : []),
  ];
  for (const [k, v] of facts) {
    write(k, M, y, { colour: SOFT });
    y += Math.max(6.5, write(v, M + 38, y) + 1.5);
  }
  if (late) y += 2 + write("This report was started after moving in. It shows the home on the photo dates, not on the move-in day.", M, y + 2, { colour: RED });
  y += 8;

  y += write(p.problems.length ? `${p.problems.length} ${p.problems.length === 1 ? "problem" : "problems"} already here` : "No problems were found", M, y, { size: 19, head: true }) + 2;
  for (const { room: r, check } of p.problems) {
    const a = answer(r, check);
    const text = [`${r.name}, ${CHECKS[check].name.toLowerCase()}`, a.kinds.join(", "), a.note.trim()].filter(Boolean).join(": ");
    room(14);
    doc.setFillColor(...RED).circle(M + 1.2, y - 1.2, 0.9, "F");
    y += write(text, M + 5, y) + 2;
  }

  // Both names on the same page as the list of problems.
  room(62);
  y += 6;
  y += write("Signatures", M, y, { size: 15, head: true });
  y += write("Signing means you have seen this report and agree that it shows the home on the photo dates.", M, y, { colour: SOFT }) + 20;
  for (const [i, who] of ["Tenant", "Owner"].entries()) {
    const x = M + i * 92;
    doc.setDrawColor(...INK).setLineWidth(0.3).line(x, y, x + 82, y);
    write(`${who}: name, signature and date`, x, y + 5.5, { size: 9, colour: SOFT, width: 82 });
  }

  // ---- rooms ----
  let n = 0;
  for (const { room: r, checks } of p.rooms) {
    const shown = checks.filter((c) => c.photo || c.state);
    if (!shown.length) continue;
    doc.addPage();
    y = M + 8;
    y += write(r.name, M, y, { size: 24, head: true }) - 2;
    rule(y, INK, 0.8);
    y += 9;
    // A check with one photo takes half the width, so two fit side by side.
    const half = (W - 2 * M - 8) / 2;
    const blocks = shown.map((c) => ({ c, a: answer(r, c.id), pics: photos.filter((x) => x.room === r.id && x.check === c.id) }));
    while (blocks.length) {
      const row = [blocks.shift()];
      if (row[0].pics.length < 2 && blocks[0]?.pics.length < 2) row.push(blocks.shift());
      for (const b of row) {
        b.small = [];
        for (const pic of b.pics) {
          say(`Adding photo ${++n} of ${photos.length}`);
          const pic2 = await shrink(pic.blob);
          b.small.push({ pic, ...pic2, h: Math.min(58, half / pic2.ratio) });
        }
      }
      const wide = row.length === 1 && row[0].pics.length > 1;
      room(16 + Math.max(0, ...row.flatMap((b) => b.small.slice(0, 2).map((x) => x.h))));
      const top = y;
      const ends = row.map((b, k) => {
        const x = M + k * (half + 8);
        const width = wide ? W - 2 * M : half;
        const bad = b.a.state === "problem";
        write(CHECKS[b.c.id].name, x, top, { size: 13, head: true, width: width - 18 });
        write(bad ? "Problem" : b.a.state === "ok" ? "Fine" : "Not marked", x + width, top, { size: 10.5, colour: bad ? RED : b.a.state === "ok" ? GREEN : SOFT, align: "right", width: 30 });
        let at = top + 5.5;
        const words = [b.a.kinds.join(", "), b.a.note.trim()].filter(Boolean).join(". ");
        if (bad && words) at += write(words, x, at, { colour: RED, width }) + 0.5;
        return at;
      });
      y = Math.max(...ends); // photos in one row start at the same height
      const pictures = row.flatMap((b, k) => b.small.map((q, i) => ({ q, col: wide ? i % 2 : k })));
      for (let i = 0; i < pictures.length; i += 2) {
        const pair = pictures.slice(i, i + 2);
        const tall = Math.max(...pair.map(({ q }) => q.h));
        room(tall + 11);
        for (const { q, col } of pair) {
          const x = M + col * (half + 8);
          doc.addImage(q.data, "JPEG", x, y, q.h * q.ratio, q.h);
          write(`${showTime(q.pic.taken)}, ${q.pic.source === "camera" ? "taken in the app" : "added from the gallery"}`, x, y + q.h + 4, { size: 8.5, colour: SOFT, width: half });
        }
        y += tall + 10;
      }
      y += 5;
    }
  }

  // ---- every page ----
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    write("Times are from the phone. To check that this file was not changed, open evendoor.vercel.app/verify", M, H - 9, { size: 8, colour: SOFT, width: 150 });
    write(`${i} of ${pages}`, W - M, H - 9, { size: 8, colour: SOFT, align: "right", width: 20 });
  }
  doc.setProperties({ title: `${late ? "Condition" : "Move-in"} report, ${home.name}`, creator: "Evendoor" });
  return doc.output("blob");
}

export const pdfName = (home) => `${home.kind === "later" ? "Condition" : "Move-in"} report ${home.name.replace(/[^\p{L}\p{M}\p{N} _-]/gu, "").slice(0, 50).trim()}.pdf`;
