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

## The agreement check

Everything happens in the browser. The server only sends the page and the reading tools.

```
PDF with words ── pdf.js ─────────────┐
                                      ├─▶ tidy text ─▶ sentences ─▶ 13 rules ─▶ notes, marks, message
Photo or scan ─── Tesseract (letters) ┘
```

| File in `web/src/lib/agreement/` | Job |
|---|---|
| `read.js` | Opens PDFs and photos. Loads the photo reader (about 6 MB) only when it is needed. Turns sideways photos. |
| `text.js` | Joins broken lines, drops page numbers, splits text into sentences |
| `rules.js` | The 13 rules. Each looks at one sentence at a time and says risk, check, missing or good. |
| `message.js` | Writes the message, one way before signing and a softer way after |

**Quotes are never rewritten.** A rule remembers where its sentence starts and ends, and the quote is cut from the agreement at that place. So it can't invent a line.

**Who pays?** Finding the word "paint" is easy. The hard part is telling "the tenant pays for painting" from "the owner pays" and from "don't paint the walls without asking". `whoPays()` in `rules.js` does that.

`npm run dev` and `npm run build` first copy the reading tools from `node_modules` to `public/reader`, so they come from our own site.

## The walk

One long shot over real-looking things: a desk, a key, a door, a wall, and back to the desk. It is
moved by one number, `u`: how many screens you have scrolled, from 0 to 31.

| File in `web/src/real/` | Job |
|---|---|
| `Walk.jsx` | Turns scrolling into `u`; shows the words and the money |
| `story.js` | When every sentence, cut and refund happens, and the money maths |
| `walkScene.js` | One camera and one key; decides which part is on screen |
| `desk.js` | The desk, the key lifting off, the return and the stamp |
| `home.js` | The lock, the door, the wall with its marks, and the move-in photo |
| `key.js`, `light.js` | The live brass key, its lamps, and the film look (dark corners, grain) |
| `maths.js` | Smooth lines through points |

**Why it looks real.** Soft light takes minutes per picture to work out, so Blender did that once and saved
big pictures. The browser moves a camera over them and lays sharper pictures over the parts you see
close up. The key, the door's swing and the photo are live 3D, so they move smoothly and answer the mouse.

`draw(u)` always gives the same picture for the same `u`. So scrolling back works, and nothing drifts.
Frames are drawn only while something moves, so a still page uses no battery.

**Loading:** the desk and key come first. The door and wall arrive while you look at them. Phones get smaller pictures.

**Plain version:** people who ask for less motion, and devices without 3D, get the same story as a normal page with still pictures.

How the pictures are made: [`art/README.md`](../art/README.md).

## The database

`reports` holds one row per answer, with no name, contact or IP address. `hidden` takes a fake report out
of every number without deleting it. `daily_limits` holds a scrambled code and a count for today.
Older days are deleted when a new day's first report arrives.
