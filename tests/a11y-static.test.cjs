const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const html = fs.readFileSync('index.html', 'utf8');
test('has <main> landmark', () => assert.match(html, /<main\b/i));
test('no empty unlabeled buttons', () =>
  assert.strictEqual(
    (html.match(/<button\b(?![^>]*aria-label)[^>]*>\s*<\/button>/gi) || []).length,
    0
  ));
test('no positive tabindex', () => assert.ok(!/tabindex=["']?[1-9]/i.test(html)));
test('lang and viewport set', () => {
  assert.match(html, /<html[^>]*\blang=/i);
  assert.match(html, /name=["']viewport["']/i);
});
test('target=_blank links are noopener', () => {
  for (const m of html.match(/<a\b[^>]*target=["']_blank["'][^>]*>/gi) || [])
    assert.match(m, /rel=["'][^"']*noopener/i, m);
});
