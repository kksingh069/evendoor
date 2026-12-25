# Evendoor

Helps tenants in India get a fair share of their rent deposit back.

**Live:** https://evendoor.vercel.app

![A brass key on a rent agreement](docs/images/desk.jpg)

Most deposit fights start because nobody wrote down what the home looked like on
move-in day. Evendoor will fix that with a dated photo report that both sides agree on.

**Phase 1** asks a question first: how much deposit do people really lose, and why?
**Phase 2** checks a rent agreement before you sign it, on your own device.

![A rent agreement with its risky lines underlined](docs/images/agreement.jpg)

| Page | What it does |
|---|---|
| `/` | One long shot you control by scrolling: a key, a door, a wall. Your own deposit shrinks at every mark, then comes back with proof. |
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

Secrets go only into `.env` and Vercel, never into the code.

## Built with

Next.js 16 and React 19 (JavaScript), Three.js and Lenis for the walk, Blender for its pictures, pdf.js and Tesseract for reading agreements in the browser, Express 5 and plain SQL on
Postgres (Neon), zod for checking input, Node's own test runner with PGlite.

## Documents

- [How it works](docs/how-it-works.md)
- [Decisions, and why](docs/decisions.md)
- [Edge cases, and the test for each](docs/edge-cases.md)
- [API guide](docs/api.md)

Evendoor explains; it does not give legal advice. MIT licence. Fonts: Anek Latin and Mukta (OFL).
