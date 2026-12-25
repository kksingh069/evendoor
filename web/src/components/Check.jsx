"use client";
// Checks a rent agreement on the visitor's own device: read the file, find the lines,
// show them on the page, and write a message to the landlord.
import { useEffect, useMemo, useRef, useState } from "react";
import { checkAgreement } from "@/lib/agreement/rules";
import { makeMessage } from "@/lib/agreement/message";
import { SAMPLE } from "@/lib/agreement/sample";
import s from "./check.module.css";

const LEVEL = {
  risk: "Ask to change",
  check: "Read closely",
  missing: "Not written",
  good: "Protects you",
};
const PROBLEM = {
  hindi: "This looks like a Hindi agreement. We can read only English ones for now.",
  short: "We found very few words. If it is a photo, take it from straight above, in good light, with the page filling the picture.",
  other: "This doesn't look like a rent agreement. Please check that you chose the right file.",
};

export default function Check() {
  const [state, setState] = useState({ step: "start" });
  const [error, setError] = useState(null);
  const run = useRef(0); // a cancelled reading must not come back later
  const heading = useRef(null);

  useEffect(() => {
    if (state.step === "start") return;
    heading.current?.focus({ preventScroll: true });
    scrollTo({ top: 0 });
  }, [state.step]);

  function finish(pages, extra = {}) {
    const result = checkAgreement(pages);
    if (result.problem) {
      setState({ step: "start" });
      setError(PROBLEM[result.problem]);
    } else setState({ step: "result", result, ...extra });
  }

  async function read(files) {
    if (!files.length) return;
    const me = ++run.current;
    setError(null);
    setState({ step: "reading", words: "Opening the file" });
    try {
      const { readFiles } = await import("@/lib/agreement/read");
      const { pages, sure } = await readFiles(files, (words, part) => me === run.current && setState({ step: "reading", words, part }));
      if (me === run.current) finish(pages, { sure });
    } catch (err) {
      if (me !== run.current) return;
      setState({ step: "start" });
      if (!err.isReadError) console.error(err);
      setError(err.isReadError ? err.message : "Something went wrong while reading. Please try again, or paste the words instead.");
    }
  }
  function restart() {
    run.current++;
    setError(null);
    setState({ step: "start" });
  }

  if (state.step === "reading") return <Reading {...state} heading={heading} onStop={restart} />;
  if (state.step === "result") return <Result {...state} heading={heading} onRestart={restart} />;
  return <Start error={error} onFiles={read} onText={(t) => { setError(null); finish([t]); }} onSample={() => { setError(null); finish(SAMPLE, { sample: true }); }} />;
}

function Start({ error, onFiles, onText, onSample }) {
  const [over, setOver] = useState(false);
  const [pasting, setPasting] = useState(false);
  const [text, setText] = useState("");
  return (
    <main
      className={s.start}
      data-over={over}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={(e) => e.currentTarget.contains(e.relatedTarget) || setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); onFiles([...e.dataTransfer.files]); }}
    >
      <div>
        <h1>One line in your agreement can cost a month&apos;s rent</h1>
        <p className={s.lead}>Find it before you sign. Choose your rent agreement and see the lines that can eat your deposit, in simple words.</p>
        {pasting ? (
          <form className={s.paste} onSubmit={(e) => { e.preventDefault(); onText(text); }}>
            <label htmlFor="words">Paste the words of your agreement</label>
            <textarea id="words" rows={9} value={text} autoFocus onChange={(e) => setText(e.target.value)} />
            <div className={s.row}>
              <button className="button" disabled={!text.trim()}>Check these words</button>
              <button type="button" className={s.link} onClick={() => setPasting(false)}>Use a file instead</button>
            </div>
          </form>
        ) : (
          <>
            <div className={s.row}>
              <label className={`button ${s.pick}`}>
                Choose PDF or photos
                <input type="file" accept="application/pdf,image/*,.pdf" multiple onChange={(e) => { onFiles([...e.target.files]); e.target.value = ""; }} />
              </label>
              <button type="button" className={s.link} onClick={onSample}>Try it on a sample</button>
              <button type="button" className={s.link} onClick={() => setPasting(true)}>Paste the words</button>
            </div>
            <p className={s.hint}>English only for now. For photos, choose all pages together, in order.</p>
          </>
        )}
        <p className={s.error} role="alert">{error}</p>
        <div className={s.promise}>
          <h2>Your agreement stays on your device</h2>
          <p>It is read inside this browser. It is never uploaded, saved or seen by us.</p>
        </div>
      </div>
      <figure className={s.example} aria-label="An example of a line we find">
        <p>5. The Tenant shall keep the flat clean and pay electricity bills on time.</p>
        <p>6. At the time of vacating, <mark>one month&apos;s rent shall be deducted from the security deposit towards painting</mark> charges.</p>
        <p>7. Either party may end this agreement with one month&apos;s notice.</p>
        <figcaption>On a rent of ₹25,000, line 6 costs ₹25,000.</figcaption>
      </figure>
    </main>
  );
}

