# Security Policy

## Reporting a vulnerability

Please open a private security advisory on GitHub (Security tab, "Report a vulnerability") or contact the maintainer through the profile at https://github.com/Aditiw14. Do not file public issues for vulnerabilities.

## Scope and design notes

- The Gemini API key is only read from server-side environment variables.
- The judge endpoint sanitizes input, caps payload size and rate-limits per IP.
- The rate limiter is per serverless instance. For production use, back it with a shared store.
- The PIN gate in the UI is a cosmetic lock, not authentication.
