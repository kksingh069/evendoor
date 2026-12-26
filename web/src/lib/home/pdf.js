// Makes the move-in report PDF on the phone. Works without internet.
import { CHECKS, answer, progress } from "./checklist";
import { showDay, showTime } from "./dates";
import { GREEN, INK, M, RED, SOFT, W, HALF, fileName, newPdf, shrink } from "./pdfPage";

export async function makePdf(home, photos, say = () => {}) {
  const page = await newPdf();
  const { doc, room, write, rule } = page;
  const p = progress(home, photos);
  const late = home.kind === "later";
  const times = photos.map((x) => x.taken).sort();

  // ---- first page ----
  page.y = 30;
  page.y += write(late ? "Condition report" : "Move-in report", M, page.y, { size: 34, head: true });
  page.y += write(home.name, M, page.y, { size: 16 }) + 4;
  rule(page.y, INK, 0.8);
  page.y += 9;
  const facts = [
    ["Moved in", showDay(home.moveIn)],
    ["Photos taken", times.length ? (showDay(times[0]) === showDay(times.at(-1)) ? showDay(times[0]) : `${showDay(times[0])} to ${showDay(times.at(-1))}`) : "None"],
    ["Photos", `${photos.length} in ${p.rooms.filter((r) => r.checks.some((c) => c.photo)).length} rooms`],
    ...(home.tenant ? [["Tenant", home.tenant]] : []),
    ...(home.owner ? [["Owner", home.owner]] : []),
  ];
  for (const [k, v] of facts) {
    write(k, M, page.y, { colour: SOFT });
    page.y += Math.max(6.5, write(v, M + 38, page.y) + 1.5);
  }
  if (late) page.y += 2 + write("This report was started after moving in. It shows the home on the photo dates, not on the move-in day.", M, page.y + 2, { colour: RED });
  page.y += 8;

  page.y += write(p.problems.length ? `${p.problems.length} ${p.problems.length === 1 ? "problem" : "problems"} already here` : "No problems were found", M, page.y, { size: 19, head: true }) + 2;
  for (const { room: r, check } of p.problems) {
    const a = answer(r, check);
    const text = [`${r.name}, ${CHECKS[check].name.toLowerCase()}`, a.kinds.join(", "), a.note.trim()].filter(Boolean).join(": ");
    room(14);
    doc.setFillColor(...RED).circle(M + 1.2, page.y - 1.2, 0.9, "F");
    page.y += write(text, M + 5, page.y) + 2;
  }

  // Both names on the same page as the list of problems.
  room(62);
  page.y += 6;
  page.y += write("Signatures", M, page.y, { size: 15, head: true });
  page.y += write("Signing means you have seen this report and agree that it shows the home on the photo dates.", M, page.y, { colour: SOFT }) + 20;
  for (const [i, who] of ["Tenant", "Owner"].entries()) {
    const x = M + i * 92;
    doc.setDrawColor(...INK).setLineWidth(0.3).line(x, page.y, x + 82, page.y);
    write(`${who}: name, signature and date`, x, page.y + 5.5, { size: 9, colour: SOFT, width: 82 });
  }

  // ---- rooms ----
  let n = 0;
  for (const { room: r, checks } of p.rooms) {
    const shown = checks.filter((c) => c.photo || c.state);
    if (!shown.length) continue;
    doc.addPage();
    page.y = M + 8;
    page.y += write(r.name, M, page.y, { size: 24, head: true }) - 2;
    rule(page.y, INK, 0.8);
    page.y += 9;
    // A check with one photo takes half the width, so two fit side by side.
    const blocks = shown.map((c) => ({ c, a: answer(r, c.id), pics: photos.filter((x) => x.room === r.id && x.check === c.id) }));
    while (blocks.length) {
      const row = [blocks.shift()];
      if (row[0].pics.length < 2 && blocks[0]?.pics.length < 2) row.push(blocks.shift());
      for (const b of row) {
        b.small = [];
        for (const pic of b.pics) {
          say(`Adding photo ${++n} of ${photos.length}`);
          const pic2 = await shrink(pic.blob);
          b.small.push({ pic, ...pic2, h: Math.min(58, HALF / pic2.ratio) });
        }
      }
      const wide = row.length === 1 && row[0].pics.length > 1;
      room(16 + Math.max(0, ...row.flatMap((b) => b.small.slice(0, 2).map((x) => x.h))));
      const top = page.y;
      const ends = row.map((b, k) => {
        const x = M + k * (HALF + 8);
        const width = wide ? W - 2 * M : HALF;
        const bad = b.a.state === "problem";
        write(CHECKS[b.c.id].name, x, top, { size: 13, head: true, width: width - 18 });
        write(bad ? "Problem" : b.a.state === "ok" ? "Fine" : "Not marked", x + width, top, { size: 10.5, colour: bad ? RED : b.a.state === "ok" ? GREEN : SOFT, align: "right", width: 30 });
        let at = top + 5.5;
        const words = [b.a.kinds.join(", "), b.a.note.trim()].filter(Boolean).join(". ");
        if (bad && words) at += write(words, x, at, { colour: RED, width }) + 0.5;
        return at;
      });
      page.y = Math.max(...ends); // photos in one row start at the same height
      const pictures = row.flatMap((b, k) => b.small.map((q, i) => ({ q, col: wide ? i % 2 : k })));
      for (let i = 0; i < pictures.length; i += 2) {
        const pair = pictures.slice(i, i + 2);
        const tall = Math.max(...pair.map(({ q }) => q.h));
        room(tall + 11);
        for (const { q, col } of pair) {
          const x = M + col * (HALF + 8);
          doc.addImage(q.data, "JPEG", x, page.y, q.h * q.ratio, q.h);
          write(`${showTime(q.pic.taken)}, ${q.pic.source === "camera" ? "taken in the app" : "added from the gallery"}`, x, page.y + q.h + 4, { size: 8.5, colour: SOFT, width: HALF });
        }
        page.y += tall + 10;
      }
      page.y += 5;
    }
  }

  return page.finish(`${late ? "Condition" : "Move-in"} report, ${home.name}`);
}

export const pdfName = (home) => fileName(home.kind === "later" ? "Condition report" : "Move-in report", home);
