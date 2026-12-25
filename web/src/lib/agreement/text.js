// Turns the raw text of a PDF or photo into clean text we can search and quote from.
// Every quote is cut out of `text` by position, so it is always the agreement's own words.

const NEW_CLAUSE = /^\s*(?:\(?\d{1,2}(?:\.\d{1,2})?[.):]|\(?[a-z][.)]|\(?[ivx]{1,4}[.)]|[-•●▪])\s*\S/i;
const PAGE_NUMBER = /^\s*(?:page\s*)?[-–|]?\s*\d{1,3}\s*(?:(?:of|\/)\s*\d{1,3})?\s*[-–|]?\s*$/i;

export function tidy(pages) {
  let text = "";
  const starts = [];
  for (const page of pages) {
    const paragraphs = [];
    let open = false; // may the next line join the last paragraph?
    // "refun-\nded" → "refunded"
    for (const raw of page.normalize("NFKC").replace(/\r/g, "").replace(/([a-z])-\n\s*([a-z])/g, "$1$2").split("\n")) {
      const line = raw.replace(/\s+/g, " ").trim();
      if (!line || PAGE_NUMBER.test(line)) {
        // An empty line ends a paragraph only if the sentence is finished: photos and
        // some PDFs have empty lines in the middle of sentences.
        if (!line && open && /[.:;]$/.test(paragraphs.at(-1))) open = false;
        continue;
      }
      const heading = line.length < 60 && line === line.toUpperCase() && /[A-Z]{4}/.test(line);
      if (open && !heading && !NEW_CLAUSE.test(line)) paragraphs[paragraphs.length - 1] += ` ${line}`;
      else paragraphs.push(line);
      open = !heading;
    }
    if (!paragraphs.length) {
      starts.push(text.length);
      continue;
    }
    // A sentence that runs over the page break stays one sentence.
    const runsOn = text && !/[.:;]$/.test(text) && /^[a-z(,]/.test(paragraphs[0]);
    if (text) text += runsOn ? " " : "\n";
    starts.push(text.length);
    text += paragraphs.join("\n");
  }
  return { text, starts };
}

export const pageAt = (starts, at) => starts.findLastIndex((s) => s <= at) + 1;

// A full stop after these does not end a sentence.
const SHORT = /(?:^|[\s(/])(?:rs|re|no|nos|mr|mrs|ms|smt|sh|shri|dr|st|vs|viz|etc|inr|sq|ft|regd|govt|approx|i\.e|e\.g|[a-z]|\(?\d{1,2}(?:\.\d{1,2})?)$/i;

export function sentences(text) {
  const out = [];
  let from = 0;
  const add = (to) => {
    const piece = text.slice(from, to);
    const lead = piece.length - piece.trimStart().length;
    if (piece.trim()) out.push({ start: from + lead, end: from + piece.trimEnd().length });
    from = to;
  };
  for (const m of text.matchAll(/\n|[.;]+(?=\s)/g)) {
    if (m[0] === "\n") add(m.index);
    else if (m[0][0] === ";" || (/^\s+["“'(]?[A-Z0-9]/.test(text.slice(m.index + m[0].length)) && !SHORT.test(text.slice(from, m.index)))) add(m.index + m[0].length);
  }
  add(text.length);
  return out;
}

// A short piece of a long sentence, around the important words. Cut at word ends.
export function excerpt(text, start, end, at, max = 300) {
  if (end - start <= max) return text.slice(start, end);
  let a = Math.max(start, Math.min(at - max / 2, end - max));
  let b = Math.min(end, a + max);
  if (a > start) a = text.indexOf(" ", a) + 1;
  if (b < end) b = text.lastIndexOf(" ", b);
  return `${a > start ? "… " : ""}${text.slice(a, b)}${b < end ? " …" : ""}`;
}
