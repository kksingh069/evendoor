# Decisions, and why

**Survey before the app.** If few people lose money, or landlords refuse photo reports, the app is wrong. 50 answers cost less than an app nobody needs.

**No login on the survey.** A login would stop most people. The price is that we can't prove each story, and the data page says so.

**10 reports or nothing.** With two reports, one person can work out the other's answer. Small samples also look like facts when they aren't. The rule applies to every smaller group too: photos are compared only when both sides have 10.

**A scrambled IP, not a saved one.** The daily limit needs to know "same connection as before today?" and nothing more. The code changes daily and needs our secret to make.

**Five reports a day per connection.** One would block flatmates and offices. Many phones also share one address on Indian mobile networks, so this may need raising. Watch for `429` in the logs.

**The cartoon flat was thrown away.** The first walk was a toy-like 3D flat with flat colours. It worked, but it looked computer-made and nobody would remember it. The second one shows a few real-looking things very close up. Fewer things, made better.

**Pictures from Blender, movement in the browser.** Fully live 3D can't do this light on a normal laptop. A video can't use the visitor's own deposit, and feels stuck when scrolled slowly. Mixing the two gives soft light and smooth movement.

**Every page stands in the walk.** At first only the home page had the photos, and the other pages were flat black with a yellow button, like any template. Now each page is somewhere in the same story: sign-in is the key in the lock, the first app screen is a photo on the wall, and every form is a sheet of paper on the desk. The paper is only a set of colours (`.leaf` in `globals.css`), so one component works on wood and on paper.

**Buttons are paper key tags.** They were flat mustard yellow, the one colour that came from a palette and not from the walk. Now a button is the same paper tag that holds a home's name, with its string hole. On a paper form it is a piece of the painted door, because paper on paper can't be seen.

**Rozha One and Alegreya Sans.** The old pair was clean but could belong to any website. Rozha One is an Indian poster letter that sits well next to a printed agreement. Alegreya Sans has pen-like shapes and stays easy to read when small.

**Only our own pictures.** No Pinterest photos: they belong to other people. No AI pictures: they can look off, and we can't easily change one detail. Every picture here can be made again from the scripts in `art/`.

**Plain Three.js, not React Three Fiber or GSAP.** The scene is one function of one number, so React has nothing to manage inside it. This means two fewer libraries to load and learn.

**"Who should pay?" stays in the walk.** Guessing first makes people think, and they remember the answer better than a sentence.

**Published figures are kept apart.** NoBroker's percentages sit in their own section with links. They are never mixed with ours.

**The agreement never leaves the device.** Rent agreements hold names, addresses, and often Aadhaar and PAN numbers. The safest way to look after them is to never have them. The price: we can't see which agreements were read badly, so people have to tell us.

**Rules, not AI, for finding clauses.** The plan was to use Groq or Gemini. That would send a private document to another company, need a key, and could make up a quote. Rules give the same answer every time, cost nothing, and can be tested line by line. They miss unusual wording, and the page says so. An optional AI second look can be added later, with the person's clear yes.

**When in doubt, warn.** Our first version called a costly painting line "the owner's cost" because the owner was named in it. A false warning costs a minute of reading. A false "all good" can cost a month's rent. So "good" now needs clear words, and nothing in the line that makes the tenant pay.

**No state law on the page.** Deposit rules differ by state and are changing. A lawyer should check our table before we show it.

**Our own copies of the reading tools.** The photo reader normally loads from a public server. Then another company would learn that someone here is reading an agreement.

**The phone first, the account second.** The report works fully without signing in. A login wall in an empty flat with no signal would stop the one person we built this for. Signing in adds a safe copy.

**A seal instead of a stamp inside the PDF.** A date printed in a PDF can be edited. Instead the server remembers the PDF's fingerprint and when it first saw it. This works without an account, without uploading anything, and the landlord can check it too. It proves when the file existed, not that its words are true, and the page says so.

**Vercel Blob for photos, with our own limits below theirs.** It is free, private, and needs no key on Vercel. But passing its limit locks it for 30 days. So the API stops at 900 MB and 1,800 uploads a month, and tells people their photos are safe on the phone. At about 12 MB a report, that is roughly 75 homes. More than that is a good problem, and Cloudflare R2 is the next step.

**Our own camera screen.** A photo picked from the gallery could be old. Photos taken in the app are marked "taken in the app", others "added from the gallery". Both are allowed, and the PDF says which is which. It is a sign, not proof: a person can photograph another photo.

**One page for the whole app part.** Several pages would each need to be kept for offline use, and one missing file would break the app in the flat.

**No AI damage finder.** People know what is broken when they look at it. The checklist tells them where to look.

**The admin can manage people, but not open their files.** The admin area shows who signed in, how far they got and how much space they use. It never sends photos, paper names, notes on rooms or the landlord's name. Rent agreements hold Aadhaar and PAN numbers, and helping someone doesn't need them. The privacy page says exactly what the admin sees.

**The admin list is a setting, not a column.** `ADMIN_EMAILS` lives in Vercel. If it were a column in the database, one bad query could make somebody an admin. Everyone else gets "this route does not exist", so the area doesn't advertise itself.