function Reading({ words, part, heading, onStop }) {
  return (
    <main className={s.reading}>
      <h1 ref={heading} tabIndex={-1}>Reading your agreement</h1>
      <p role="status">{words}</p>
      <div className={s.progress} data-unknown={part == null}><i style={{ width: part == null ? undefined : `${Math.max(3, part * 100)}%` }} /></div>
      <p className={s.hint}>A photo can take up to half a minute a page. Please keep this tab open.</p>
      <button type="button" className={s.link} onClick={onStop}>Stop</button>
    </main>
  );
}

function Result({ result, sure, sample, heading, onRestart }) {
  const { text, findings } = result;
  const [signed, setSigned] = useState(false);
  const [off, setOff] = useState([]); // points the person left out of the message
  const [active, setActive] = useState(null);
  const paper = useRef(null);

  const numbered = useMemo(() => findings.map((f, i) => ({ ...f, n: i + 1 })), [findings]);
  const count = (level) => findings.filter((f) => f.level === level).length;
  const risks = count("risk");
  const toFix = numbered.filter((f) => f.level !== "good");

  function go(id, to) {
    setActive(id);
    to?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    to?.focus({ preventScroll: true });
  }
  const toPaper = (id) => go(id, paper.current.querySelector(`[data-ids~="${id}"]`));
  const toNote = (id) => go(id, document.getElementById(`note-${id}`));

  return (
    <main className={s.result}>
      <div className={s.top}>
        <h1 ref={heading} tabIndex={-1}>
          {risks ? `${risks} ${risks === 1 ? "thing" : "things"} to ${signed ? "settle with the owner" : "change before you sign"}` : "No costly line found"}
        </h1>
        <p className={s.lead}>
          {sample && "This is an invented sample. "}
          {risks
            ? "Each one is quoted from the agreement, so you can check it yourself."
            : "We look for 13 common problems. Something unusual can still be there, so please read the whole agreement once."}
        </p>
        {sure != null && (
          <p className={s.warn}>
            {sure < 65 ? "The photo was hard to read, so we may have missed lines. A clearer photo will help." : "This was read from a picture, so a few letters may be wrong. Compare each quote with your paper."}
          </p>
        )}
        <button type="button" className={s.link} onClick={onRestart}>Check another agreement</button>
      </div>

      <div className={s.columns}>
        <ol className={s.notes}>
          {numbered.map((f) => (
            <li key={f.id} id={`note-${f.id}`} tabIndex={-1} data-level={f.level} data-active={active === f.id}>
              <p className={s.level}><b>{f.n}</b> {LEVEL[f.level]}</p>
              <h2>{f.title}</h2>
              {f.quote && (
                <button type="button" className={s.quote} onClick={() => toPaper(f.id)}>
                  <q>{f.quote}</q>
                  <span>Page {f.page}. Show it on the paper</span>
                </button>
              )}
              <p>{f.why}</p>
              {f.level !== "good" && <p className={s.ask}><b>Say:</b> {signed ? f.signed : f.ask}</p>}
            </li>
          ))}
        </ol>
        <Paper text={text} findings={numbered} active={active} onPick={toNote} box={paper} />
      </div>

      {toFix.length > 0 && <Message points={toFix} off={off} setOff={setOff} signed={signed} setSigned={setSigned} />}
      <p className={s.legal}>
        This explains common clauses. It is not legal advice, and it can miss things. On who pays for faded paint, see{" "}
        <a href="https://businesstoday.in/latest/trends/story/can-landlords-cut-security-deposits-for-repainting-routine-cleaning-what-tenants-should-know-547176-2026-08-07">Business Today, August 2026</a>.
        For a large amount or a dispute, please talk to a lawyer.
      </p>
    </main>
  );
}

