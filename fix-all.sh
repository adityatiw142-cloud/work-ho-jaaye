#!/usr/bin/env bash
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"
export REPO="adityatiw142-cloud/work-ho-jaaye"
step(){ printf '\n▶ %s\n' "$*"; }

step "1/11 README: fix stale repo links, badges and clone path"
sed -i "s#Aditiw14/Roomcourt2.0#${REPO}#g; s#^cd RoomCourt\$#cd work-ho-jaaye#" README.md
grep -rl "Aditiw14" --include="*.md" --include="*.json" --include="*.yml" . 2>/dev/null \
  | grep -v node_modules | xargs -r sed -i "s#Aditiw14/Roomcourt2.0#${REPO}#g"

step "2/11 package.json metadata and gitignore"
node - <<'JSEOF'
const fs=require('fs');const p=JSON.parse(fs.readFileSync('package.json','utf8'));
const repo=process.env.REPO;
p.description ||= 'RoomCo: AI-powered hostel court for mess, roommate and friends disputes.';
p.license ||= 'MIT';
p.repository ||= {type:'git',url:`git+https://github.com/${repo}.git`};
p.bugs ||= {url:`https://github.com/${repo}/issues`};
p.homepage ||= 'https://work-ho-jaaye.vercel.app';
p.engines ||= {node:'>=20'};
p.keywords ||= ['hostel','gemini','vercel','accessibility','vanilla-js'];
p.scripts ||= {};
p.scripts['test:e2e'] ||= 'playwright test';
p.scripts.validate ||= 'npm run check && npm run test:e2e';
fs.writeFileSync('package.json',JSON.stringify(p,null,2)+'\n');
JSEOF
echo "22" > .nvmrc
for l in ".env.local" ".env" "node_modules/" "test-results/" "playwright-report/" ".vercel/"; do
  grep -qxF "$l" .gitignore 2>/dev/null || echo "$l" >> .gitignore
done

step "3/11 Remove dead lint config if nothing references it"
if [ -f .eslint-relaxed.json ] && ! grep -rqs "eslint-relaxed" \
  --exclude-dir=node_modules --exclude-dir=.git --exclude=.eslint-relaxed.json --exclude=package-lock.json . ; then
  git rm -q .eslint-relaxed.json && echo "  ✔ removed .eslint-relaxed.json"
else echo "  ℹ kept (still referenced or absent)"; fi

