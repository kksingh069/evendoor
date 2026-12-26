# API guide

All errors look like this. `field` is there when one answer is the problem.

```json
{ "error": { "code": "daily_limit", "message": "Many reports came from…", "field": null } }
```

## `GET /v1/pass`

Returns `{ "pass": "…" }`. Usable from 6 seconds to 24 hours after it is made.

## `POST /v1/reports`

```json
{
  "submissionId": "5b0e6f0e-6f0a-4c53-9d0c-0a4a7e1f2a11",
  "pass": "…",
  "city": "delhi-ncr",
  "area": "Laxmi Nagar",
  "homeType": "1bhk",
  "movedOutYear": 2025,
  "rent": 15000,
  "deposit": 30000,
  "waiting": false,
  "returned": 18000,
  "reasons": ["painting", "cleaning"],
  "refundTime": "month",
  "hadPhotos": true,
  "wouldSend": "yes"
}
```

| Field | Allowed |
|---|---|
| `submissionId` | A UUID made once per form. Sending it again never makes a copy. |
| `city` | `delhi-ncr`, `bengaluru` |
| `area` | Optional, up to 40 letters, no phone numbers |
| `homeType` | `room`, `1bhk`, `2bhk`, `3bhk` |
| `movedOutYear` | 2015 to this year |
| `deposit` | Up to 24 times the rent |
| `reasons` | `painting`, `cleaning`, `damage`, `bills`, `rent`, `notice`, `other`, `none_given` |
| `refundTime` | `week`, `month`, `quarter`, `longer` |
| `wouldSend` | `yes`, `no`, `unsure` |

Returns `201 { "saved": true }`, or `200` with `"repeated": true` if it was already saved.
Main errors: `bad_pass`, `too_fast`, `old_pass` (400) and `daily_limit` (429).

## `GET /v1/stats`

Public totals, shared for a minute. A city with fewer than 10 reports has `"ready": false` and only its count.
Inside a ready city, any smaller group under 10 is `null`.

## `GET /health`

Says whether the API and database are answering.

## Seals

`POST /v1/seals` with `{ "sha256": "…64 letters…" }` returns `{ "sealedAt": "…" }`. Sending it again returns the first date.
`GET /v1/seals/:sha256` returns the same, or `404 not_sealed`. 20 new seals a day per connection.

## The landlord's answer

The tenant, signed in:

| Request | What it does |
|---|---|
| `POST /v1/homes/:id/approvals` | `{ "paper" }` gives `{ "id" }`. The PDF must be saved and dated. The same PDF keeps the same link; older links nobody answered are turned off |
| `DELETE /v1/homes/:id/approvals/:approval` | Turns the link off. An answer stays |
| `GET /v1/homes/:id/approvals/:approval/photos/:photo` | A photo the landlord sent with their answer |
| `GET /v1/homes` | Each home now has `approvals`, with the link's `code`, when it was opened, and the answer |

The landlord, with `Authorization: Bearer <code from the link>`:

| Request | What it does |
|---|---|
| `GET /v1/approvals` | The report as it was sent, and the answer if there is one |
| `GET /v1/approvals/photos/:photo` | One photo, only if it was in that report or came with the answer |
| `PUT /v1/approvals/photos/:photo?sha` | The landlord's own photo: one JPEG, before answering. 20 uploads for each link |
| `GET /v1/approvals/paper/:part` | The PDF |
| `POST /v1/approvals/answer` | `{ "answer": "agree" or "disagree", "name", "reason", "items", "photos" }`. Once. `photos` are the ids of up to 6 uploaded photos |
| `POST /v1/approvals/copy` | `{ "email", "pass" }` emails the answer and the PDF. The pass comes from `/v1/report-mail/confirm` |

A link works for 90 days, or for good once it is answered. Answers: `404 no_link`, `410 link_off`, `410 link_old`, `403 own_link`, `409 answered`.

`GET /v1/reminders/run` is called by Vercel once a day (`api/vercel.json`, 10:00 in India). A tenant whose link has had no answer for 3 days gets one email. It is open to anyone, because a second call sends nothing more.

`GET /v1/seals/:sha256` also gives `landlord`: the answer and its date, never a name.

## Settling the deposit

The link works like the one above, but is of kind `settle` and only opens `/settle`.

The tenant, signed in:

| Request | What it does |
|---|---|
| `POST /v1/homes/:id/settlement` | `{ "paper", "deposit" }` gives `{ "id" }`. `paper` is a saved and dated move-out PDF, `deposit` is in whole rupees |
| `POST /v1/homes/:id/settlement/:sid/reply` | `{ "round", "replies": { "<cut id>": { "accept", "offer", "note" } } }`. Every open cut needs a reply. A question needs a note or a lower offer |
| `GET /v1/homes` | Each home now has `settlement`: whose turn it is, the cuts, the history and the sums |

The landlord, with the code from the link:

| Request | What it does |
|---|---|
| `GET /v1/settle` | The photos of both days, the deposit and the cuts as they stand |
| `POST /v1/settle/cuts` | `{ "round", "name", "cuts": [{ "id", "item", "why", "amount", "bills", "note" }] }`. An empty list in the first round returns everything |

