"use client";
// The home page: one long shot, moved by scrolling.
//
// The page is very tall; the picture stays still ("sticky") while you scroll past it.
// How many screens you have scrolled decides everything: the camera, the words and the
// money. Scrolling back plays it backwards.
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import SignInLink from "@/components/SignInLink";
import { Brand } from "@/components/Brand";
import { getStats } from "@/lib/api";
import { readRupees, rupees, showRupees } from "@/lib/money";
import { load, save } from "@/lib/saved";
import { clamp, ease } from "./maths";
import { LENGTH, WORDS, cutAmount, depositAt, withProof, withoutProof } from "./story";
import s from "./walk.module.css";

const EXAMPLE = 50000;

export default function Walk({ base = "/real/" }) {
  const [typed, setTyped] = useState(EXAMPLE);
  const deposit = typed && typed >= 1000 ? typed : EXAMPLE;
  const [picked, setPicked] = useState({});
  const [stories, setStories] = useState(null); // null = not known
  const [mode, setMode] = useState("loading"); // loading → live, or plain when 3D can't run

  const track = useRef(null);
  const stage = useRef(null);
  const canvas = useRef(null);
  const counter = useRef(null);
  const live = useRef({ deposit, u: 0, lenis: null, words: [], plain: false });

  // Words and money at u screens. Changes the page directly, not through React,
  // because this runs up to 120 times a second.
  const speak = useCallback((u) => {
    if (live.current.plain) return;
    let most = 0;
    for (const el of live.current.words) {
      const [a, b, c, d] = WORDS[el.dataset.words];
      const seen = ease(u, a, b) * (1 - ease(u, c, d));
      most = Math.max(most, seen);
      el.style.opacity = seen;
      el.style.visibility = seen > 0.01 ? "visible" : "hidden";
      const gap = Math.min(b - a, 0.5) * 0.22; // lines come up one after another
      [...el.children].forEach((line, i) => {
        const k = ease(u, a + gap * i, b + gap * i);
        line.style.translate = `0 ${((1 - k) * 26 - ease(u, c, d) * 26).toFixed(2)}px`;
        line.style.opacity = k;
      });
    }
    const whole = live.current.deposit;
    const left = depositAt(u, whole);
    if (counter.current) {
      counter.current.textContent = rupees(left);
      counter.current.dataset.cut = left < whole - 1 ? "yes" : "no";
    }
    stage.current.style.setProperty("--shade", (ease(u, 14.2, 15.2) * (1 - ease(u, 26.3, 27))).toFixed(3));
    stage.current.style.setProperty("--say", most.toFixed(3));
    stage.current.style.setProperty("--money", ease(u, 1.9, 2.4).toFixed(3));
  }, []);

  useEffect(() => {
    live.current.words = [...stage.current.querySelectorAll("[data-words]")];
    const before = load("ed-deposit");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- storage exists only in the browser
    if (before) setTyped(before);
    getStats().then((d) => setStories(d.total)).catch(() => {});
  }, []);

  useEffect(() => {
    live.current.deposit = deposit;
    speak(live.current.u);
  }, [deposit, speak]);

  useEffect(() => {
    const me = live.current;
    let scene = null;
    let frame = 0;
    let gone = false;
    let shown = -1;
    let dirty = true;
    let last = 0;
    let sway = [0, 0];
    const aim = [0, 0];
    const cleanups = [];
    const on = (target, type, fn, opts) => {
      target.addEventListener(type, fn, opts);
      cleanups.push(() => target.removeEventListener(type, fn, opts));
    };
    const plain = () => {
      if (gone) return;
      cancelAnimationFrame(frame);
      me.lenis?.destroy();
      me.lenis = null;
      me.plain = true;
      setMode("plain");
    };
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      plain();
      return;
    }
    const where = () => {
      const box = track.current.getBoundingClientRect();
      return clamp(-box.top / (box.height - innerHeight)) * LENGTH;
    };
    const tick = (time) => {
      if (gone) return;
      frame = requestAnimationFrame(tick);
      me.lenis?.raf(time);
      const dt = Math.min(0.05, (time - last) / 1000 || 0.016);
      last = time;
      // Glide towards the scroll position. This is what makes it feel like film.
      const goal = where();
      let u = me.u + (goal - me.u) * (1 - Math.exp(-dt * 8.5));
      if (Math.abs(goal - u) < 0.0006) u = goal;
      const next = sway.map((v, i) => v + (aim[i] - v) * (1 - Math.exp(-dt * 3.6)));
      const moved = Math.abs(next[0] - sway[0]) + Math.abs(next[1] - sway[1]) > 0.0006;
      sway = next;
      if (u === shown && !moved && !dirty) return; // nothing changed: draw nothing
      dirty = false;
      shown = me.u = u;
      scene.draw(u, sway);
      speak(u);
    };

    (async () => {
      try {
        const [{ loadWalk }, { default: Lenis }] = await Promise.all([import("./walkScene"), import("lenis"), document.fonts.ready]);
        if (gone) return;
        const font = getComputedStyle(document.documentElement).getPropertyValue("--font-rozha") || "sans-serif";
        scene = await loadWalk(canvas.current, { base, font, onReady: () => (dirty = true) });
        if (gone) return scene.dispose();
        const fit = () => {
          scene.resize(canvas.current.clientWidth, canvas.current.clientHeight, devicePixelRatio);
          dirty = true;
        };
        fit();
        const watch = new ResizeObserver(fit);
        watch.observe(canvas.current);
        cleanups.push(() => watch.disconnect());
        on(canvas.current, "webglcontextlost", (e) => {
          e.preventDefault();
          plain();
        });
        on(window, "pointermove", (e) => {
          if (e.pointerType !== "mouse") return;
          aim[0] = (e.clientX / innerWidth) * 2 - 1;
          aim[1] = (e.clientY / innerHeight) * 2 - 1;
        }, { passive: true });
        // Phones already scroll smoothly by themselves.
        if (!matchMedia("(pointer: coarse)").matches) me.lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 0.9 });
        me.u = where();
        setMode("live");
        frame = requestAnimationFrame(tick);
      } catch (err) {
        console.warn("3D is not available here, showing the plain version.", err);
        plain();
      }
    })();
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      cleanups.forEach((fn) => fn());
      me.lenis?.destroy();
      me.lenis = null;
      scene?.dispose();
    };
  }, [base, speak]);

  // In the plain version every part is simply visible.
  useEffect(() => {
    if (mode !== "plain") return;
    for (const el of live.current.words) for (const x of [el, ...el.children]) x.removeAttribute("style");
  }, [mode]);

  function toEnd() {
    if (mode === "plain") return document.getElementById("end").scrollIntoView();
    const box = track.current.getBoundingClientRect();
    // A jump, not a 31-screen ride.
    const y = scrollY + box.top + box.height;
    if (live.current.lenis) live.current.lenis.scrollTo(y, { immediate: true });
    else scrollTo(0, y);
  }

  function typeDeposit(e) {
    const n = readRupees(e.target.value);
    setTyped(n);
    save("ed-deposit", n);
  }

  const words = (name) => ({ "data-words": name, className: `${s.words} ${s[name] || ""}` });
  const mark = (name) => ({ words: words(name), cut: cutAmount(deposit, name), picked: picked[name], onPick: (who) => setPicked((p) => ({ ...p, [name]: who })) });
  // Seen only in the plain version, so other visitors never download them.
  // eslint-disable-next-line @next/next/no-img-element -- fixed small files, already compressed
  const still = (file, alt) => <img className={s.still} src={`${base}${file}`} alt={alt} loading="lazy" />;

  return (
    <main className={s.page} data-mode={mode}>
      <noscript>
        <style>{`[data-words]{opacity:1!important;visibility:visible!important;position:relative!important;inset:auto!important;transform:none!important}`}</style>
      </noscript>
      <div ref={track} className={s.track} style={{ "--screens": LENGTH + 1 }}>
        <div ref={stage} className={s.stage}>
          <canvas ref={canvas} className={s.canvas} aria-hidden="true" />
          <div className={s.shade} aria-hidden="true" />
          <header className={s.top}>
            <Brand />
            <p className={s.money}>
              <span>Deposit left</span>
              <b ref={counter} data-cut="no">{rupees(deposit)}</b>
            </p>
            <SignInLink className={s.signin} />
            <button type="button" className={s.skip} onClick={toEnd}>Skip to the end</button>
          </header>

          <section {...words("open")}>
            <h1>Get your rent deposit back, fairly.</h1>
            <p>It starts with one page, one signature and one key.</p>
            <p className={s.go}>Scroll</p>
            {still("desk-small.webp", "A rent agreement, a pen and a brass key on a wooden desk")}
          </section>

          <section {...words("clause")}>
            <h2>You hand over the deposit.</h2>
            <p>The page says you get it back, minus any damage. It doesn&apos;t say what the flat looks like today.</p>
            <label className={s.field}>
              <span>How much was yours?</span>
              <span className={s.input}>
                ₹
                <input inputMode="numeric" autoComplete="off" value={showRupees(typed)} onChange={typeDeposit} />
              </span>
            </label>
          </section>

          <section {...words("key")}>
            <h2>You get a key.</h2>
            <p>Every scratch on it has a story. So does every mark on your walls.</p>
          </section>

          <section {...words("lock")}>
            <h2>This is home for eleven months.</h2>
            <p>Then you move out, and someone looks at the walls.</p>
            {still("door-lock-s.webp", "An old brass lock plate on a worn teal door")}
          </section>

          <Mark {...mark("nail")} title="A nail hole" answer="landlord" why="Small holes are normal in a lived-in home. And was it there before you?">
            {still("wall-nail-s.webp", "A nail hole with crumbled plaster and a thin crack")}
          </Mark>
          <Mark {...mark("paint")} title="Faded paint" answer="landlord" why="Paint fades by itself. A picture hung here for years. But if your agreement says you pay for painting, that line can cost you.">
            {still("wall-paint-s.webp", "A brighter rectangle on the wall where a picture used to hang")}
          </Mark>
          <Mark {...mark("hole")} title="Broken plaster" answer="tenant" why="If this happened while you lived there, it is real damage. A fair cut is fair, if there is a bill for it.">
            {still("wall-hole-s.webp", "Broken plaster with brick showing")}
          </Mark>

          <section {...words("proof")}>
            <h2>Now add proof.</h2>
            <p>This photo is from move-in day. The hole was already there, so {rupees(cutAmount(deposit, "nail"))} comes back.</p>
            {still("print.webp", "A dated photo of the same nail hole from move-in day")}
          </section>

          <section {...words("wear")}>
            <h2>Old paint is not damage.</h2>
            <p>Both sides agreed on that on day one. {rupees(cutAmount(deposit, "paint"))} comes back.</p>
          </section>

          <section {...words("end")} id="end">
            <h2>
              {rupees(withoutProof(deposit))} without proof. {rupees(withProof(deposit))} with it.
            </h2>
            <p>
              An example, not a promise. We are finding out what really happens to deposits in Delhi-NCR and Bengaluru.
              {stories ? ` ${stories} ${stories === 1 ? "person has" : "people have"} told us so far.` : ""}
            </p>
            <div className={s.ends}>
              <Link href="/app" className="button">Photograph your home</Link>
              <Link href="/survey">Tell your story</Link>
              <Link href="/agreement">Check your agreement</Link>
              <Link href="/data">See the data</Link>
            </div>
            <p className={s.small}>Free. No account needed.</p>
          </section>
          <p className={s.loading} role="status">{mode === "loading" ? "Laying out the desk" : ""}</p>
        </div>
      </div>
    </main>
  );
}

function Mark({ words, title, cut, picked, onPick, answer, why, children }) {
  return (
    <section {...words}>
      <h2>{title}</h2>
      <p className={s.cut}>−{rupees(cut)}</p>
      <fieldset>
        <legend>Who should pay?</legend>
        <div className={s.pick}>
          {[["tenant", "Tenant"], ["landlord", "Landlord"]].map(([id, label]) => (
            <button key={id} type="button" aria-pressed={picked === id} onClick={() => onPick(id)}>{label}</button>
          ))}
        </div>
      </fieldset>
      <p className={s.why} role="status">
        {picked && (
          <>
            <b>{picked === answer ? `Yes, usually the ${answer}.` : `Usually the ${answer}.`}</b> {why}
          </>
        )}
      </p>
      {children}
    </section>
  );
}
