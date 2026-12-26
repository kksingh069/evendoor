// Makes the settlement: the deposit, every accepted cut, what comes back, and how it was agreed.
import { rupees } from "../money";
import { itemName } from "./checklist";
import { showDay, showTime } from "./dates";
import { GREEN, INK, M, SOFT, W, fileName, newPdf } from "./pdfPage";

const sum = (cuts) => cuts.reduce((n, c) => n + c.amount, 0);
const many = (n) => `${n} ${n === 1 ? "cut" : "cuts"}`;

// One line for each step, from the history nobody can change.
function storyOf(s) {
  return s.history.map(({ by, at, cuts }) => {
    const yes = cuts.filter((c) => c.reply?.accept);
    let what = `the tenant accepted ${many(yes.length)} of ${cuts.length}`;
    if (by === "landlord") what = cuts.length ? `${s.name} asked for ${many(cuts.length)}, ${rupees(sum(cuts))} in all` : `${s.name} asked for no cuts`;
    return `${showTime(at)}: ${what}`;
  });
}

export async function makeSettlementPdf(home, moveOutPdf) {
  const page = await newPdf();
  const { doc, room, write, rule } = page;
  const s = home.settlement;
  const down = (h) => { page.y += h; };
  const amount = (n, size = 10.5, colour = INK) => write(n < 0 ? `\u2013 ${rupees(-n)}` : rupees(n), W - M, page.y, { size, colour, align: "right", width: 50 });

  page.y = 30;
  down(write("Deposit settlement", M, page.y, { size: 34, head: true }));
  down(write(home.name, M, page.y, { size: 16 }) + 4);
  rule(page.y, INK, 0.8);
  down(9);
  const facts = [
    ["Moved in", showDay(home.moveIn)],
    ["Moved out", showDay(home.moveOut.day)],
    ...(home.tenant ? [["Tenant", home.tenant]] : []),
    ["Landlord", `${s.name} (name written through the private link)`],
    ["Settled", showTime(s.settled)],
  ];
  for (const [k, v] of facts) {
    write(k, M, page.y, { colour: SOFT });
    down(Math.max(6.5, write(v, M + 38, page.y) + 1.5));
  }

  down(8);
  write("Deposit", M, page.y, { size: 13 });
  amount(s.deposit, 13);
  down(8);
  for (const c of s.cuts) {
    room(16);
    amount(-c.amount);
    down(write(c.why, M, page.y, { width: 130 }));
    const about = [c.item && itemName(home.rooms, c.item), c.bills.length ? "Bill shown" : "No bill shown"].filter(Boolean).join(". ");
    down(write(about, M, page.y, { size: 9, colour: SOFT, width: 130 }) + 3);
  }
  if (!s.cuts.length) down(write("No cuts.", M, page.y, { colour: SOFT }) + 3);
  room(30);
  rule(page.y, INK, 0.8);
  down(9);
  write("Comes back to the tenant", M, page.y, { size: 15, head: true });
  amount(s.sums.refund, 18, GREEN);
  down(5);
  rule(page.y, INK, 0.3);
  rule(page.y + 1, INK, 0.3);
  down(12);

  room(20 + s.history.length * 6);
  down(write("How it was agreed", M, page.y, { size: 13, head: true }) + 1);
  for (const line of storyOf(s)) down(write(line, M, page.y, { size: 9.5 }) + 0.5);
  if (moveOutPdf?.sealedAt) down(3 + write(`Based on ${moveOutPdf.name}, dated ${showTime(moveOutPdf.sealedAt)}. Fingerprint ${moveOutPdf.sha}`, M, page.y + 3, { size: 9, colour: SOFT }));

  room(50);
  down(8);
  down(write("Signatures", M, page.y, { size: 15, head: true }) + 20);
  for (const [i, who] of ["Tenant", "Owner"].entries()) {
    const x = M + i * 92;
    doc.setDrawColor(...INK).setLineWidth(0.3).line(x, page.y, x + 82, page.y);
    write(`${who}: name, signature and date`, x, page.y + 5.5, { size: 9, colour: SOFT, width: 82 });
  }
  return page.finish(`Deposit settlement, ${home.name}`);
}

export const settlementPdfName = (home) => fileName("Settlement", home);
