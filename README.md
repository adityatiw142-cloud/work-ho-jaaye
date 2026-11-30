# RoomCo 🏛️ — Hostel ka apna Supreme Court

Mess ka khaana ho ya roommate ka drama, har hostel crime ka verdict.

## Deploy on Vercel
1. Import this repository in Vercel and choose **Other** (no build command required).
2. Set `GEMINI_API_KEY` in Project Settings → Environment Variables to enable the Gemini judge. `GEMINI_MODEL` is optional.
3. Deploy/redeploy. Without the key, built-in offline verdicts remain available.

## Test
Run `npm test` in Node.js.

Progress is browser-local. `api/rooms.js` remains a placeholder; the shared leaderboard requires a database integration.
