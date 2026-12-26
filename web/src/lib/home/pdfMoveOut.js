// Makes the move-out report: every move-in photo next to the same photo on the last day.
import { CHECKS } from "./checklist";
import { showDay, showTime } from "./dates";
import { compareHome, isAfter } from "./moveout";
import { GREEN, HALF, INK, M, RED, SOFT, W, fileName, newPdf, shrink } from "./pdfPage";

const wordsOf = ({ kinds, note }) => [kinds.join(", "), note.trim()].filter(Boolean).join(". ");
const VERDICT = { same: ["Same", GREEN], changed: ["Changed", RED] };

export async function makeMoveOutPdf(home, photos, moveInPdf, say = () => {}) {
  const page = await newPdf();
  const { doc, write, rule } = page;
  const all = compareHome(home, photos);
  const after = photos.filter(isAfter);
  const down = (h) => { page.y += h; };

  // ---- first page ----
  page.y = 30;
  down(write("Move-out report", M, page.y, { size: 34, head: true }));
  down(write(home.name, M, page.y, { size: 16 }) + 4);
  rule(page.y, INK, 0.8);
  down(9);
  const facts = [
    ["Moved in", showDay(home.moveIn)],
    ["Moving out", showDay(home.moveOut.day)],
    ["Photos", `${after.length} new, next to ${photos.length - after.length} from the first report`],
    ["Compared", `${all.done} of ${all.of} checks`],
    ...(home.tenant ? [["Tenant", home.tenant]] : []),
    ...(home.owner ? [["Owner", home.owner]] : []),
    // Ties this file to the first one, which got its date long ago.
    ...(moveInPdf?.sealedAt ? [["First report", `${moveInPdf.name}, dated ${showTime(moveInPdf.sealedAt)}. Fingerprint ${moveInPdf.sha}`]] : []),
  ];
  for (const [k, v] of facts) {
    write(k, M, page.y, { colour: SOFT });
    down(Math.max(6.5, write(v, M + 38, page.y) + 1.5));
  }
  down(8);
  const n = all.changed.length;
  const title = n ? `${n} ${n === 1 ? "thing" : "things"} changed` : all.done ? "Nothing was marked as changed" : "Nothing was marked yet";
  down(write(title, M, page.y, { size: 19, head: true }) + 2);
  for (const { room, check } of all.changed) {
    page.room(14);
    doc.setFillColor(...RED).circle(M + 1.2, page.y - 1.2, 0.9, "F");
    const text = [`${room.name}, ${CHECKS[check.id].name.toLowerCase()}`, wordsOf(check.now)].filter(Boolean).join(": ");
    down(write(text, M + 5, page.y) + 2);
  }
  page.room(62);
  down(6);
  down(write("Signatures", M, page.y, { size: 15, head: true }));
  down(write("Signing means you have seen this report. It does not mean that you accept any cut from the deposit.", M, page.y, { colour: SOFT }) + 20);
  for (const [i, who] of ["Tenant", "Owner"].entries()) {
    const x = M + i * 92;
    doc.setDrawColor(...INK).setLineWidth(0.3).line(x, page.y, x + 82, page.y);
    write(`${who}: name, signature and date`, x, page.y + 5.5, { size: 9, colour: SOFT, width: 82 });
  }

  // ---- rooms ----
  let added = 0;
  for (const { room, checks } of all.rooms) {
    if (!checks.length) continue;
    doc.addPage();
    page.y = M + 8;
    down(write(room.name, M, page.y, { size: 24, head: true }) - 2);
    rule(page.y, INK, 0.8);
    down(9);
    for (const c of checks) await writeCheck(c);
  }

  async function writeCheck(c) {
    page.room(82); // the name and its first photos stay together
    const [verdict, colour] = VERDICT[c.now.state] ?? ["Not marked", SOFT];
    write(CHECKS[c.id].name, M, page.y, { size: 13, head: true, width: 140 });
    write(verdict, W - M, page.y, { colour, align: "right", width: 30 });
    down(5.5);
    if (c.was.state === "problem") down(write(`Already there at move-in: ${wordsOf(c.was) || "a problem"}`, M, page.y, { colour: SOFT }) + 0.5);
    if (c.now.state === "changed" && wordsOf(c.now)) down(write(wordsOf(c.now), M, page.y, { colour: RED }) + 0.5);
    for (const { before, after: now } of c.pairs) await writeRow([[before, "Move-in"], [now, "Move-out"]]);
    for (let i = 0; i < c.extra.length; i += 2) await writeRow(c.extra.slice(i, i + 2).map((p) => [p, "New at move-out"]));
    down(5);
  }

  // Two photos in one row, with the time under each.
  async function writeRow(row) {
    const pictures = [];
    for (const [photo, words] of row) {
      if (photo) say(`Adding photo ${++added} of ${photos.length}`);
      const small = photo && (await shrink(photo.blob));
      pictures.push({ photo, words, small, h: small ? Math.min(58, HALF / small.ratio) : 0 });
    }
    const tall = Math.max(...pictures.map((p) => p.h));
    page.room(tall + 11);
    for (const [i, { photo, words, small, h }] of pictures.entries()) {
      const x = M + i * (HALF + 8);
      if (!photo) {
        write("No move-out photo", x, page.y + 6, { colour: SOFT, width: HALF });
        continue;
      }
      doc.addImage(small.data, "JPEG", x, page.y, h * small.ratio, h);
      const from = photo.source === "camera" ? "taken in the app" : "added from the gallery";
      write(`${words}: ${showTime(photo.taken)}, ${from}`, x, page.y + h + 4, { size: 8.5, colour: SOFT, width: HALF });
    }
    down(tall + 10);
  }

  return page.finish(`Move-out report, ${home.name}`);
}

export const moveOutPdfName = (home) => fileName("Move-out report", home);
