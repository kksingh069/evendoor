# Evendoor

Helps tenants in India get a fair share of their rent deposit back.

**Live:** https://evendoor.vercel.app

![A brass key on a rent agreement](docs/images/desk.jpg)

Most deposit fights start because nobody wrote down what the home looked like on
move-in day. Evendoor fixes that with a dated photo report. The landlord then opens a private link and agrees or disagrees, without an account.

![The move-in report on a phone](docs/images/report.jpg)

**Phase 1** asks a question first: how much deposit do people really lose, and why?
**Phase 2** checks a rent agreement before you sign it, on your own device.
**Phase 3** makes a dated photo report on move-in day, room by room, even without internet.  
**Phase 4** asks the landlord. They need no account, answer once, and the answer belongs to one exact PDF. The page is in English and Hindi, and they can add their own photos.  
**Phase 5** is moving out: take the same photos again over a pale copy of the old ones, compare each pair, and get a move-out PDF. Then the landlord lists each cut with a reason, an amount and a bill, the tenant accepts or questions each one, and the app works out what comes back. If the money doesn't come, it writes a letter with the amount, a last date and the proof.

![A rent agreement with its risky lines underlined](docs/images/agreement.jpg)

| Page | What it does |
|---|---|
| `/` | One long shot you control by scrolling: a key, a door, a wall. Your own deposit shrinks at every mark, then comes back with proof. |
| `/app` | The move-in report: a checklist and camera for each room, a damp check, and a dated PDF. On the last day, the same photos again, side by side. Installable, works offline, no account needed. |
| `/agree` | What the landlord opens from their link: the photos, the problems, and one answer: agree or disagree. |
| `/settle` | What the landlord opens to settle the deposit: both days side by side, and a list of cuts or "return it all". English and Hindi. |
| `/verify` | Choose a report PDF to see if it was changed since the day it was made. |
| `/survey` | A 2-minute form. No login, no name. |
| `/agreement` | Choose a PDF or photos. It finds 13 kinds of costly lines, quotes them, and writes a message to the landlord. Nothing is uploaded. |
| `/data` | The public numbers for Delhi-NCR and Bengaluru. |
| `/privacy` | What is kept and what is never asked. |

## Run it on your computer

You need Node.js 20.19 or newer. No database is needed to look around.

```bash
# window 1: the API with a temporary database
cd api
npm install
npm run dev:memory

# window 2: the website
cd web
npm install
cp env.example .env.local      # Windows: copy env.example .env.local
npm run dev
```

Open http://localhost:3000. To see the data page filled in, start the API with
`npm run dev:memory -- --sample`. Those 37 reports are invented and exist only on your computer.

Tests: `npm test` inside `api`, and `npm test` inside `web`

## Put it online

1. **Neon:** create a project named `evendoor` and copy its connection string.
2. **api:** copy `env.example` to `.env`, fill it in, then run `npm run migrate` once.
3. **Vercel project 1:** root folder `api`. Add `DATABASE_URL`, `FORM_SECRET` and `WEB_ORIGIN` (the website's address, no `/` at the end).
4. **Vercel project 2:** root folder `web`. Add `NEXT_PUBLIC_API_URL` (the API's address, no `/` at the end).
5. Open `<api address>/health`, then send one real report.
6. **Optional, for signing in:** in project 1 open Storage, create a **private Blob** store and connect it. Then make a Google sign-in client (Web application) with the redirect address `<website>/api/auth/google/callback`, and add `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` to project 1. Without this step the Sign in link is hidden and everything else works.
7. **Optional, for the admin area:** add `ADMIN_EMAILS` to project 1 with your Google email (more than one: put commas between them). Sign in, then open `/admin`. Empty means nobody gets in.
8. **Optional, for sending email:** add `GMAIL_USER` and `GMAIL_APP_PASSWORD` (a Google app password, not the real one) to project 1. Then "give data back" links are emailed by themselves.

Secrets go only into `.env` and Vercel, never into the code.

## Built with

Next.js 16 and React 19 (JavaScript), Three.js and Lenis for the walk, Blender for its pictures, pdf.js and Tesseract for reading agreements in the browser, jsPDF for the report, IndexedDB and a service worker for working offline, Vercel Blob (private) for photos, Express 5 and plain SQL on
Postgres (Neon), zod for checking input, Node's own test runner with PGlite.

## Documents

- [How it works](docs/how-it-works.md)
- [Decisions, and why](docs/decisions.md)
- [Edge cases, and the test for each](docs/edge-cases.md)
- [API guide](docs/api.md)

Evendoor explains; it does not give legal advice. MIT licence. Fonts: Rozha One and Alegreya Sans (OFL).
