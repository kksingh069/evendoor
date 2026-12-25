# Edge cases, and the test for each

Survey tests are in `api/test/survey.test.js`, agreement tests in `web/test/agreement.test.js`. "Browser" means checked by hand in a real browser, with no automatic test yet.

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

## Known limits

- The 12 test agreements are invented. Real ones will have wording we have not seen.
- Only English agreements. Handwritten ones will not be read well.
- HEIC photos open in Safari only.

- One person can still send several false reports from different networks. We can hide them, not prevent them.
- There is no screen yet for hiding a report. It is one SQL line: `update reports set hidden = true where id = ...`
