"use client";
// One question at a time. A rent receipt beside it fills in as you answer, and gets
// stamped when the report is saved. Answers stay in this tab until they are sent.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ApiError, getPass, sendReport } from "@/lib/api";
import { readRupees, rupees, showRupees } from "@/lib/money";
import { load, save } from "@/lib/saved";
import { BACK, CITY, EMPTY, HOME, REASON, SEND, STEP_OF_FIELD, TIME, problemOn, stepsFor, toReport } from "@/lib/survey";
import s from "./survey.module.css";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const newId = () =>
  crypto.randomUUID?.() ??
  "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));

export default function Survey() {
  const [a, setA] = useState(EMPTY);
  const [step, setStep] = useState("city");
  const [error, setError] = useState(null);
  const [status, setStatus] = useState("asking"); // asking → sending → done
  const [years, setYears] = useState([]);
  const pass = useRef(null);
  const id = useRef(null);
  const title = useRef(null);
  const trap = useRef(null);

  useEffect(() => {
    const draft = load("ed-draft");
    const now = new Date().getFullYear();
    /* eslint-disable react-hooks/set-state-in-effect -- the draft and today's date exist only in the browser */
    setYears(Array.from({ length: 6 }, (_, i) => now - i));
    if (draft?.a) {
      setA({ ...EMPTY, ...draft.a });
      if (stepsFor(draft.a).includes(draft.step)) setStep(draft.step);
    } else {
      const deposit = load("ed-deposit");
      if (deposit) setA((x) => ({ ...x, deposit }));
    }
    /* eslint-enable react-hooks/set-state-in-effect */
    id.current = draft?.id || newId();
    getPass().then((r) => (pass.current = r.pass)).catch(() => {});
  }, []);

  const steps = stepsFor(a);
  const n = steps.indexOf(step);

  function keep(next, at = step) {
    setA(next);
    setError(null);
    save("ed-draft", { a: next, step: at, id: id.current });
  }
  const set = (change) => keep({ ...a, ...change });

  function show(at, message = null) {
    setStep(at);
    setError(message);
    // Screen readers hear the new question; everyone else sees it from the top.
    requestAnimationFrame(() => {
      title.current?.focus({ preventScroll: true });
      if (title.current && title.current.getBoundingClientRect().top < 0) title.current.scrollIntoView();
    });
  }

  function next(answers = a) {
    const problem = problemOn(step, answers);
    if (problem) return setError(problem);
    const all = stepsFor(answers);
    const following = all[all.indexOf(step) + 1];
    keep(answers, following ?? step);
    if (following) show(following);
    else send(answers);
  }
  // Tapping a choice answers the question and moves on.
  const choose = (change) => next({ ...a, ...change });

  async function send(answers) {
    // An earlier answer may have been changed since, so check everything once more.
    for (const at of stepsFor(answers)) {
      const problem = problemOn(at, answers);
      if (problem) return show(at, problem);
    }
    setStatus("sending");
    setError(null);
    try {
      const report = { ...toReport(answers), submissionId: id.current, website: trap.current?.value || undefined };
      if (!pass.current) {
        pass.current = (await getPass()).pass;
        await wait(6500);
      }
      try {
        await sendReport({ ...report, pass: pass.current });
      } catch (err) {
        if (!["old_pass", "bad_pass", "too_fast"].includes(err.code)) throw err;
        // The page was open for a day, or answers were very quick: get a new pass and try once more.
        if (err.code !== "too_fast") pass.current = (await getPass()).pass;
        await wait(6500);
        await sendReport({ ...report, pass: pass.current });
      }
      save("ed-draft", null);
      setStatus("done");
      requestAnimationFrame(() => title.current?.focus({ preventScroll: true }));
      scrollTo({ top: 0 });
    } catch (err) {
      setStatus("asking");
      const at = err instanceof ApiError && STEP_OF_FIELD[err.field];
      if (at) show(at, err.message);
      else setError(err.message || "Something went wrong. Please try again.");
    }
  }

  const heading = (text) => <h1 ref={title} tabIndex={-1} className={s.title}>{text}</h1>;

  return (
    <main className={s.main}>
      <div className={s.left}>
        {status === "done" ? (
          <div className={s.done}>
            {heading("Thank you. Your story counts.")}
            <p>Your report is saved without your name, phone or email. It joins the public numbers once your city has 10 reports.</p>
            <p>Signing for a new home? <Link href="/agreement">Check the agreement first</Link>. It takes a minute.</p>
            <p>Know someone who rents? Ask them too. Every answer makes the numbers fairer.</p>
            <div className={s.next}>
              <Link href="/data" className="button">See the data</Link>
              <Link href="/">Back to the walk</Link>
            </div>
          </div>
        ) : (
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              if (status === "asking") next();
            }}
          >
            <p className={s.count}>Question {n + 1} of {steps.length}</p>
            <div className={s.ticks} aria-hidden="true">
              {steps.map((x, i) => <i key={x} data-on={i <= n} />)}
            </div>

            {step === "city" && (
              <>
                {heading("Where was the home you rented?")}
                <p className={s.hint}>Think of the last home you moved out of.</p>
                <Choices options={CITY} value={a.city} onPick={(city) => set({ city })} />
                <Field label="Area (optional)" hint="Like Laxmi Nagar or HSR Layout. We keep this private for now.">
                  <input value={a.area} maxLength={40} autoComplete="off" onChange={(e) => set({ area: e.target.value })} />
                </Field>
              </>
            )}
            {step === "home" && (
              <>
                {heading("What kind of home was it?")}
                <Choices options={HOME} value={a.homeType} onPick={(homeType) => set({ homeType })} />
                <h2 className={s.sub}>Which year did you move out?</h2>
                <div className={s.years} role="group" aria-label="Year you moved out">
                  {years.map((y, i) => (
                    <button key={y} type="button" aria-pressed={a.movedOutYear === y} onClick={() => set({ movedOutYear: y })}>
                      {y}{i === years.length - 1 ? " or before" : ""}
                    </button>
                  ))}
                </div>
              </>
            )}
            {step === "money" && (
              <>
                {heading("How much did you pay?")}
                <Money label="Monthly rent" value={a.rent} onChange={(rent) => set({ rent })} />
                <Money label="Deposit" value={a.deposit} onChange={(deposit) => set({ deposit })}
                  note={a.rent >= 1000 && a.deposit ? `That is ${(a.deposit / a.rent).toFixed(1).replace(/\.0$/, "")} months of rent.` : null} />
              </>
            )}
            {step === "back" && (
              <>
                {heading(`How much of the ${rupees(a.deposit)} came back?`)}
                <Choices options={BACK} value={a.back} onPick={(back) => (back === "some" ? set({ back }) : choose({ back }))} />
                {a.back === "some" && <Money label="Amount returned" value={a.returned} onChange={(returned) => set({ returned })}
                  note={a.returned && a.returned < a.deposit ? `${rupees(a.deposit - a.returned)} was cut.` : null} />}
              </>
            )}
            {step === "reasons" && (
              <>
                {heading("What did the landlord cut money for?")}
                <p className={s.hint}>Choose all that fit.</p>
                <Choices many options={REASON} value={a.reasons}
                  onPick={(r) => {
                    const has = a.reasons.includes(r);
                    // "No reason given" can't sit beside real reasons.
                    const rest = r === "none_given" ? [] : a.reasons.filter((x) => x !== r && x !== "none_given");
                    set({ reasons: has ? a.reasons.filter((x) => x !== r) : [...rest, r] });
                  }} />
              </>
            )}
            {step === "time" && (
              <>
                {heading("How long did the refund take?")}
                <p className={s.hint}>From the day you gave back the keys.</p>
                <Choices options={TIME} value={a.refundTime} onPick={(refundTime) => choose({ refundTime })} />
              </>
            )}
            {step === "photos" && (
              <>
                {heading("Did you have photos from move-in day?")}
                <p className={s.hint}>Photos or a video that show how the home looked.</p>
                <Choices options={{ yes: "Yes", no: "No" }} value={a.hadPhotos === null ? null : a.hadPhotos ? "yes" : "no"} onPick={(v) => choose({ hadPhotos: v === "yes" })} />
              </>
            )}
            {step === "send" && (
              <>
                {heading("Next time, would you send your landlord a photo report on move-in day?")}
                <p className={s.hint}>One dated page of photos that you both agree on.</p>
                <Choices options={SEND} value={a.wouldSend} onPick={(wouldSend) => set({ wouldSend })} />
              </>
            )}

            <label className="hush" aria-hidden="true">
              Leave this empty
              <input ref={trap} name="website" tabIndex={-1} autoComplete="off" />
            </label>

            <p className={s.error} role="alert">{error}</p>
            <div className={s.next}>
              <button className="button" disabled={status === "sending"}>
                {status === "sending" ? "Sending…" : step === "send" ? "Send my report" : "Next"}
              </button>
              {n > 0 && status !== "sending" && <button type="button" className={s.back} onClick={() => show(steps[n - 1])}>Back</button>}
            </div>
            {step === "send" && <p className={s.fine}>By sending, you confirm this is about a real home you rented. <Link href="/privacy" target="_blank">What we keep</Link></p>}
          </form>
        )}
      </div>
      <Receipt a={a} done={status === "done"} />
    </main>
  );
}

