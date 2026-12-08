const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync('index.html', 'utf8');

test('index.html basics', () => {
  assert.match(html, /<html[^>]*\blang=/i);
  assert.match(html, /name=["']viewport["']/i);
  assert.match(html, /<title>[^<]+<\/title>/i);
  assert.match(html, /name=["']description["']/i);
  assert.strictEqual((html.match(/<h1[\s>]/gi) || []).length, 1, 'exactly one h1');
});

test('every img has alt', () => {
  for (const m of html.match(/<img\b[^>]*>/gi) || []) assert.match(m, /\balt=/i, m);
});

test('local scripts and styles exist', () => {
  const refs = [...html.matchAll(/(?:src|href)=["']([^"':#?]+\.(?:js|css))["']/gi)].map(
    (m) => m[1]
  );
  for (const r of refs)
    assert.ok(fs.existsSync(path.join('.', r.replace(/^\//, ''))), `missing ${r}`);
});

test('vercel.json is valid and has security headers', () => {
  const v = JSON.parse(fs.readFileSync('vercel.json', 'utf8'));
  const keys = JSON.stringify(v.headers || []).toLowerCase();
  for (const k of [
    'x-content-type-options',
    'strict-transport-security',
    'content-security-policy',
  ])
    assert.ok(keys.includes(k), k);
});

test('no API keys committed', () => {
  const skip = new Set(['node_modules', '.git']);
  const walk = (d) =>
    fs
      .readdirSync(d, { withFileTypes: true })
      .flatMap((e) =>
        skip.has(e.name)
          ? []
          : e.isDirectory()
            ? walk(path.join(d, e.name))
            : [path.join(d, e.name)]
      );
  for (const f of walk('.')) {
    if (/\.(png|jpe?g|webp|ico|lock)$/i.test(f) || f.endsWith('package-lock.json')) continue;
    assert.ok(!/AIza[0-9A-Za-z_-]{35}/.test(fs.readFileSync(f, 'utf8')), `key-like string in ${f}`);
  }
});
