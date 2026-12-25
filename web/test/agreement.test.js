// The checker against twelve invented agreements, then against single lines.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkAgreement } from "../src/lib/agreement/rules.js";
import { makeMessage } from "../src/lib/agreement/message.js";
import { SAMPLE } from "../src/lib/agreement/sample.js";

const load = (name) => readFileSync(new URL(`./agreements/${name}.txt`, import.meta.url), "utf8");
const levels = (r) => Object.fromEntries(r.findings.map((f) => [f.id, f.level]));
const get = (r, id) => r.findings.find((f) => f.id === id);

// name, words that must be inside the quote, amount in the title
const PAINTING = [
  ["01-bengaluru-one-month", "towards painting charges", "one month's rent"],
  ["02-noida-numbered-that", "bear the cost of painting, whitewash and cleaning", null],
  ["03-buried-in-refund-line", "white washing and painting expenses", null],
  ["04-fixed-amount", "Rs.12,000/- as painting charges", "₹12,000"],
  ["05-handover-condition", "same freshly painted condition", null],
  ["06-parties-turned-round", "get the house painted at his own expense", "half a month's rent"],
  ["07-photo-mistakes", "palnting of the house", null],
  ["08-lockin-rest-of-rent", "re-painting equal to 1 month rent", "one month's rent"],
  ["09-default-then-deduct", "paint", null],
  ["10-two-lines-one-harmless", "cost of repainting the flat", "₹25,000"],
];

for (const [name, words, amount] of PAINTING) {
  test(`painting clause found and quoted: ${name}`, () => {
    const r = checkAgreement([load(name)]);
    const f = get(r, "painting");
    assert.equal(f?.level, "risk");
    assert.ok(f.quote.includes(words), f.quote);
    assert.ok(amount ? f.title.includes(amount) : f.title.includes("no limit"), f.title);
  });
}

test("every quote is the agreement's own words, at the marked place", () => {
  for (const [name] of PAINTING) {
    const r = checkAgreement([load(name)]);
    for (const f of r.findings.filter((x) => x.quote)) {
      const line = r.text.slice(f.start, f.end);
      assert.ok(line.includes(f.quote.replace(/^… | …$/g, "")), `${name}: ${f.quote}`);
    }
  }
});

test("a fair agreement gets no warnings", () => {
  const r = checkAgreement([load("11-fair-owner-pays")]);
  assert.deepEqual(levels(r), { painting: "good", refundTime: "good", wear: "good" });
});

test("no paint in the agreement, no painting warning; missing things are listed", () => {
  const r = checkAgreement([load("12-no-paint-word")]);
  assert.deepEqual(levels(r), { refundTime: "missing", notice: "missing", wear: "missing", list: "missing" });
});

test("the other risky lines", () => {
  const all = Object.fromEntries(PAINTING.map(([n]) => [n.slice(0, 2), levels(checkAgreement([load(n)]))]));
  assert.deepEqual(all["01"], { painting: "risk", refundTime: "good", wear: "good", list: "missing" });
  assert.deepEqual(all["02"], { painting: "risk", forfeit: "risk", ownerDecides: "risk", refundTime: "risk", lockIn: "risk", wear: "missing", list: "missing" });
  assert.deepEqual(all["03"], { painting: "risk", refundTime: "good", wear: "missing", list: "missing" });
  assert.deepEqual(all["04"], { painting: "risk", repairs: "check", lateFee: "check", refundTime: "good", wear: "missing" });
  assert.deepEqual(all["05"], { painting: "risk", nextTenant: "risk", notice: "risk", refundTime: "missing", wear: "missing", list: "missing" });
  assert.deepEqual(all["06"], { painting: "risk", refundTime: "good", wear: "good", list: "missing" });
  assert.deepEqual(all["07"], { painting: "risk", refundTime: "good", wear: "missing", list: "missing" });
  assert.deepEqual(all["08"], { painting: "risk", ownerDecides: "risk", refundTime: "risk", lockIn: "risk", rentRise: "check", wear: "missing", list: "missing" });
  assert.deepEqual(all["09"], { painting: "risk", forfeit: "risk", refundTime: "missing", lateFee: "check", wear: "missing", list: "missing" });
  assert.deepEqual(all["10"], { painting: "risk", refundTime: "good", wear: "good", list: "missing" });
});

const REST = "This rent agreement is between the owner and the tenant. The tenant shall pay the monthly rent for the said premises on time. The tenancy is for eleven months and follows this agreement between both of them.\n";
const one = (line) => checkAgreement([REST + line]);

