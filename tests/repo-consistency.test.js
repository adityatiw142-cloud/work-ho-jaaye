'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

test('index.html references only local assets that exist', () => {
  const refs = [...read('index.html').matchAll(/(?:src|href)="\/?(assets\/[^"?#]+)"/g)].map(
    (match) => match[1]
  );
  assert.ok(refs.length > 0, 'expected index.html to load files from assets/');
  for (const ref of refs) {
    assert.ok(fs.existsSync(path.join(root, ref)), `${ref} is referenced but missing`);
  }
});

test('package.json carries the metadata a reviewer expects', () => {
  const pkg = JSON.parse(read('package.json'));
  for (const key of ['name', 'version', 'license', 'description', 'repository', 'engines']) {
    assert.ok(pkg[key], `package.json is missing ${key}`);
  }
  assert.ok(pkg.scripts.check, 'package.json needs a check script');
});

test('no API keys or tokens are committed in app source', () => {
  const pattern = /AIza[0-9A-Za-z_-]{35}|ghp_[0-9A-Za-z]{36}/;
  const files = [...walk(path.join(root, 'api')), ...walk(path.join(root, 'assets'))].filter(
    (file) => /\.(js|cjs|mjs|css|json|html)$/.test(file)
  );
  files.push(path.join(root, 'index.html'));
  for (const file of files) {
    assert.doesNotMatch(fs.readFileSync(file, 'utf8'), pattern, `secret-like string in ${file}`);
  }
});
