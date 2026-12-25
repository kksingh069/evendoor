# Decisions, and why

**Survey before the app.** If few people lose money, or landlords refuse photo reports, the app is wrong. 50 answers cost less than an app nobody needs.

**No login on the survey.** A login would stop most people. The price is that we can't prove each story, and the data page says so.

**10 reports or nothing.** With two reports, one person can work out the other's answer. Small samples also look like facts when they aren't. The rule applies to every smaller group too: photos are compared only when both sides have 10.

**A scrambled IP, not a saved one.** The daily limit needs to know "same connection as before today?" and nothing more. The code changes daily and needs our secret to make.

**Five reports a day per connection.** One would block flatmates and offices. Many phones also share one address on Indian mobile networks, so this may need raising. Watch for `429` in the logs.

**The cartoon flat was thrown away.** The first walk was a toy-like 3D flat with flat colours. It worked, but it looked computer-made and nobody would remember it. The second one shows a few real-looking things very close up. Fewer things, made better.

**Pictures from Blender, movement in the browser.** Fully live 3D can't do this light on a normal laptop. A video can't use the visitor's own deposit, and feels stuck when scrolled slowly. Mixing the two gives soft light and smooth movement.

**Only our own pictures.** No Pinterest photos: they belong to other people. No AI pictures: they can look off, and we can't easily change one detail. Every picture here can be made again from the scripts in `art/`.

**Plain Three.js, not React Three Fiber or GSAP.** The scene is one function of one number, so React has nothing to manage inside it. This means two fewer libraries to load and learn.

**"Who should pay?" stays in the walk.** Guessing first makes people think, and they remember the answer better than a sentence.

**Published figures are kept apart.** NoBroker's percentages sit in their own section with links. They are never mixed with ours.

**The agreement never leaves the device.** Rent agreements hold names, addresses, and often Aadhaar and PAN numbers. The safest way to look after them is to never have them. The price: we can't see which agreements were read badly, so people have to tell us.

**Rules, not AI, for finding clauses.** The plan was to use Groq or Gemini. That would send a private document to another company, need a key, and could make up a quote. Rules give the same answer every time, cost nothing, and can be tested line by line. They miss unusual wording, and the page says so. An optional AI second look can be added later, with the person's clear yes.

**When in doubt, warn.** Our first version called a costly painting line "the owner's cost" because the owner was named in it. A false warning costs a minute of reading. A false "all good" can cost a month's rent. So "good" now needs clear words, and nothing in the line that makes the tenant pay.

**No state law on the page.** Deposit rules differ by state and are changing. A lawyer should check our table before we show it.

**Our own copies of the reading tools.** The photo reader normally loads from a public server. Then another company would learn that someone here is reading an agreement.
