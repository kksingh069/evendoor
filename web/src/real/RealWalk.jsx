"use client";
// Scroll test of the real-look walk: the desk, the promise on paper, and the key.
import { useEffect, useRef, useState } from "react";
import Lenis from "lenis";
import { Brand } from "@/components/Brand";
import { clamp, ease } from "@/scene/timeline";
import s from "./real.module.css";

// [appears, fully there, starts leaving, gone]
const WORDS = {
  open: [-1, -0.5, 0.09, 0.16],
  clause: [0.24, 0.29, 0.35, 0.4],
  key: [0.5, 0.56, 0.68, 0.73],
  end: [0.92, 0.97, 2, 3],
};

export default function RealWalk({ base = "/real/" }) {
  const track = useRef(null);
  const canvas = useRef(null);
  const [mode, setMode] = useState("loading"); // loading → live, or still

  useEffect(() => {
    let scene;
    let lenis;
    let frame = 0;
    let gone = false;
    let now = -1;
    let sway = [0, 0];
    const aim = [0, 0];
    const words = [...track.current.querySelectorAll("[data-words]")];
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

    const where = () => clamp(-track.current.getBoundingClientRect().top / (track.current.offsetHeight - innerHeight));
    const speak = (t) => {
      for (const el of words) {
        const [a, b, c, d] = WORDS[el.dataset.words];
        const there = ease(t, a, b);
        const left = ease(t, c, d);
        el.style.opacity = there * (1 - left);
        el.style.visibility = there * (1 - left) > 0.01 ? "visible" : "hidden";
        // Lines come up one after another, like a caption being set.
        [...el.children].forEach((line, i) => {
          const k = ease(t, a + (b - a) * i * 0.25, b + (b - a) * i * 0.25);
          line.style.translate = `0 ${(1 - k) * 28 - left * 28}px`;
          line.style.opacity = k;
        });
      }
    };
    const loop = (time) => {
      if (gone) return;
      lenis?.raf(time);
      const t = where();
      const next = now < 0 ? t : now + (t - now) * 0.14;
      const s2 = sway.map((v, i) => v + (aim[i] - v) * 0.06);
      const moving = Math.abs(next - now) > 0.00002 || Math.abs(s2[0] - sway[0]) + Math.abs(s2[1] - sway[1]) > 0.0008;
      sway = s2;
      if (moving) {
        now = next;
        scene.draw(now, sway);
        speak(now);
      }
      frame = requestAnimationFrame(loop);
    };
    const size = () => {
      scene.resize(canvas.current.clientWidth, canvas.current.clientHeight, devicePixelRatio);
      now = -1;
    };
    const point = (e) => {
      if (e.pointerType !== "mouse") return;
      aim[0] = (e.clientX / innerWidth) * 2 - 1;
      aim[1] = (e.clientY / innerHeight) * 2 - 1;
    };

    (async () => {
      try {
        if (calm) throw new Error("less motion asked for");
        const { loadKeyScene } = await import("./keyScene");
        scene = await loadKeyScene(canvas.current, base);
        if (gone) return scene.dispose();
        size();
        scene.draw(where());
        lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 0.9 });
        addEventListener("resize", size);
        addEventListener("pointermove", point);
        setMode("live");
        frame = requestAnimationFrame(loop);
      } catch (err) {
        if (!calm) console.error("The live scene could not start, showing the still page.", err);
        if (!gone) setMode("still");
      }
    })();
    return () => {
      gone = true;
      cancelAnimationFrame(frame);
      removeEventListener("resize", size);
      removeEventListener("pointermove", point);
      lenis?.destroy();
      scene?.dispose();
    };
  }, [base]);

  return (
    <main ref={track} className={s.track} data-mode={mode}>
      <div className={s.stage}>
        <canvas ref={canvas} className={s.canvas} aria-hidden="true" />
        <div className={s.top}><Brand /></div>
        <section data-words="open" className={`${s.words} ${s.open}`}>
          <h1>Get your rent deposit back, fairly.</h1>
          <p>It starts with one page, one signature and one key.</p>
          <p className={s.go}>Scroll</p>
        </section>
        <section data-words="clause" className={`${s.words} ${s.clause}`}>
          <h2>You hand over two months of rent.</h2>
          <p>The page says you get it back, minus the cost of any damage. It doesn&apos;t say what the flat looks like today.</p>
        </section>
        <section data-words="key" className={`${s.words} ${s.key}`}>
          <h2>You get a key.</h2>
          <p>Every scratch on it has a story. So does every mark on your walls.</p>
        </section>
        <section data-words="end" className={`${s.words} ${s.end}`}>
          <h2>Next, the door.</h2>
          <p>This test ends here.</p>
        </section>
        <p className={s.loading} role="status">{mode === "loading" ? "Laying out the desk" : ""}</p>
      </div>
    </main>
  );
}
