const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const { execSync } = require('child_process');
const v = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
const flat = (v.headers || []).flatMap((h) =>
  (h.headers || []).map((x) => ({ source: h.source, ...x }))
);
const get = (k) => (flat.find((x) => x.key.toLowerCase() === k.toLowerCase()) || {}).value || '';

test('CSP has no unsafe-eval and locks frames/objects', () => {
  const c = get('content-security-policy');
  assert.ok(c, 'CSP missing');
  assert.ok(!/unsafe-eval/.test(c));
  assert.match(c, /object-src 'none'/);
  assert.match(c, /frame-ancestors 'none'/);
  const s = (c.match(/script-src([^;]*)/) || [])[1] || '';
  assert.ok(!/\*/.test(s), 'wildcard in script-src');
});
test('core headers present', () => {
  for (const k of [
    'x-content-type-options',
    'x-frame-options',
    'strict-transport-security',
    'referrer-policy',
  ])
    assert.ok(get(k), k);
});
test('API responses are not cached', () => {
  assert.ok(flat.some((x) => x.source.startsWith('/api') && /no-store/.test(x.value)));
});
test('env files are not tracked by git', () => {
  const t = execSync('git ls-files', { encoding: 'utf8' }).split('\n');
  assert.ok(!t.includes('.env') && !t.includes('.env.local'));
});
