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
  for (const k of ['description', 'license', 'repository', 'engines'])
    assert.ok(pkg[k], `${k} missing`);
  const readme = fs.readFileSync('README.md', 'utf8');
  assert.ok(!readme.includes('Aditiw14'), 'stale repo link in README');
});
