# Changelog

All notable changes to this project are documented here.

## [1.2.0] - 2026-12-02

### Added

- Shared leaderboard: `api/rooms.js` now stores room documents in Upstash Redis (optional, falls back to browser-only progress)
- `.env.example` and endpoint tests against an in-memory Redis fake

## [1.1.0] - 2026-12-02

### Added

- Deep request-body sanitizing on the judge endpoint (depth, size and prototype-pollution protection)
- CodeQL workflow, issue and pull request templates, CODEOWNERS, security.txt and robots.txt
- Open Graph and Twitter meta tags and a favicon
- API reference in docs/API.md

## [1.0.0] - 2026-12-01

### Added

- Rate limiting, payload cap and input sanitizing on /api/judge
- ESLint, Prettier, EditorConfig, CI, tests, Content-Security-Policy and accessibility improvements
- App JavaScript split into feature modules
