# Edge cases, and the test for each

Survey tests are in `api/test/survey.test.js`, sign-in, photo and seal tests in `api/test/homes.test.js`, checklist tests in `web/test/home.test.js`, agreement tests in `web/test/agreement.test.js`. "Browser" means checked by hand in a real browser, with no automatic test yet.

| What can go wrong | What happens | Checked by |
|---|---|---|
| Send is tapped twice | One report is saved | `a double tap saves one report` |
| Network drops after saving, and the person retries | Told "saved", no copy made | `a retry still works after the pass has expired` |
| A bot posts straight to the API | Refused: no valid pass | `no pass, a fake pass, a too-fast pass and an old pass` |
| A bot fills the hidden field | Told "saved", nothing stored | `a bot that fills the hidden field` |
| Someone sends many reports | Stopped after 5 a day | `one connection can send only a few reports a day` |
| The IP address leaks | It can't: it is never stored | `the IP address is never stored` |
| Refund bigger than deposit, or deposit over 24 months' rent | Refused, with the field named | `amounts that can't be true` |
| "Full refund" together with reasons for cuts | Extra answers dropped | `answers that don't belong together` |
| Area typed in Hindi | Accepted | `Hindi area names are fine` |
| A phone number typed as the area | Refused | `surveySchema.js` |
| Only 9 reports in a city | No numbers shown | `10-report rule` |
| Photo groups of 12 and 4 | Comparison hidden | `photos are compared only when both sides have 10` |
| One rare reason points to one person | Left out below 3 people | `a reason given by one or two people` |
| Deposit still not returned | Not counted as a loss | `people still waiting` |
| Page reloaded halfway | Answers are still there | Browser |
| An earlier answer is changed later | Everything is checked again before sending | Code in `Survey.jsx` |
| Form left open for a day | Gets a new pass and sends again by itself | Code in `Survey.jsx` |
| API is down | Data page says so; survey keeps the answers | Browser (data page) |
| Someone scrolls to the door before its pictures arrive | The key waits in the dark, then the door appears | Code in `walkScene.js` |
| The graphics card gives up halfway | Switches to the plain version | Code in `Walk.jsx` |
| No 3D, or less motion asked for | Plain version of the walk | Browser (less motion) |

## Agreement check

| What can go wrong | What happens | Checked by |
|---|---|---|
| Painting charge hidden in a refund sentence | Found and quoted | `painting clause found: 03` |
| "Tenant shall not paint without consent" | No warning | `painting lines that cost the tenant nothing` |
| "The owner pays for painting" | Marked as good | same test |
| The owner is named in a line where the tenant pays | Still a warning | `painting clause found: 02`, `single lines, one trick each` |
| Tenant is called the "First Party" | Still knows who pays | `painting clause found: 06` |
| Clause runs over two pages | Quoted whole | `a clause that runs over two pages` |
| One sentence is a whole page long | Quote is shortened around the key words | `a very long line is shortened` |
| "Two months' rent" next to a 6-month lock-in | Not mixed up | `the lock-in length is found` |
| Photo is tilted, or sideways | Read correctly | Browser, with test photos |
| Photo reading mistakes, such as "palnting" | Still found | `painting clause found: 07` |
| PDF has a password, file is Word, photo has no words | Told what to do instead | Browser |
| Hindi agreement | Told it can't be read yet | `files we can't help with` |
| Something is sent to a server by mistake | Nothing is | Browser, by watching every request |
| Agreement already signed | Message changes, and the page says the line still counts | `the message asks before signing` |

## Move-in report

| What can go wrong | What happens | Checked by |
|---|---|---|
| No internet in the flat | Opens, takes photos and makes the PDF | Browser, with the network off |
| Page reloaded in the middle | Everything is still there | Browser |
| PDF made without internet | Dated by itself when internet is back and the page is open | Browser |
| PDF changed later, by even one byte | `/verify` says it is unknown | Browser, and `a seal keeps its first date` |
| Someone seals the same file again to move the date | The first date stays | `a seal keeps its first date` |
| Photo is very dark | Says so at once, and asks to take it again | Code in `Camera.jsx` |
| Photo is from the gallery | Marked "added from the gallery" in the PDF | Browser |
| Person already lives there | The report is called "Condition report" and says it started later | Code in `pdf.js` |
| Note is in Hindi | Shown correctly in the PDF | Browser |
| Something is changed after the PDF | Told to make it again before sending | Code in `Report.jsx` |
| Camera is blocked | Photos can be chosen instead | Code in `Camera.jsx` |
| Phone storage is full, or a private window | Told before losing work | Code in `store.js` |
| Phone is lost | Signed in: everything opens on a new phone | Browser, with two devices |
| Someone guesses another home's address | Not found | `nobody can see or change another person's home` |
| Another website tries to use the login | Refused | `without signing in, or from another website` |
| Photo is damaged on the way, or is not a photo | Refused, and sent again | `a photo sent twice is stored once` |
| Free storage nearly full | We stop first, and photos stay on the phone | `we stop before the free storage does` |
| Report made again after the first was sent | Both are kept: the landlord has the first one | Code in `store.js` |
| Big agreement, over 4 MB | Sent in parts, and comes back the same | `a big paper is sent in parts` |
| Upload stops halfway | Not shown on other phones until complete | `a half-sent paper is not listed` |
| A web page pretending to be a PDF | Refused | `only PDFs and photos are kept` |
| Two phones change the same home | The newest change wins | `an old copy from a second phone` |
| Account deleted | Photos are deleted from storage too | `deleting a home or the account` |

