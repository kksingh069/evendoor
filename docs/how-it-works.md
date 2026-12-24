# How it works

```
Browser ── pages ──────────────▶ web/  (Next.js on Vercel)
   │                               │ /data asks for the numbers
   └── form pass, report ────────▶ api/  (Express on Vercel) ──▶ Postgres (Neon)
```

The browser talks to the API directly, so the daily limit sees the visitor's connection and not our own server's.

## A report's journey

1. Opening `/survey` gets a **form pass**: the time plus a signature only our server can make.
2. Answers are kept in the browser tab, so a reload loses nothing.
3. On send, the API checks in this order: hidden field, the answers, already saved?, the pass, the daily limit.
4. The API works out "full", "part" or "nothing" itself. It never trusts the browser for that.
5. `/data` reads totals only. `api/src/lib/stats.js` is the one place that decides what may be shown.

## The walk

The whole walk is one number, `t`, from 0 (top of the page) to 1 (end).

| File in `web/src/` | Job |
|---|---|
| `components/Walk.jsx` | Turns scrolling into `t`, shows the words, asks for a new frame |
| `components/walkStory.js` | When each sentence appears, and the money maths |
| `scene/timeline.js` | The camera's stops |
| `scene/flat.js` | `draw(t)`: puts everything where it belongs at `t` |
| `scene/models.js`, `shapes.js`, `city.js` | The flat, furniture, key, stamp and street, all made in code |
| `scene/paint.js` | The paper, the marked wall and the photo report, painted on a canvas |

`draw(t)` always gives the same picture for the same `t`. So scrolling back works, and nothing drifts.
Frames are drawn only while something moves, so a still page uses no battery.

A camera stop says *what must fit on screen*, not where to stand. The distance comes from the screen's
shape, so one path works on a monitor and a phone.

**Plain version:** people who ask for less motion, and devices without 3D, get the same story as a normal page.

## The database

`reports` holds one row per answer, with no name, contact or IP address. `hidden_at` takes a fake report out
of every number without deleting it. `daily_limits` holds a scrambled code and a count for today.
Older days are deleted when a new day's first report arrives.