Bill photos use the photo requests above: 3 for each cut, 15 cuts, 45 uploads for each link. `round` makes sure both sides answer what they see. If it changed meanwhile, the answer is `409 moved_on`. Other answers: `over_deposit`, `new_cut`, `higher`, `no_change`, `missing_reply`, `no_reason`, `offer_high`, `409 settled`.

## Emailing the finished PDF

Needs `GMAIL_USER` and `GMAIL_APP_PASSWORD`; without them the answer is `503 mail_off`.

| Request | What it does |
|---|---|
| `POST /v1/report-mail/code` | `{ "email" }`. Sends a 6-digit code. It works for 15 minutes |
| `POST /v1/report-mail/confirm` | `{ "email", "code" }` gives `{ "pass" }`, good for 180 days. 5 tries per code |
| `POST /v1/report-mail/my-pass` | For a signed-in person: a pass for their own address |
| `POST /v1/report-mail` | `{ "id", "email", "pass", "report", "file" }` starts an email. The same `id` is never sent twice |
| `PUT /v1/report-mail/:id/:part` | One part of the PDF (up to 3 MB). The email goes out when the last part is here |

Limits a day: 5 codes and 10 reports for one address, 10 codes for one connection, 250 emails for everyone together.

## Signing in

Called through the website as `/api/auth/…`, so the cookie belongs to the website.

| Route | What it does |
|---|---|
| `GET /auth/google` | Goes to Google. Comes back to `/auth/google/callback`, then to `/app?signin=done` |
| `GET /auth/me` | `{ "ready": true, "user": { "name", "email" } }`. `ready` is false when sign-in is not set up |
| `POST /auth/logout` | Ends the session |
| `DELETE /auth/me` | Deletes the account, homes and photos |

## Homes and photos

All need the session cookie. Changes must come from our own website (`Origin` is checked).

| Route | What it does |
|---|---|
| `GET /v1/homes` | Every home, with its list of photos |
| `PUT /v1/homes/:id` | Saves one home. `moveOut` holds the last day and what changed, by "room/check". `{ "saved": false }` means the server has a newer copy |
| `DELETE /v1/homes/:id` | Deletes it with its photos |
| `PUT /v1/homes/:id/photos/:photo?room&check&source&sha&taken&stage&before` | The body is one JPEG, up to 1.5 MB. `sha` must match. `stage` is `in` or `out`; `before` is the move-in photo it repeats. 100 photos for each stage |
| `GET` / `DELETE /v1/homes/:id/photos/:photo` | One photo |

| `PUT /v1/homes/:id/papers/:paper?kind&name&type&sha&made&bytes&parts&part` | One part (up to 3 MB) of a PDF or photo. Listed only when every part is here |
| `GET /v1/homes/:id/papers/:paper/:part` | One part, always as a download |
| `DELETE /v1/homes/:id/papers/:paper` | Deletes it |

Main errors: `signed_out` (401), `bad_origin` (403), `changed`, `not_a_photo` (400), `too_many_homes`, `too_many_photos` (409), `storage_full` (507).

## Admin

Only for the emails in `ADMIN_EMAILS`. Everyone else gets `404`. Changes must come from our own website and are written to the activity list.

| Route | What it does |
|---|---|
| `GET /v1/admin/overview` | Totals, stages, deposits being settled, limits and follow-ups that are due |
| `GET /v1/admin/people` | 50 a page. `q` (name or email), `stage` (`joined`, `home`, `photos`, `report`), `due=1`, `page` |
| `GET /v1/admin/people/:id` | One person: homes with counts and whose turn it is to settle, notes, devices. No amounts or cuts |
| `POST /v1/admin/people/:id/notes` | `{ "body": "…" }`, up to 1,000 letters |
| `DELETE /v1/admin/people/:id/notes/:note` | Deletes a note |
| `PUT /v1/admin/people/:id/follow-up` | `{ "on": "2027-01-05" }`, or `null` to clear |
| `POST /v1/admin/people/:id/sign-out` | Ends all their sessions |
| `POST /v1/admin/people/:id/data-link` | Emails the person a private link for 48 hours. The old one stops. `{ "sent": true, "expires_at": "…" }`, or `sent: false` with the `url` when email is not set up or fails |
| `DELETE /v1/admin/people/:id/data-link` | Stops the link |
| `DELETE /v1/admin/people/:id` | `{ "email": "…" }` must match. Deletes the account, homes, photos and papers |
| `GET /v1/admin/answers` | Survey answers, 50 a page |
| `PUT /v1/admin/answers/:id` | `{ "hidden": true }` takes it out of the public numbers |
| `GET /v1/admin/log` | The last 100 changes |

`GET /auth/me` also has `"admin": true` for an admin.

## Giving data back

Read only. The link's code goes in a header: `Authorization: Bearer <code>`. An expired, stopped or replaced link gets `404 link_over`.

| Route | What it does |
|---|---|
| `GET /v1/my-data` | The person's homes, same shape as `GET /v1/homes` |
| `GET /v1/my-data/:id/photos/:photo` | One photo |
| `GET /v1/my-data/:id/papers/:paper/:part` | One part of a paper |
