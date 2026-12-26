// Draws the letter on paper: one page in English and, if wanted, a copy in Hindi.
import { rupees } from "../money";
import { writeLetter } from "./letter";
import { INK, M, SOFT, W, fileName, newPdf } from "./pdfPage";

function draw(page, l) {
  const { doc, room, rule } = page;
  const write = (text, x, at, options) => page.write(text, x, at, { size: 11.5, ...options });
  const down = (h) => { page.y += h; };
  const para = (text, options) => { room(10 + text.length / 14); down(write(text, M, page.y, options) + 3); };
  const line = (label, amount, size = 12) => {
    room(9);
    write(amount < 0 ? `\u2013 ${rupees(-amount)}` : rupees(amount), W - M, page.y, { size, align: "right", width: 50 });
    down(write(label, M, page.y, { size, width: 125 }) + 2);
  };

  down(10);
  down(write(l.title, M, page.y, { size: 24, head: true }) + 1);
  down(write(l.date, M, page.y, { colour: SOFT }) + 3);
  for (const { label, lines } of [l.to, l.from]) {
    const top = page.y;
    write(label, M, top, { colour: SOFT, width: 30 });
    for (const x of lines) down(write(x, M + 32, page.y) + 0.5);
    down(2);
  }
  down(3);
  para(l.hello);
  l.before.forEach((p) => para(p));
  down(2);
  l.sums.forEach(([label, amount]) => line(label, amount));
  room(16);
  rule(page.y - 2, INK, 0.6);
  down(4);
  line(...l.owed, 15);
  rule(page.y - 2, INK, 0.3);
  down(6);
  if (l.open) {
    para(l.open.label, { colour: SOFT });
    l.open.lines.forEach(([label, amount]) => line(label, amount, 11));
    down(3);
  }
  para(l.ask, { size: 14 });
  l.after.forEach((p) => para(p));
  room(16);
  down(4);
  write(l.payTo, M, page.y, { size: 9, colour: SOFT, width: 80 });
  doc.setDrawColor(...INK).setLineWidth(0.3).line(M + 82, page.y + 1, W - M, page.y + 1);
  down(12);

  // The signature on the left, the papers on the right.
  room(Math.max(32, 8 + l.proof.lines.length * 9));
  const top = page.y;
  write(l.thanks, M, top);
  doc.setLineWidth(0.3).line(M, top + 17, M + 70, top + 17);
  write(l.name, M, top + 22);
  write(l.sign, M, top + 28, { size: 9, colour: SOFT });
  if (!l.proof.lines.length) return;
  down(write(l.proof.label, M + 82, top, { size: 10.5, colour: SOFT }) + 1);
  l.proof.lines.forEach((x, i) => down(write(`${i + 1}. ${x}`, M + 82, page.y, { size: 10.5 }) + 0.5));
}

export async function makeLetterPdf(home, papers, form) {
  const page = await newPdf();
  draw(page, writeLetter(home, papers, form));
  if (form.hindi) {
    page.doc.addPage();
    page.y = M;
    draw(page, writeLetter(home, papers, form, "hi"));
  }
  return page.finish(`Request to return the deposit, ${home.name}`);
}
export const letterPdfName = (home) => fileName("Deposit letter", home);
