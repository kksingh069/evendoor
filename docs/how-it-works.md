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

## The move-in report

The phone is the main place, and the server is only a safe copy. A new flat often has no internet.

```
Camera ─▶ photo + time + fingerprint ─▶ the browser's database (IndexedDB) ─▶ PDF, made on the phone
                                              │                               │
                                  signed in?  ▼                               ▼ only its fingerprint
                                   /api ─▶ Express ─▶ Postgres (notes)      POST /v1/seals ─▶ first-seen date
                                                  └▶ private Blob (photos)
```

| File in `web/src/lib/home/` | Job |
|---|---|
| `checklist.js` | What to photograph in each room, where problems hide, and what counts as done |
| `store.js` | The one place that changes anything. Writes to the phone first, then to the safe copy |
| `db.js` | Small wrapper around IndexedDB. "Saved" means really written |
| `photo.js` | Shrinks a photo, removes GPS, warns if it is dark, works out its fingerprint |
| `moveout.js` | Puts each move-in photo next to its move-out photo, and lists what changed |
| `settleWords.js` | The words for settling the deposit, in English and Hindi, and the WhatsApp messages |
| `letter.js` | Writes the letter that asks for the deposit, in English and Hindi. The screen and the PDF draw the same result |
| `pdf.js`, `pdfMoveOut.js`, `pdfSettlement.js`, `pdfLetter.js` | Make the four PDFs with the tools in `pdfPage.js`. Hindi lines are drawn by the browser, because PDF tools can't join Hindi letters |
| `remote.js` | Talks to the API |

`public/sw.js` keeps `/app` and its files for use without internet. The app is one page, and its screens are chosen by the part after `#`, so one kept page is enough.

**Saving to the account.** Homes go first, then photos one by one, each checked by its fingerprint. If the internet drops, it goes on from the same place later. For one home changed on two phones, the newest change wins. When a home is deleted on one phone, other phones keep their copy: losing proof by accident is worse than keeping it too long.

**Papers.** The finished report, the rent agreement and receipts are kept with the home. Making the same report again gives a different fingerprint, so the exact file that was sent must be kept, not made again. Files go up in parts of 3 MB, because a Vercel function accepts about 4 MB at a time.

**The landlord's answer.** `AskLandlord.jsx` is the tenant's side, `landlord/Landlord.jsx` is what the link opens, and `api/src/routes/approvals.js` sits between them. Making a link copies the report's words and its list of photos into the `approvals` table, so later changes can't touch it. The tenant's page asks for news when it is opened again, and the API emails them when there is an answer. The landlord's page is five small files: `Landlord.jsx` (the report), `Photos.jsx`, `Answer.jsx` (the form), `Done.jsx` (the stamp and the emailed copy) and `language.js`. The words of the page, in English and Hindi, are in `lib/home/landlordWords.js`. Once a day Vercel calls `/v1/reminders/run`, which marks each reminder in the database before sending it, so nobody gets two.

**Seals.** A PDF's fingerprint (SHA-256) changes if one letter changes. The API keeps the first time it saw each fingerprint. `/verify` works out the fingerprint of any PDF in the browser and asks for that time. The PDF itself is never sent.

**Signing in.** Google sign-in with `state` and PKCE. Our own session is a random token in an `httpOnly` cookie, and the database keeps only its hash. Calls go through `/api` on the website, so the cookie belongs to the website.

## Moving out

Starting the move-out adds `moveOut` to the home. From then on the rooms open `moveout/OutRoom.jsx` instead of `Room.jsx`, so the move-in report can't be changed by accident. Every new photo has `stage: "out"` and `before`, the id of the move-in photo it repeats. The camera shows that old photo pale over the live picture.

A home has two times: `contentAt` for the move-in PDF and `moveOut.changedAt` for the move-out PDF. So a change on the last day never makes the first PDF look old. The move-out PDF names the first one with its date and fingerprint.

**Settling the deposit.** A link of kind `settle` points to a row in `settlements`: the deposit, whose turn it is, the cuts as they stand, and a history that is only ever added to. All rules are in `api/src/lib/settle.js`, which has no database code, so they are easy to read and test. On the website, `components/settle/` is what the landlord opens and `components/home/settle/` is the tenant's side. Both draw the same `Bill.jsx`, so they always see the same sums.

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

**The other pages** use still photos from the same scene (`public/real/scene-*.webp`, with a `-s` copy for phones), the empty desk (`wood.webp`) and a sheet of paper (`leaf.webp`). A page picks its place with `data-scene`. The email pictures in `public/email` come from here too.

**Loading:** the desk and key come first. The door and wall arrive while you look at them. Phones get smaller pictures.

**Plain version:** people who ask for less motion, and devices without 3D, get the same story as a normal page with still pictures.

How the pictures are made: [`art/README.md`](../art/README.md).

## The database

`reports` holds one row per answer, with no name, contact or IP address. `hidden` takes a fake report out
of every number without deleting it. `homes` and `photos` belong to a user and have no link to `reports`: survey answers stay anonymous. `seals` holds only fingerprints and times. `daily_limits` holds a scrambled code and a count for today.
Older days are deleted when a new day's first report arrives.

## The admin area

`/admin` is one page with `#` screens, like `/app`. The page itself holds no data, so opening it tells a stranger nothing.

```
/admin ── /api/v1/admin/… ──▶ sameOrigin ─▶ requireAdmin ─▶ query ─▶ answer
                                              │                └▶ a change? also one row in admin_log
                     email in ADMIN_EMAILS? ──┘ no → 404
```

| Screen | What it is for |
|---|---|
| Overview | Whom to contact today, where people stopped, storage and upload limits |
| People | Search, filter by progress or by a due follow-up |
| One person | Homes and counts, private notes, a follow-up date, sign out everywhere, delete the account |
| Survey answers | Hide a fake answer from the public numbers, or bring it back |
| Activity | The last 100 admin changes |

**Progress is worked out, not saved.** Has a report PDF, else has photos, else has a home, else only signed in. So it can never be out of date.

## Giving data back

1. Someone writes from their registered email: "I can't open my Google account."
2. The admin opens that person and presses "Email them a private link". Evendoor sends it from our Gmail address, and the admin never sees the link.
3. The person opens `/my-data#code` and gets one ZIP: a folder per home with photos, papers and `Notes.txt`.
4. The admin sees when the link was first opened, and can stop it.

Anyone who can still sign in doesn't need this: "Download my data" is in their account menu.