// rule, what it should say ("-" = nothing), line
const LINES = [
  ["painting","risk","Painting charges of one month will be charged extra while leaving."],
  ["painting","risk","The Lessor will deduct Rs 20000/- for painting and cleaning irrespective of the duration of stay."],
  ["painting","risk","The Lessor shall refund the deposit after deducting the actual cost of painting carried out by the Lessor."],
  ["painting","risk","The house should be painted by the tenant while vacating."],
  ["painting","risk","Tenant to repaint the flat with Asian Paints before handover."],
  ["painting","risk","Security deposit will be returned less one month rent for painting."],
  ["painting","risk","The Lessee shall not claim refund of painting charges which will be deducted by the Lessor."],
  ["painting","risk","The painting of the premises at the time of vacating will be the responsibility of the Lessee."],
  ["painting","risk","Owner will take 1 month rent for painting."],
  ["painting","risk","The licensor is entitled to retain Rs. 15,000 towards repainting."],
  ["painting","good","The Lessor has agreed that the painting charges will not be recovered from the Lessee."],
  ["painting","good","Painting expenses shall be met by the owner of the flat."],
  ["painting","-","Lessee shall not affix any posters, spoil the paint or drill holes in the walls."],
  ["painting","-","The bedroom has a framed painting that belongs to the owner."],
  ["refundTime","good","The deposit shall be refunded on or before 10 days from the date of vacating."],
  ["refundTime","risk","The security deposit will be returned after 3 months from the date of vacating."],
  ["refundTime","good","The Lessor shall return the security deposit simultaneously with the Lessee handing over possession."],
  ["refundTime","missing","The deposit is refundable without interest."],
  ["refundTime","good","The lessor agrees to refund the interest free deposit of Rs. 50,000 within a period of fifteen days from vacation of the flat by one month notice."],
  ["lockIn","-","There is no lock-in period in this agreement."],
  ["lockIn","check","This agreement has a lock-in period of 6 months for both parties."],
  ["lockIn","risk","If the tenant leaves before completion of 11 months, one month rent will be deducted from the deposit."],
  ["forfeit","-","The landlord shall not be entitled to forfeit the security deposit for any reason."],
  ["forfeit","-","If the landlord does not refund the deposit on time, the tenant may stay without rent until it is refunded."],
  ["forfeit","risk","In case of breach the security deposit shall be forfeited by the owner."],
  ["notice","risk","If rent is unpaid the owner may terminate this agreement without notice and take possession."],
  ["notice","-","Neither party shall terminate this agreement without one month notice."],
  ["notice","check","Tenant should inform 3 months before vacating by written notice."],
  ["repairs","check","All repairs, minor or major, shall be borne by the tenant."],
  ["repairs","-","Major repairs shall be done by the owner and the tenant shall inform him of the same."],
  ["repairs","-","The tenant shall be liable for any damage caused by misuse."],
  ["lateFee","check","Delay in payment of rent will attract a fine of Rs 100 per day."],
  ["lateFee","-","Rent is payable by the 5th of each month."],
  ["rentRise","check","The rent shall be hiked by 12% after 11 months."],
  ["rentRise","-","The rent will be increased by 5% every year."],
  ["wear","good","Reasonable wear & tear is excepted."],
  ["nextTenant","risk","The deposit will be returned once a new tenant is found."],
  ["ownerDecides","risk","The amount of damages shall be as assessed by the landlord and will be cut from the deposit."],
];

test("single lines, one trick each", () => {
  for (const [id, want, line] of LINES) {
    // Leaving out a notice period is reported as "missing"; here we only look at the line itself.
    const level = get(one(line), id)?.level ?? "-";
    assert.equal(id === "notice" && level === "missing" ? "-" : level, want, line);
  }
});

test("painting lines that cost the tenant nothing", () => {
  for (const line of [
    "The Tenant shall not drive nails or paint the walls without the written consent of the Owner.",
    "The flat has been newly painted and all electrical points are working.",
    "The tenant shall not make any structural changes, alter or paint the exterior.",
  ]) assert.equal(get(one(line), "painting"), undefined, line);
  for (const line of [
    "The painting charges shall be borne by the Lessor.",
    "The landlord shall not deduct any amount for painting from the deposit.",
    "No painting charges shall be deducted at the time of vacating.",
    "The Owner shall get the flat painted before handing over possession.",
  ]) assert.equal(get(one(line), "painting")?.level, "good", line);
});

test("the lock-in length is found even when the cost is in the next sentence", () => {
  assert.match(get(checkAgreement([load("02-noida-numbered-that")]), "lockIn").title, /6 months/);
  // The sample says "6 months" and then "two months' rent": the second is money, not time.
  assert.match(get(checkAgreement(SAMPLE), "lockIn").title, /6 months/);
});

test("a clause that runs over two pages is quoted whole, with the page it starts on", () => {
  const r = checkAgreement([`${REST}5. The tenant shall pay one month rent`, "towards painting charges on vacating.\n6. Next clause here."]);
  const f = get(r, "painting");
  assert.equal(f.quote, "5. The tenant shall pay one month rent towards painting charges on vacating.");
  assert.equal(r.starts.length, 2);
});

test("a very long line is shortened around the important words", () => {
  const r = one(`The deposit shall be refunded after deducting ${"electricity dues, water dues, ".repeat(20)}painting charges, ${"society dues, club dues, ".repeat(20)}and all other dues.`);
  const { quote } = get(r, "painting");
  assert.ok(quote.length < 320 && quote.includes("painting charges") && quote.startsWith("… ") && quote.endsWith(" …"));
});

test("files we can't help with are named", () => {
  assert.equal(checkAgreement(["hello"]).problem, "short");
  assert.equal(checkAgreement(["Two cups of flour, one cup of milk and a pinch of salt. ".repeat(10)]).problem, "other");
  assert.equal(checkAgreement(["यह किराया अनुबंध मकान मालिक और किरायेदार के बीच किया गया है। ".repeat(10)]).problem, "hindi");
  assert.equal(checkAgreement([""]).problem, "short");
});

test("the message asks before signing, and stays friendly after", () => {
  const { findings } = checkAgreement([load("01-bengaluru-one-month")]);
  const before = makeMessage(findings, false);
  const after = makeMessage(findings, true);
  assert.match(before, /before I sign/i);
  assert.match(before, /remove the painting charge/);
  assert.match(after, /already signed/i);
  assert.match(after, /real bill/);
  assert.ok(!before.includes("undefined") && !after.includes("undefined"));
  assert.equal(makeMessage([], false), "");
});

test("the sample agreement shows a bit of everything", () => {
  const found = new Set(checkAgreement(SAMPLE).findings.map((f) => f.level));
  assert.deepEqual([...found].sort(), ["check", "good", "missing", "risk"]);
});
