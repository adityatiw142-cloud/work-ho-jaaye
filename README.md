# RoomCo 🏛️ — Hostel ka apna Supreme Court

[![CI](https://github.com/adityatiw142-cloud/work-ho-jaaye/actions/workflows/ci.yml/badge.svg)](https://github.com/adityatiw142-cloud/work-ho-jaaye/actions/workflows/ci.yml)
[![CodeQL](https://github.com/adityatiw142-cloud/work-ho-jaaye/actions/workflows/codeql.yml/badge.svg)](https://github.com/adityatiw142-cloud/work-ho-jaaye/actions/workflows/codeql.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

**Live demo: [work-ho-jaaye.vercel.app](https://work-ho-jaaye.vercel.app)**

RoomCo is an AI-powered hostel court. Upload a mess thali photo or file a roommate dispute and get a funny, fair verdict in about 30 seconds, powered by Google Gemini.

## The problem

Hostel life runs on small disputes: bad mess food, shared expenses, roommate rules. They usually end in arguments or in nothing at all. RoomCo turns them into a structured, light-hearted process: submit the case, get an impartial AI verdict with a fair split of blame and expenses, and a punishment to carry out.

## Features

- **Mess Court**: rate the food, get a roast and an auto-written complaint letter for the warden.
- **Room Court**: both roommates argue, the judge assigns blame percentages, punishments and an expense split.
- **Saza Wheel**: punishment tracker with 48-hour deadlines.
- **Friends Court**: add friends online and file a case against any of them. They answer, the AI judge rules.
- **Rankings, XP, streaks and achievements**: gamified progress stored in the browser.
- **Offline fallback verdicts** when the Gemini key is missing or rate-limited.
- **Accessible by design**: skip link, landmarks, ARIA labels, keyboard support, visible focus and reduced-motion support.

## Tech stack

Vanilla HTML, CSS and JavaScript (no build step), Vercel serverless functions, Google Gemini API, Node test runner, ESLint, Prettier and GitHub Actions.

## Project structure

```
index.html              markup only
assets/css/             styles.css, a11y.css
assets/js/NN-*.js       app logic, one file per feature, loaded in numeric order
assets/js/a11y.js       runtime accessibility enhancements
api/judge.js            Gemini proxy (POST verdicts, GET availability)
api/_guard.cjs          rate limiting, payload cap and input sanitizing
api/rooms.js            shared leaderboard (Upstash Redis, optional)
api/social.js           Friends Court accounts, friends and cases
api/_auth.cjs           passcode hashing and signed expiring tokens
api/_redis.cjs          shared Upstash Redis client
api/_verdict.cjs        shared verdict prompt and parsing
tests/                  unit, API, accessibility and header tests
e2e/                    end-to-end tests
docs/ARCHITECTURE.md    request flow and design decisions
docs/API.md             endpoints, status codes and request guards
```

## Getting started

```
git clone https://github.com/adityatiw142-cloud/work-ho-jaaye.git
cd work-ho-jaaye
npm ci
cp .env.example .env.local
npm run check
npx vercel dev
```

Set `GEMINI_API_KEY` in `.env.local` (or in Vercel under Settings, Environment Variables) to enable the AI judge.

## Environment variables

| Variable                   | Required | Purpose                                                             |
| -------------------------- | -------- | ------------------------------------------------------------------- |
| `GEMINI_API_KEY`           | Yes      | Authenticates calls to the Gemini API                               |
| `UPSTASH_REDIS_REST_URL`   | No       | REST endpoint of the Redis database (leaderboard, Friends Court)    |
| `UPSTASH_REDIS_REST_TOKEN` | No       | REST token (keep it secret)                                         |
| `AUTH_SECRET`              | No       | Signs login tokens. If unset, a key is derived from the Redis token |

Vercel's own Upstash integration sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`, which work too.

## Scripts

| Command                 | What it does                          |
| ----------------------- | ------------------------------------- |
| `npm test`              | Runs the unit and structure tests     |
| `npm run test:coverage` | Runs tests with a coverage report     |
| `npm run lint`          | Lints with ESLint                     |
| `npm run format`        | Formats with Prettier                 |
| `npm run format:check`  | Verifies formatting (used in CI)      |
| `npm run check`         | Lint, format check and tests together |

## Shared leaderboard (optional)

Rooms can compete across devices through a small Upstash Redis database. Create a free database at upstash.com, add the Redis variables above in Vercel, then redeploy. Without them the app keeps progress in the browser only. Room data expires after 30 days without an update.

## Friends Court (online)

Create an online account, add friends by username and file a case against any friend. The friend answers with their side, then the AI judge rules with a blame split and a light punishment. It uses the same Upstash Redis database as the shared leaderboard, so no extra services are needed.

Privacy: usernames, friend links and case text are stored in your Upstash database. Accounts expire after 180 days without a login and cases after 90 days.

## Security

- API key lives only in server-side environment variables.
- Input sanitizing, payload size limits and per-IP rate limiting on the judge endpoint.
- Security headers via `vercel.json`: Content-Security-Policy where compatible, HSTS, nosniff, frame denial, referrer and permissions policies.
- Friends Court accounts use `/api/social` (hashed passcodes, expiring signed tokens, rate limits, input guards). The local PIN gate is only a convenience lock.
- The legacy `/api/fcourt` endpoint is retired (410) and covered by tests.

See [SECURITY.md](SECURITY.md) and [docs/API.md](docs/API.md).

## Known limitations

The shared leaderboard needs Upstash Redis credentials; without them progress stays in the browser. Verdicts are for fun.

## Roadmap

- Service worker for full offline support (web manifest is already in place).
- Hindi and English toggle for verdict text.
- Per-hostel rooms with invite codes.

## Contributing and changelog

Contributions are welcome, see [CONTRIBUTING.md](CONTRIBUTING.md). Notable changes are listed in [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE)
