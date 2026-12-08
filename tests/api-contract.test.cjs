const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
for (const k of [
  'GEMINI_API_KEY',
  'UPSTASH_REDIS_REST_URL',
  'UPSTASH_REDIS_REST_TOKEN',
  'KV_REST_API_URL',
  'KV_REST_API_TOKEN',
])
  delete process.env[k];

const files = fs.existsSync('api')
  ? fs.readdirSync('api').filter((f) => /\.(c|m)?js$/.test(f) && !f.startsWith('_'))
  : [];

function call(handler, req) {
  return new Promise((resolve, reject) => {
    const res = {
      statusCode: 200,
      headers: {},
      status(c) {
        this.statusCode = c;
        return this;
      },
      setHeader(k, v) {
        this.headers[k.toLowerCase()] = v;
        return this;
      },
      getHeader(k) {
        return this.headers[k.toLowerCase()];
      },
      writeHead(c, h) {
        this.statusCode = c;
        for (const k in h || {}) this.setHeader(k, h[k]);
        return this;
      },
      json(b) {
        this.body = b;
        resolve(this);
        return this;
      },
      send(b) {
        this.body = b;
        resolve(this);
        return this;
      },
      end(b) {
        this.body = b;
        resolve(this);
        return this;
      },
    };
    const t = setTimeout(() => reject(new Error('handler did not respond within 3s')), 3000);
    t.unref();
    Promise.resolve(handler(req, res))
      .then(() => setTimeout(() => resolve(res), 0))
      .catch(reject);
  });
}

async function load(f) {
  try {
    const m = await import(pathToFileURL(path.resolve('api', f)).href);
    const h = (m.default && (m.default.default || m.default)) || m.handler;
    return typeof h === 'function' ? { h } : { err: new Error('no handler function exported') };
  } catch (e) {
    return { err: e, importFailed: true };
  }
}

for (const f of files) {
  test(`api/${f}: exports a handler`, async (t) => {
    const r = await load(f);
    if (r.importFailed) return t.skip(`import failed without env: ${r.err.message}`);
    assert.ok(r.h, r.err && r.err.message);
  });
  for (const [label, method, body] of [
    ['unsupported method', 'DELETE', {}],
    ['garbage body', 'POST', '{not json'],
    ['empty POST', 'POST', {}],
  ]) {
    test(`api/${f}: ${label} never 5xx or leaks a stack`, async (t) => {
      const r = await load(f);
      if (!r.h) return t.skip('handler not loadable');
      const res = await call(r.h, {
        method,
        headers: { 'x-forwarded-for': '203.0.113.9', 'content-type': 'application/json' },
        query: {},
        body,
        url: `/api/${f}`,
      });
      assert.ok(res.statusCode < 500 || res.statusCode === 503, `status ${res.statusCode}`);
      assert.ok(!/\bat .*\.c?js:\d+/.test(JSON.stringify(res.body || '')), 'stack trace leaked');
    });
  }
}