**Every admin change is written down.** `admin_log` keeps what was done, to which account number and when. It holds no name or email of the person, so it can stay after an account is deleted.

**Giving data back without opening it.** People will lose phones and Google accounts. The easy answer is an admin who can open everything, but then one stolen admin login opens every client's Aadhaar and PAN. So the admin presses a button, and Evendoor emails a link to the person's own address. It works for 48 hours, only reads, belongs to one person, and is written in the activity list. The admin never sees the link, unless email is down and it has to be sent by hand. Whoever holds the database can still get in, so this is not a lock against the owner. It makes opening someone's files a deliberate step that leaves a record.

**The code sits after `#` in the link.** Browsers never send that part to a server, so it can't end up in our logs or anyone else's.

**The ZIP is made in the person's browser.** Our server only hands over one file at a time, which keeps it inside Vercel's free limits. Each file is checked against its fingerprint before it goes in.

**One layout for every email.** `lib/emails.js` says what each email says, `lib/mailLayout.js` says how it looks and escapes everything. HTML and plain text come from the same words, so they can't drift apart. Mail apps ignore modern CSS, so it uses tables and inline styles.

**The landlord answers one exact PDF.** Making a link copies what the report says at that moment. If the tenant changes a room later, the landlord's page and answer stay as they were, and a new report needs a new link. An answer is given once and can't be changed by anyone.

**No account for the landlord.** Asking a landlord to sign up would end most of these. The private link is the key instead. The cost is honest: we don't know who pressed the button. So the page, the emails and the privacy text say "name written", never "verified". A landlord who asks for an emailed copy confirms the address with a code, and that is shown as extra proof. A tenant who opens their own link while signed in can't answer it.

**The link's code is a signature, not a stored secret.** It is made from the approval's id with `FORM_SECRET`, so the tenant can see the link again on any device and a copy of the database opens nothing. Changing `FORM_SECRET` stops all links. The code sits after `#`, so it never reaches a log or WhatsApp's link preview.

**Move-out photos follow the move-in photos.** A free checklist on the last day gives photos from other angles, and those prove little. So the app asks for the same photo again and shows the old one through the camera.

**"Same" or "Changed", not "Damage".** The tenant says what is different and why. Whether a change may cost money is a separate question, with its own step, because old paint also changes.

**The letter states facts, and law only where we checked it.** There is no single rent law in India. In December 2026 we found a clear refund rule for the towns and cities of Uttar Pradesh (section 11(2) of its 2021 Act), and no matching rule in force for Delhi, Haryana or Karnataka. So the letter gives dates, amounts and papers, and names that one section only when the tenant says the home is there. It never promises interest or a penalty. The words still need a lawyer's eye.

**No bank details in the app.** The letter leaves a line to write the UPI ID or account by hand. We promised never to ask for it, and a stored one would be worth stealing.

**Cuts only go down.** After the first list the landlord can lower, explain or remove a cut, but not raise one or add a new one. Otherwise questioning a small cut could be answered with a bigger one, and people would be afraid to ask.

**A cut without a bill is allowed, and says so.** Some costs have no bill yet, and a strict rule would send people back to phone calls. So it is marked "No bill shown" for both sides and in the PDF.

**The app adds up, it doesn't judge.** It never says which cut is fair. It shows the photos of both days, says when something was already in the move-in report, and leaves the answer to the two people.

**Hindi on the landlord's page first.** They didn't choose this website, so it has to be easy for them. All words are in one file, and a test fails if one language misses a word. What people typed is never translated: it is their statement. Emails and the PDF are still in English.

**One reminder, sent by the tenant.** We don't have the landlord's number or email, and writing to them ourselves would feel like pressure from a company. So we tell the tenant once, after 3 days, and prepare the WhatsApp message.

**The landlord's photos only come with a disagreement.** They are sent when the answer is sent, without the GPS place, and are fixed with it. They are not checked: a photo from the gallery can be old, so the tenant sees them as the landlord's side, not as proof.

**The PDF is emailed only to a confirmed address.** An open "send to" box would let anyone write to strangers from our Gmail, and Google would soon block it. So an address needs a 6-digit code once. The proof is a signature kept in the person's browser, not a list of addresses on our side. A signed-in person skips the code for their own address, because Google has confirmed it. WhatsApp comes later.

**The PDF goes out with its date, never before.** A PDF made without internet waits on the phone. When the internet is back it is dated first and emailed second, so the emailed file and the saved file are the same and both can be checked.

**Emails are dark by themselves.** Gmail never tells an email whether the reader uses dark mode, so an email can't switch there. It has to choose. Evendoor is a dark brand, so the email is dark, and apps that do tell (like Apple Mail) get a light version in light mode. The brand's own font is only in the short picture on top. The headline and words use the reader's own device font, 16px on 24px lines, because mail apps can't load ours and big drawn headlines pushed the message too far down.

**A sign-in email each time.** Sessions last 60 days, so this is rare for a normal person, and it is the one email that tells them if someone else got in. Email never holds up a sign-in: the page opens first, and a failed email is only logged.
