# Architecture

RoomCo is a static front end plus one serverless function.

```mermaid
flowchart LR
  B[Browser] -->|loads| S[index.html and assets]
  B -->|POST /api/judge| J[api/judge.js]
  J --> G[api/_guard.cjs rate limit and sanitize]
  G --> M[Gemini API]
  B -->|GET /api/rooms| R[api/rooms.js stub]
  B --> L[(localStorage progress)]
```

## Design decisions

- **No build step.** Browser scripts are plain classic scripts loaded in numeric order. They share one global scope, so each file is one feature area and later files can use functions declared earlier.
- **Server-side key.** The browser never sees the Gemini key. It calls `/api/judge`, which adds the key from the environment.
- **Defence in depth.** `_guard.cjs` caps payload size, rate-limits per IP and sanitizes text before anything reaches the model.
- **Graceful degradation.** If the AI is unavailable, the front end falls back to offline verdicts so the app always works.
- **Local progress.** XP, streaks and rankings live in `localStorage` per browser. A shared leaderboard needs a database, which is a documented next step.
