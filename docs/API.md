# API reference

All endpoints are Vercel serverless functions under `/api`. Requests and responses are JSON.

## `GET /api/judge`

Tells the front end whether the AI judge is available.

- **200**: JSON object with a `configured` flag. When it is false the app uses offline verdicts.

## `POST /api/judge`

Sends a Mess Court or Room Court case and returns the AI verdict as a JSON object.

Before the model is called, the request passes through `api/_guard.cjs`:

1. Per-IP rate limit.
2. Payload size cap (about 4 MB, enough for one resized photo).
3. Deep sanitizing of the body: text is trimmed and cleaned, nesting depth, array length and key count are capped, and prototype-pollution keys are removed. A few image payloads are kept intact.

| Status | Meaning                                              |
| ------ | ---------------------------------------------------- |
| 200    | Verdict JSON from the model                          |
| 413    | Payload too large                                    |
| 429    | Too many requests, or the AI provider rate limit hit |
| 502    | AI service unavailable, empty or invalid AI response |
| 500    | Judge request failed                                 |

On any error status the front end falls back to offline verdicts.

## `GET /api/rooms`

Placeholder for the shared leaderboard. Currently returns an empty list with `configured: false`. Other methods return 204.
