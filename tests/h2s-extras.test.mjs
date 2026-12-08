import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

const root = process.cwd();

test('health endpoint returns ok JSON and rejects POST', async () => {
  const mod = await import(pathToFileURL(path.join(root, 'api/health.js')).href);
  const handler = mod.default;
  const mk = (method) => ({
    method,
    statusCode: 0,
    headers: {},
    body: '',
    setHeader(k, v) {
      this.headers[k] = v;
    },
    end(b) {
      this.body = b;
    },
  });
  const ok = mk('GET');
  handler({ method: 'GET' }, ok);
  assert.equal(ok.statusCode, 200);
  assert.equal(JSON.parse(ok.body).status, 'ok');
  const bad = mk('POST');
  handler({ method: 'POST' }, bad);
  assert.equal(bad.statusCode, 405);
});

test('service worker never intercepts the API', () => {
  const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  assert.match(sw, /startsWith\('\/api\/'\)/);
});

test('index.html registers the worker and links the manifest', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.ok(html.includes('sw-register.js'));
  assert.match(html, /rel=["']manifest["']/);
});

test('vercel.json keeps core security headers', () => {
  const vj = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
  const keys = vj.headers.flatMap((h) => h.headers.map((x) => x.key.toLowerCase()));
  assert.ok(keys.includes('x-content-type-options'));
  assert.ok(keys.includes('cross-origin-opener-policy'));
});
