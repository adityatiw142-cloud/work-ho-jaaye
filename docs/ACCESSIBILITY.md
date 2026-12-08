# Accessibility

Target: WCAG 2.2 AA.

- Skip link, landmarks, labelled controls, visible focus, keyboard operation.
- `prefers-reduced-motion` respected.
- Automated checks: axe-core runs in `e2e/smoke.spec.js` and fails on serious or critical issues.
- Static checks: `tests/static-quality.test.cjs` (lang, viewport, alt text, skip target).
- Manual checklist before release: keyboard-only pass, screen reader pass (NVDA or VoiceOver),
  200% zoom, high-contrast mode, verdicts announced via a live region.