function Choices({ options, value, onPick, many = false }) {
  return (
    <div className={s.choices} role="group">
      {Object.entries(options).map(([id, label]) => (
        <button key={id} type="button" aria-pressed={many ? value.includes(id) : value === id} onClick={() => onPick(id)}>{label}</button>
      ))}
    </div>
  );
}

function Field({ label, hint, children }) {
  return (
    <label className={s.field}>
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}

function Money({ label, value, onChange, note }) {
  return (
    <label className={s.field}>
      <span>{label}</span>
      <span className={s.rupee}>
        ₹
        <input inputMode="numeric" autoComplete="off" value={showRupees(value)} onChange={(e) => onChange(readRupees(e.target.value))} />
      </span>
      <small>{note ?? "\u00a0"}</small>
    </label>
  );
}

function Receipt({ a, done }) {
  const r = toReport(a);
  const settled = a.back === "all" || a.back === "none" || (a.back === "some" && a.returned);
  const rows = [
    ["Home", [a.homeType && HOME[a.homeType], a.city && CITY[a.city]].filter(Boolean).join(", ")],
    ["Monthly rent", a.rent && rupees(a.rent)],
    ["Deposit", a.deposit && rupees(a.deposit)],
    ["Returned", a.back === "waiting" ? "Waiting" : settled ? rupees(r.returned) : ""],
    ["Cut", settled && a.deposit >= r.returned ? rupees(a.deposit - r.returned) : ""],
    ["Move-in photos", a.hadPhotos === null ? "" : a.hadPhotos ? "Yes" : "No"],
  ];
  return (
    <aside className={s.receipt} data-done={done} aria-label="Your report so far">
      <h2>Deposit receipt</h2>
      <dl>
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd key={v || "empty"} data-on={Boolean(v)}>{v || ""}</dd>
          </div>
        ))}
      </dl>
      <p>No name on this receipt. We never ask for it.</p>
      {done && (
        <svg className={s.stamp} viewBox="0 0 200 200" role="img" aria-label="Saved">
          <circle cx="100" cy="100" r="92" fill="none" stroke="currentColor" strokeWidth="7" />
          <circle cx="100" cy="100" r="80" fill="none" stroke="currentColor" strokeWidth="2.5" />
          <path d="M86 32h28v36H86z" fill="none" stroke="currentColor" strokeWidth="4" /><path d="M86 32l19 6v36l-19-6z" fill="currentColor" />
          <text x="100" y="122" textAnchor="middle" fontSize="46" fontWeight="800" fill="currentColor">Saved</text>
        </svg>
      )}
    </aside>
  );
}
