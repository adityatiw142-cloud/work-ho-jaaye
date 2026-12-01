# RoomCo 🏛️ — Hostel ka apna Supreme Court

AI-powered hostel court. Upload a mess thali photo or file a roommate dispute and get a funny, fair verdict in ~30 seconds, powered by Google Gemini.

## Features
- **Mess Court** – rate food, get a roast and an auto-written complaint letter for the warden
- **Room Court** – both roommates argue, the judge assigns blame %, punishments and expense split
- **Saza Wheel** – punishment tracker with 48-hour deadlines
- **Rankings, XP, streaks, achievements** – gamified, stored locally
- **Offline fallback verdicts** if the Gemini key is missing or rate-limited

## Tech
Static HTML/CSS/JS frontend, Vercel serverless functions in `/api`, Gemini API for verdicts. No build step.

## Architecture
`index.html` (UI) → `/api/*` (serverless, input sanitization + rate limiting via `api/_guard.cjs`) → Gemini API. Progress is saved in `localStorage`.

## Security
- API key only in env vars, never in client code
- Input sanitization, payload size limits, per-IP rate limiting
- Security headers via `vercel.json` (HSTS, nosniff, frame deny, referrer policy)
- The PIN gate is a fun lock, not authentication

## Accessibility
Skip link, landmarks, ARIA labels on icon controls, keyboard operable custom controls, visible focus, reduced-motion support, live regions for verdicts.

## Setup
```bash
npm install
npm test
npx vercel dev
```
Set `GEMINI_API_KEY` (required for AI judge) and optionally `GEMINI_MODEL` in Vercel → Settings → Environment Variables.

## Known limits
Shared leaderboard needs a database (`api/rooms.js` is a stub). Verdicts are for fun.

## Project structure
- `index.html` – markup only
- `assets/css/styles.css` – all styles
- `assets/js/NN-*.js` – app logic split by feature (loaded in order, no build step)
- `api/` – serverless functions (`judge.js` Gemini proxy, `_guard.cjs` rate limit and sanitizing)
- `tests/` – unit and structure tests, run by CI

The app script is split into ordered classic scripts that share one global scope (the old IIFE wrapper was removed), grouped by feature: one file per section.