## Moving out

| What happens | What we do | Checked by |
|---|---|---|
| The move-in report is changed after the move-out starts | Not possible in the app: its rooms now open the comparison | Code in `HomeApp.jsx` |
| Same photo taken twice | The new one replaces the last try | Browser |
| New damage with no move-in photo | Added as "New at move-out" | `each move-in photo stands next to its own move-out photo` |
| The move-in photo is gone | The move-out photo stays, as a new one | `a move-out photo is never lost, even when its move-in photo is gone` |
| A room without move-in photos | Shown as "No photos", and never counted as missing | `a check is compared with a new photo and an answer; checks without photos are not asked for` |
| 100 move-in photos already | The move-out has its own 100 | `move-out photos have their own limit, so a full move-in report never blocks them` |
| The landlord opens an old link during the move-out | They see only the move-in photos | `the landlord's link shows only move-in photos, never the move-out ones` |
| Move-out was started by mistake | It can be undone. Only the move-out photos are deleted | Browser |
| No internet in the empty flat | Camera, comparing and the PDF all work | Browser, offline |

## Settling the deposit

| What can go wrong | What happens | Test |
|---|---|---|
| The cuts are more than the deposit | Refused, on the page and by the server | `cuts can never be more than the deposit` |
| The landlord raises a cut or adds one later | Refused | `later rounds: lower, explain or drop, but never raise or add` |
| The landlord comes down to the tenant's offer | That cut is agreed at once, without another round | `coming down to the tenant's offer agrees that cut` |
| There is nothing to cut | Settled at once with the whole deposit | `no cuts settles at once` |
| Both sides answer at the same moment, or twice | One counts. The other sees how it stands now | `two answers at the same moment: only one counts` |
| The tenant opens the landlord's link | They can look, but not write cuts | `nobody can play both sides, and strangers get nothing` |
| A move-in link is used for the deposit | Refused | `the two kinds of links stay apart` |
| Somebody guesses the id of a bill photo | Refused | `a bill belongs to its cut, and only the tenant and the landlord can open it` |
| The internet drops while the list is sent | It says "not sent yet". The words and photos stay on the page | Browser, offline |
| Someone wants to undo the move-out after sending the link | Not offered any more, because the landlord is looking at it | Browser |
| They never agree | Nothing is settled. The tenant can write the letter below | `cuts that are not accepted stay in the amount, and are named` |

## The letter

| What can go wrong | What happens | Test |
|---|---|---|
| The landlord never answered | It asks for the whole deposit, or a written list of cuts | `no list of cuts: the whole deposit is asked for` |
| Both agreed, but only a part was paid | It asks for the rest, and invites no new cuts | `settled: the agreed amount, minus what was already returned` |
| The tenant has not answered the cuts yet | They are asked to do that first | `nothing is written while something is missing or nothing is owed` |
| Everything was returned | No letter | same test |
| A paper was never made or added | It is not in the list of proof | `only papers that exist are listed` |
| The home is outside Uttar Pradesh | No law is named | `the law of Uttar Pradesh is named only when the person says the home is there` |
| The keys are not back yet | The letter is not offered | Browser |
| No internet | The letter is made on the phone, and dated later | Browser, offline |

## Known limits

- Photo times come from the phone, and a phone's date can be wrong. The seal's time is ours.
- iPhones can clear a website's data after 7 days without a visit. The app says so, and asks people to send themselves the PDF.
- Not yet tried by 5 people in real flats. That is when Phase 3 is really done.

- The 12 test agreements are invented. Real ones will have wording we have not seen.
- Only English agreements. Handwritten ones will not be read well.
- HEIC photos open in Safari only.

- One person can still send several false reports from different networks. We can hide them, not prevent them.
- There is no screen yet for hiding a report. It is one SQL line: `update reports set hidden = true where id = ...`

## The admin area

Tests are in `api/test/admin.test.js`.

| Case | What happens | Test |
|---|---|---|
| Signed in, but not an admin | Every admin route says it does not exist | `only the admin gets in` |
| `ADMIN_EMAILS` is empty | Nobody is an admin | `only the admin gets in` |
| Another website uses the admin's login | Refused | `another website can't use the admin's login` |
| Admin asks for someone's photo or paper | Not found, like for anyone else | `a person's page shows progress` |
| `%` typed in the search | A plain sign, not "match everything" | `search and stage filters` |
| Delete pressed by mistake | The email must be typed, and checked again by the server | `deleting needs the right email` |
| The admin looks at a home where the deposit is being settled | Sees whose turn it is, never an amount, a cut or a name | `settling shows as a step` |
| Admin deletes their own account here | Refused, so nobody locks themselves out by a slip | `deleting needs the right email` |
| Typing fast in the search | Only the newest answer is shown | Browser |
| A data link is used after 48 hours, stopped or replaced | "This link no longer works" | `a data link gives one person their own files back` |
| A data link is used to open somebody else's home | Not found | `a data link gives one person their own files back` |
| Two photos of the same check, or two papers with one name | The second is called "name 2" | Browser |
| A home is called "Flat 3/B: HSR" | Signs a computer can't use in a file name become spaces | Browser |
| The app is closed right after typing a note | The note is saved while typing | Browser |

