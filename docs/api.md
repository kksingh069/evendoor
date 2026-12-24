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
