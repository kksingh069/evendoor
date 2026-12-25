# Edge cases, and the test for each

Tests are in `api/test/survey.test.js`. "Browser" means checked by hand in a real browser, with no automatic test yet.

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

## Known limits

- One person can still send several false reports from different networks. We can hide them, not prevent them.
- There is no screen yet for hiding a report. It is one SQL line: `update reports set hidden_at = now() where id = ...`