// The agreement's own words, with the lines we found underlined and numbered.
function Paper({ text, findings, active, onPick, box }) {
  const parts = useMemo(() => {
    const lines = new Map();
    for (const f of findings) {
      if (f.start == null) continue;
      if (!lines.has(f.start)) lines.set(f.start, { start: f.start, end: f.end, all: [] });
      lines.get(f.start).all.push(f);
    }
    const out = [];
    let at = 0;
    for (const l of [...lines.values()].sort((a, b) => a.start - b.start)) {
      out.push({ text: text.slice(at, l.start) }, { text: text.slice(l.start, l.end), all: l.all });
      at = l.end;
    }
    return [...out, { text: text.slice(at) }];
  }, [text, findings]);

  return (
    <section className={s.paper} aria-label="Your agreement">
      <div ref={box} tabIndex={0} role="group" aria-label="The words of the agreement">
        {parts.map((p, i) =>
          p.all ? (
            <mark key={i} tabIndex={-1} data-ids={p.all.map((f) => f.id).join(" ")} data-level={p.all[0].level} data-active={p.all.some((f) => f.id === active)} onClick={() => onPick(p.all[0].id)}>
              {p.all.map((f) => <sup key={f.id}>{f.n}</sup>)}
              {p.text}
            </mark>
          ) : (
            <span key={i}>{p.text}</span>
          ))}
      </div>
    </section>
  );
}

function Message({ points, off, setOff, signed, setSigned }) {
  const made = makeMessage(points.filter((f) => !off.includes(f.id)), signed);
  const [edit, setEdit] = useState({ from: made, text: made });
  const [copied, setCopied] = useState(false);
  // Changing the choices writes a fresh message; typing keeps the person's own words.
  const text = edit.from === made ? edit.text : made;

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      document.getElementById("message").select(); // copying is blocked: at least select it
    }
  }

  return (
    <section className={s.message}>
      <div>
        <h2>A message for your landlord</h2>
        <fieldset className={s.signed}>
          <legend>Have you signed already?</legend>
          {[[false, "Not yet"], [true, "Yes, signed"]].map(([v, label]) => (
            <button key={label} type="button" aria-pressed={signed === v} onClick={() => setSigned(v)}>{label}</button>
          ))}
        </fieldset>
        {signed && <p className={s.hint}>A signed line still counts, and photos may not stop that cut. A written reply from the owner can help you.</p>}
        <fieldset className={s.points}>
          <legend>What should it ask for?</legend>
          {points.map((f) => (
            <label key={f.id}>
              <input type="checkbox" checked={!off.includes(f.id)} onChange={() => setOff(off.includes(f.id) ? off.filter((x) => x !== f.id) : [...off, f.id])} />
              {f.title}
            </label>
          ))}
        </fieldset>
      </div>
      <div>
        <label htmlFor="message" className={s.hint}>You can change the words before sending.</label>
        <textarea id="message" rows={16} value={text} onChange={(e) => setEdit({ from: made, text: e.target.value })} />
        <div className={s.row}>
          <button type="button" className="button" disabled={!text} onClick={copy}>{copied ? "Copied" : "Copy message"}</button>
          {text && <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">Open in WhatsApp</a>}
        </div>
        <span className="hush" role="status">{copied ? "Message copied" : ""}</span>
      </div>
    </section>
  );
}