## Emailing the PDF

| What can go wrong | What happens | Test |
|---|---|---|
| Someone types a stranger's address | Only a code goes there, never a report | `nobody can send to an address they did not confirm` |
| Someone guesses the code | 5 tries, then a new code is needed | `a code can't be guessed, and works once` |
| Someone asks for codes again and again | Stops after 5 a day for one address | `one address can't be flooded with codes` |
| The PDF is over 3 MB | Sent in parts. The parts are deleted once the email is out | `a big PDF comes in parts, in any order, and nothing of it stays` |
| The answer gets lost and the phone sends again | Same `id`, so the email goes out once | `a confirmed address gets the exact PDF and what is in it` |
| Gmail refuses | The person sees it and can send again | `a changed file is refused, and when Gmail is down it can be tried again` |
| The PDF was made without internet | It waits, gets its date, then is emailed | Checked by hand in a browser |

## The landlord's answer

| What can go wrong | What happens | Test |
|---|---|---|
| The tenant changes the report after sending it | The link shows what was sent | `later changes don't change what was sent` |
| The tenant opens the link and presses Agree | Not possible while signed in. The answer always says "name written", not "verified" | `a tenant can't answer their own report` |
| The landlord changes their mind | The first answer stays. A new PDF gets a new link | `an answer is final` |
| The internet stops halfway through the landlord's photos | The answer is not sent. Trying again sends only the missing photos | Browser test |
| Photos were uploaded but not chosen in the answer | The tenant never sees them, and they go when the home is deleted | `the landlord's own photos come with a disagreement, and only the chosen ones` |
| Two reminder runs at the same moment, or Gmail refuses one | One email only; a refused one is tried again the next day | `one reminder, only when there is no answer after three days` |
| Two people answer at the same moment | One is saved, the other sees it | `two answers at the same moment: only one is kept` |
| The internet drops while sending the answer | It says "not sent yet". Sending the same answer again is fine | `an answer is final` |
| The link goes to the wrong person | Turn it off. The next link is a different one | `a link can be turned off, gets old, and can't be guessed` |
| The tenant makes a new PDF while the landlord looks at the old one | The old link stops and asks for the newest one | `the same report keeps one link; a new report turns the old one off` |
| Somebody else knows the home's id | They can't make links or turn one off | `only the owner makes links, and only for a dated report` |
| The tenant deletes the PDF later | The answer stays and the page says there is no PDF | `deleting the PDF keeps the answer; deleting the home removes everything` |
| 100 photos on slow mobile data | A photo loads only when it is nearly on the screen | Checked by hand |