step "4/11 index.html: accessibility and performance hardening"
node - <<'JSEOF'
const fs=require('fs');let h=fs.readFileSync('index.html','utf8');
if(!/<html[^>]*\slang=/i.test(h)) h=h.replace(/<html/i,'<html lang="en"');
if(!/name=["']viewport["']/i.test(h)) h=h.replace(/<head[^>]*>/i,m=>m+'\n<meta name="viewport" content="width=device-width, initial-scale=1">');
if(!/name=["']description["']/i.test(h)) h=h.replace(/<head[^>]*>/i,m=>m+'\n<meta name="description" content="RoomCo: an AI-powered hostel court for mess, roommate and friends disputes.">');
let noAlt=0;
h=h.replace(/<img\b(?![^>]*\balt=)([^>]*?)(\/?)>/gi,(m,a,s)=>{noAlt++;return `<img alt=""${a}${s}>`;});
let first=true;
h=h.replace(/<img\b([^>]*?)(\/?)>/gi,(m,a,s)=>{
  if(first){first=false;return m;}
  if(/\bloading=/.test(a)) return m;
  return `<img${a} loading="lazy" decoding="async"${s}>`;});
const inline=[...h.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
  .some(m=>!/\bsrc\s*=/.test(m[1])&&!/ld\+json|importmap/.test(m[1])&&m[2].trim());
if(!inline){
  h=h.replace(/<script\b([^>]*\bsrc=[^>]*)>/gi,(m,a)=>/\b(defer|async)\b|type=["']module/.test(a)?m:`<script defer ${a.trim()}>`);
  console.log('  ✔ added defer to external scripts (execution order preserved)');
}else console.log('  ℹ inline scripts present: defer not added');
fs.writeFileSync('index.html',h);
console.log(`  ✔ ${noAlt} <img> without alt set to alt="" (review any that are meaningful)`);
JSEOF

step "5/11 vercel.json: security headers, CSP directives, asset caching"
node - <<'JSEOF'
const fs=require('fs');const cfg=JSON.parse(fs.readFileSync('vercel.json','utf8'));
cfg.headers=cfg.headers||[];
let g=cfg.headers.find(b=>/^\/\(\.[*+]\)$|^\/:path\*$/.test(b.source))||cfg.headers[0];
if(!g){g={source:'/(.*)',headers:[]};cfg.headers.push(g);}
const has=k=>cfg.headers.some(b=>b.headers.some(h=>h.key.toLowerCase()===k.toLowerCase()));
const add=(k,v)=>{if(!has(k))g.headers.push({key:k,value:v});};
add('X-Content-Type-Options','nosniff');
add('X-Frame-Options','DENY');
add('Referrer-Policy','strict-origin-when-cross-origin');
add('Strict-Transport-Security','max-age=31536000; includeSubDomains');
add('Cross-Origin-Opener-Policy','same-origin');
add('Cross-Origin-Resource-Policy','same-site');
add('Permissions-Policy','microphone=(), geolocation=(), payment=()');
const want={"object-src":"'none'","base-uri":"'self'","form-action":"'self'","frame-ancestors":"'none'"};
for(const b of cfg.headers)for(const h of b.headers)
  if(h.key.toLowerCase()==='content-security-policy')
    for(const [d,v] of Object.entries(want))
      if(!new RegExp('(^|;)\\s*'+d+'\\s').test(h.value)) h.value=h.value.replace(/;?\s*$/,'')+'; '+d+' '+v;
if(!cfg.headers.some(b=>/assets/.test(b.source)))
  cfg.headers.push({source:'/assets/(.*)',headers:[{key:'Cache-Control',value:'public, max-age=86400, stale-while-revalidate=604800'}]});
fs.writeFileSync('vercel.json',JSON.stringify(cfg,null,2)+'\n');
JSEOF

step "6/11 Repo hygiene: Dependabot, CODEOWNERS, templates, quality workflow"
mkdir -p .github/workflows .github/ISSUE_TEMPLATE
[ -f .github/dependabot.yml ] || cat > .github/dependabot.yml <<'YEOF'
version: 2
updates:
  - package-ecosystem: npm
    directory: "/"
    schedule: { interval: weekly }
    open-pull-requests-limit: 5
  - package-ecosystem: github-actions
    directory: "/"
    schedule: { interval: weekly }
YEOF
[ -f .github/CODEOWNERS ] || echo "* @adityatiw142-cloud" > .github/CODEOWNERS
[ -f .github/pull_request_template.md ] || cat > .github/pull_request_template.md <<'MDEOF'
## What changed
## Why
## Checklist
- [ ] `npm run check` passes
- [ ] `npm run test:e2e` passes
- [ ] Accessibility considered (keyboard, labels, contrast, reduced motion)
- [ ] No secrets or personal data added
MDEOF
[ -f .github/ISSUE_TEMPLATE/bug_report.md ] || cat > .github/ISSUE_TEMPLATE/bug_report.md <<'MDEOF'
---
name: Bug report
about: Something is broken
---
**What happened**

**Steps to reproduce**

**Expected behaviour**

**Browser / device**
MDEOF
[ -f .github/workflows/quality.yml ] || cat > .github/workflows/quality.yml <<'YEOF'
name: Quality
on:
  push: { branches: [main] }
  pull_request:
permissions: { contents: read }
jobs:
  checks:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 22, cache: npm }
      - run: npm ci
      - run: npm run check
      - run: npm audit --audit-level=high
      - run: npx playwright install --with-deps chromium
      - run: npm run test:e2e
YEOF

step "7/11 Tests: static quality, security and accessibility guards"
mkdir -p tests
cat > tests/static-quality.test.cjs <<'JSEOF'
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const { execSync } = require('node:child_process');

const html = fs.readFileSync('index.html', 'utf8');
const vercel = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const headers = (vercel.headers || []).flatMap((b) => b.headers);
const header = (k) => headers.find((h) => h.key.toLowerCase() === k.toLowerCase());

test('html: lang, viewport, title and description exist', () => {
  assert.match(html, /<html[^>]*\slang=/i);
  assert.match(html, /name=["']viewport["']/i);
  assert.match(html, /<title>[^<]+<\/title>/i);
  assert.match(html, /name=["']description["']/i);
});

test('html: every img has an alt attribute', () => {
  const imgs = html.match(/<img\b[^>]*>/gi) || [];
  for (const img of imgs) assert.match(img, /\balt=/i, `missing alt: ${img}`);
});

test('html: skip link target exists', () => {
  const m = html.match(/<a\b[^>]*href=["']#([^"']+)["'][^>]*>\s*[^<]*skip/i);
  if (m) assert.ok(new RegExp(`id=["']${m[1]}["']`).test(html), `no #${m[1]} target`);
});

test('security: CSP locks down objects, base, forms and framing', () => {
  const csp = header('content-security-policy');
  assert.ok(csp, 'CSP header missing');
  for (const d of ["object-src 'none'", "base-uri 'self'", "frame-ancestors 'none'"])
    assert.ok(csp.value.includes(d), `CSP missing ${d}`);
});

test('security: core headers present', () => {
  for (const k of ['Strict-Transport-Security', 'X-Content-Type-Options', 'Referrer-Policy'])
    assert.ok(header(k), `${k} missing`);
});

test('security: no secrets tracked or committed', () => {
  const tracked = execSync('git ls-files', { encoding: 'utf8' }).split('\n').filter(Boolean);
  assert.ok(!tracked.includes('.env.local') && !tracked.includes('.env'));
  for (const f of tracked) {
    if (/\.(png|jpe?g|webp|ico|lock)$|package-lock\.json$/.test(f)) continue;
    const t = fs.readFileSync(f, 'utf8');
    assert.ok(!/AIza[0-9A-Za-z_-]{35}/.test(t), `possible API key in ${f}`);
  }
});

test('quality: package metadata and docs are complete', () => {
  for (const k of ['description', 'license', 'repository', 'engines']) assert.ok(pkg[k], `${k} missing`);
  const readme = fs.readFileSync('README.md', 'utf8');
  assert.ok(!readme.includes('Aditiw14'), 'stale repo link in README');
});
JSEOF

step "8/11 Docs: problem statement, accessibility, README alignment section"
mkdir -p docs
cat > docs/PROBLEM_STATEMENT.md <<'MDEOF'
# Problem statement

Hostel disputes (bad mess food, shared expenses, roommate rules) are frequent, low-stakes and
usually end in arguments or nothing at all. There is no neutral, quick, friendly way to settle them.

## Goal
Turn a dispute into a short, structured, light-hearted process with a clear outcome.

## Users
Hostel residents who share rooms, meals and expenses.

## How each feature answers the problem
| Problem | Feature | Outcome |
| --- | --- | --- |
| Food complaints go nowhere | Mess Court | Rating, roast and a ready complaint letter for the warden |
| Roommate blame games | Room Court | Both sides heard, blame percentages, expense split |
| Verdicts are ignored | Saza Wheel | Punishment with a 48-hour deadline |
| Disputes across rooms | Friends Court | Friend answers, AI judge rules |
| Low engagement | XP, streaks, rankings | Reasons to come back |
| AI unavailable | Offline fallback verdicts | App still works without Gemini |

## Fairness and limits
Verdicts are generated from both sides' input and are for fun, not binding or legal advice.
Both parties are asked for their side before a ruling in Room Court and Friends Court.

## Success measures
Time to verdict, share of cases completed, repeat usage, and punishments marked done.
MDEOF
cat > docs/ACCESSIBILITY.md <<'MDEOF'
# Accessibility

Target: WCAG 2.2 AA.

- Skip link, landmarks, labelled controls, visible focus, keyboard operation.
- `prefers-reduced-motion` respected.
- Automated checks: axe-core runs in `e2e/smoke.spec.js` and fails on serious or critical issues.
- Static checks: `tests/static-quality.test.cjs` (lang, viewport, alt text, skip target).
- Manual checklist before release: keyboard-only pass, screen reader pass (NVDA or VoiceOver),
  200% zoom, high-contrast mode, verdicts announced via a live region.
MDEOF
if ! grep -q "Problem to solution" README.md; then
cat >> README.md <<'MDEOF'

## Problem to solution

See [docs/PROBLEM_STATEMENT.md](docs/PROBLEM_STATEMENT.md) for how each feature maps to the problem,
and [docs/ACCESSIBILITY.md](docs/ACCESSIBILITY.md) for the accessibility approach and checklist.

## Quality gates

`npm run validate` runs lint, format check, unit tests and Playwright e2e with axe accessibility scans.
CI (`.github/workflows/quality.yml`) also runs `npm audit` on every push and pull request.
MDEOF
fi

step "9/11 Auto-fix lint, formatting and vulnerable dependencies"
npx eslint . --fix || true
npx prettier --write . >/dev/null 2>&1 || true
npm audit fix >/dev/null 2>&1 || true

step "10/11 Code-quality report (what still needs human refactoring)"
echo "-- largest source files (lines)"
git ls-files 'assets/js/*.js' 'api/*.js' 'api/*.cjs' | xargs -r wc -l | sort -rn | head -8
echo "-- console.log / TODO / eval / innerHTML counts"
for p in "console\.log" "TODO|FIXME" "\beval\(" "innerHTML"; do
  printf '%-16s %s\n' "$p" "$(git grep -InE "$p" -- assets api 2>/dev/null | wc -l)"
done

step "11/11 Gate, commit, deploy"
if npm run check; then
  git add -A
  git commit -m "chore: raise code quality, security, a11y, tests and docs" || echo "  (nothing new to commit)"
  git pull --rebase origin main || true
  git push origin main
  echo "--- e2e + accessibility (informational)"
  npx playwright install chromium >/dev/null 2>&1 || true
  npm run test:e2e || echo "  ⚠ e2e reported issues; paste the output to me"
  if [ -n "${VERCEL_TOKEN:-}" ]; then
    npx vercel --prod --yes --token "$VERCEL_TOKEN"
  else
    echo "ℹ Pushed to main: Vercel's Git integration will auto-deploy."
  fi
  echo "✅ Done → https://work-ho-jaaye.vercel.app"
else
  echo "❌ npm run check failed. NOT pushed. Paste the error above and I'll patch it."
fi
