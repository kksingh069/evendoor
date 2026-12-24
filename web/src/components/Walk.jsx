"use client";
// The home page: a flat you walk through by scrolling.
//
// The page is very tall; the picture stays still ("sticky") while you scroll past.
// How far you have scrolled (0 to 1) decides everything: the camera, the words,
// the money. Scrolling back plays it backwards.
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Brand } from "./Brand";
import PlanDrawing from "./PlanDrawing";
import { BEATS, ORDER, cutAmount, depositAt, opacityAt, withProof, withoutProof } from "./walkStory";
import { getStats } from "@/lib/api";
import { readRupees, rupees, showRupees } from "@/lib/money";
import { load, save } from "@/lib/saved";
import s from "./walk.module.css";

const EXAMPLE = 50000;

export default function Walk() {
  const [typed, setTyped] = useState(EXAMPLE);
  const deposit = typed && typed >= 1000 ? typed : EXAMPLE;
  const [guesses, setGuesses] = useState({});
  const [stories, setStories] = useState(null); // null = not known
  const [mode, setMode] = useState("loading"); // loading → 3d, or "plain" when 3D can't run

  const track = useRef(null);
  const canvas = useRef(null);
  const counter = useRef(null);
  const words = useRef({});
  const stage = useRef(null);
  const flat = useRef(null);
  const lenis = useRef(null);
  const live = useRef({ deposit, now: 0 });
  const redraw = useRef(() => {});

  // Words and money for scroll position t. Changes the page directly, not through
  // React, because this runs up to 120 times a second.
  const paint = useCallback((t) => {
    if (live.current.plain) return;
    for (const name of ORDER) {
      const el = words.current[name];
      if (!el) continue;
      const o = opacityAt(name, t);
      el.style.opacity = o;
      el.style.visibility = o > 0.02 ? "visible" : "hidden";
      // Letters widen as each scene opens, like a door.
      const [a, b] = BEATS[name];
      const open = a < 0 ? 1 : Math.min(1, Math.max(0, (t - a) / (b - a)));
      el.style.setProperty("--open", open.toFixed(3));
    }
    const left = depositAt(t, live.current.deposit);
    if (counter.current) {
      counter.current.textContent = rupees(left);
      counter.current.dataset.cut = left < live.current.deposit - 1 ? "yes" : "no";
    }
    if (stage.current) stage.current.dataset.room = t > 0.44 && t < 0.88 ? "in" : "out";
  }, []);

  // Collect the scenes' words once; the effects below use them.
  useEffect(() => {
    for (const el of stage.current.querySelectorAll("[data-scene]")) words.current[el.dataset.scene] = el;
  }, []);

  useEffect(() => {
    const before = load("ed-deposit");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- storage exists only in the browser
    if (before) setTyped(before);
    getStats().then((d) => setStories(d.total)).catch(() => {});
  }, []);

  useEffect(() => {
    live.current.deposit = deposit;
    paint(live.current.now);
  }, [deposit, paint]);

  useEffect(() => {
    flat.current?.setStories(stories ?? 0);
    redraw.current();
  }, [stories]);

  useEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    if (still.matches) {
      live.current.plain = true;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- known only in the browser
      setMode("plain");
      return;
    }
    let stop = false;
    let frame = 0;
    let last = 0;
    let shown = -1;
    let dirty = true;
    const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
    const cleanups = [];
    const goPlain = () => {
      stop = true;
      live.current.plain = true;
      lenis.current?.destroy();
      lenis.current = null;
      setMode("plain");
    };
    const on = (target, type, fn, opts) => {
      target.addEventListener(type, fn, opts);
      cleanups.push(() => target.removeEventListener(type, fn, opts));
    };

    const where = () => {
      const box = track.current.getBoundingClientRect();
      const room = box.height - innerHeight;
      return room > 0 ? Math.min(1, Math.max(0, -box.top / room)) : 0;
    };

    function tick(time) {
      if (stop) return;
      frame = requestAnimationFrame(tick);
      lenis.current?.raf(time);
      const dt = Math.min(0.05, (time - last) / 1000 || 0.016);
      last = time;
      // Glide towards the scroll position. This is what makes it feel like film.
      const goal = where();
      const glide = 1 - Math.exp(-dt * 7);
      let now = live.current.now + (goal - live.current.now) * glide;
      if (Math.abs(goal - now) < 0.00004) now = goal;
      mouse.sx += (mouse.x - mouse.sx) * (1 - Math.exp(-dt * 3));
      mouse.sy += (mouse.y - mouse.sy) * (1 - Math.exp(-dt * 3));
      const moving = Math.abs(mouse.x - mouse.sx) + Math.abs(mouse.y - mouse.sy) > 0.002;
      if (now === shown && !moving && !dirty) return; // nothing changed: draw nothing
      dirty = false;
      shown = now;
      live.current.now = now;
      paint(now);
      flat.current?.draw(now, [mouse.sx, mouse.sy]);
    }

    redraw.current = () => (dirty = true);
    // Words work at once; the 3D arrives when it is ready.
    live.current.now = where();
    frame = requestAnimationFrame(tick);

    (async () => {
      try {
        const [{ createFlat }, { default: Lenis }] = await Promise.all([import("@/scene/flat"), import("lenis"), document.fonts.ready]);
        if (stop) return;
        const css = getComputedStyle(document.documentElement);
        const touch = matchMedia("(pointer: coarse)").matches;
        const made = createFlat(canvas.current, {
          font: css.getPropertyValue("--font-anek") || "sans-serif",
          bodyFont: css.getPropertyValue("--font-mukta") || "sans-serif",
          light: touch || (navigator.hardwareConcurrency || 8) <= 4,
        });
        flat.current = made;
        const fit = () => {
          const { clientWidth: w, clientHeight: h } = canvas.current.parentElement;
          made.resize(w, h, devicePixelRatio);
          dirty = true;
        };
        fit();
        const watch = new ResizeObserver(fit);
        watch.observe(canvas.current.parentElement);
        cleanups.push(() => watch.disconnect());
        on(canvas.current, "webglcontextlost", (e) => {
          e.preventDefault();
          goPlain();
        });
        // Phones already scroll smoothly by themselves.
        if (!touch) lenis.current = new Lenis({ lerp: 0.11, wheelMultiplier: 0.9 });
        if (matchMedia("(hover: hover)").matches) {
          on(window, "pointermove", (e) => {
            mouse.x = (e.clientX / innerWidth) * 2 - 1;
            mouse.y = (e.clientY / innerHeight) * 2 - 1;
          }, { passive: true });
        }
        made.draw(live.current.now);
        setMode("3d");
      } catch (err) {
        console.warn("3D is not available here, showing the plain version.", err);
        if (!stop) goPlain();
      }
    })();

    return () => {
      stop = true;
      cancelAnimationFrame(frame);
      cleanups.forEach((fn) => fn());
      lenis.current?.destroy();
      lenis.current = null;
      flat.current?.dispose();
      flat.current = null;
    };
  }, [paint]);

  // In the plain version every scene is simply visible.
  useEffect(() => {
    if (mode !== "plain") return;
    for (const el of Object.values(words.current)) el?.removeAttribute("style");
  }, [mode]);

  function goTo(name) {
    if (mode === "plain") {
      words.current[name].scrollIntoView();
      return;
    }
    const [, b, c] = BEATS[name];
    const t = name === "street" ? 1 : (b + c) / 2;
    const box = track.current.getBoundingClientRect();
    const y = scrollY + box.top + t * (box.height - innerHeight);
    if (lenis.current) lenis.current.scrollTo(y, { duration: 1.6 });
    else scrollTo({ top: y, behavior: "smooth" });
  }

  function typeDeposit(e) {
    const n = readRupees(e.target.value);
    setTyped(n);
    save("ed-deposit", n);
  }

  const scene = (name) => ({ className: `${s.words} ${s[name] || ""}`, "data-scene": name });
  const guess = (name, who) => setGuesses((g) => ({ ...g, [name]: who }));

  return (
    <main className={s.page} data-mode={mode}>
      <noscript>
        <style>{`[data-scene]{opacity:1!important;visibility:visible!important;position:relative!important}`}</style>
      </noscript>
      <div ref={track} className={s.track}>
        <div ref={stage} className={s.stage} data-room="out">
          <PlanDrawing className={s.drawing} />
          <canvas ref={canvas} className={s.canvas} aria-hidden="true" />

          <header className={s.top}>
            <Brand />
            <button type="button" className={s.skip} onClick={() => goTo("street")}>Skip the walk</button>
            <p className={s.money}>
              <span>Deposit left</span>
              <b ref={counter} data-cut="no">{rupees(deposit)}</b>
            </p>
          </header>

          <section {...scene("start")}>
            <h1>Get your rent deposit back, fairly.</h1>
            <p>Walk through one flat and see where the money goes.</p>
            <label className={s.field}>
              <span>Your deposit</span>
              <span className={s.input}>
                ₹
                <input
                  inputMode="numeric"
                  autoComplete="off"
                  value={showRupees(typed)}
                  onChange={typeDeposit}
                  onKeyDown={(e) => e.key === "Enter" && goTo("plan")}
                />
              </span>
            </label>
            <button type="button" className={s.go} onClick={() => goTo("plan")}>
              Scroll to go in
              <svg viewBox="0 0 12 34" aria-hidden="true"><path d="M6 1v31M1 26l5 6 5-6" fill="none" stroke="currentColor" strokeWidth="2" /></svg>
            </button>
          </section>

          <section {...scene("plan")}>
            <h2>It starts as lines on paper.</h2>
            <p>You pay {rupees(deposit)}, and the lines become your home.</p>
          </section>

          <section {...scene("key")}>
            <h2>You get a key. Your landlord gets your deposit.</h2>
            <p>Usually, nobody writes down what the walls looked like that day.</p>
          </section>

          <section {...scene("leave")}>
            <h2>Eleven months later, you move out.</h2>
          </section>

          <Mark
            scene={scene("nails")} title="Two nail holes" cut={cutAmount(deposit, "nails")}
            picked={guesses.nails} onPick={(w) => guess("nails", w)} answer="landlord"
            why="Small holes from a picture are normal wear in a lived-in home."
          />
          <Mark
            scene={scene("paint")} title="Faded paint" cut={cutAmount(deposit, "paint")}
            picked={guesses.paint} onPick={(w) => guess("paint", w)} answer="landlord"
            why="Paint gets old by itself. But if your agreement says you pay for painting, that line can cost you."
          />
          <Mark
            scene={scene("hole")} title="A deep hole" cut={cutAmount(deposit, "hole")}
            picked={guesses.hole} onPick={(w) => guess("hole", w)} answer="tenant"
            why="This is real damage. A fair cut is fair, if there is a bill for it."
          />

          <section {...scene("proof")}>
            <h2>Now add proof.</h2>
            <p>Dated photos from move-in day, agreed by both sides. The unfair cuts come back.</p>
          </section>

          <section {...scene("street")}>
            <h2>
              {rupees(withoutProof(deposit))} without proof. {rupees(withProof(deposit))} with it.
            </h2>
            <p className={s.small}>Example amounts, not a promise.</p>
            <p>
              {stories
                ? `Each lit building is one real deposit story. ${stories} so far.`
                : "Each building will light up when someone tells a real deposit story."}
            </p>
            <div className={s.ends}>
              <Link href="/survey" className="button">Light one up</Link>
              <Link href="/data">See the data</Link>
            </div>
            <p className={s.small}>
              2 minutes, no login, no name. <Link href="/privacy">Privacy</Link>
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}

function Mark({ scene, title, cut, picked, onPick, answer, why }) {
  const right = picked === answer;
  return (
    <section {...scene}>
      <h2>{title}</h2>
      <p className={s.cut}>−{rupees(cut)}</p>
      <fieldset>
        <legend className={s.ask}>Who should pay?</legend>
        <div className={s.pick}>
          {[["tenant", "Tenant"], ["landlord", "Landlord"]].map(([id, label]) => (
            <button key={id} type="button" aria-pressed={picked === id} onClick={() => onPick(id)}>{label}</button>
          ))}
        </div>
      </fieldset>
      <p className={s.why} role="status">
        {picked && (
          <>
            <b>{right ? `Yes, usually the ${answer}.` : `Usually the ${answer}.`}</b> {why}
          </>
        )}
      </p>
    </section>
  );
}
