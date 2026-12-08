import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';

await import(pathToFileURL(path.join(process.cwd(), 'assets/js/95-google-calendar.js')).href);
const { buildCalendarUrl } = globalThis.RoomCoGoogle;
const now = new Date('2026-01-01T00:00:00Z');

test('builds a Google Calendar template link 48h ahead', () => {
  const url = buildCalendarUrl({ title: 'Wash dishes', hours: 48, now });
  assert.ok(url.startsWith('https://calendar.google.com/calendar/render?action=TEMPLATE'));
  assert.ok(url.includes('dates=20260103T000000Z/20260103T003000Z'));
  assert.ok(url.includes(encodeURIComponent('Saza deadline: Wash dishes')));
});

test('encodes untrusted titles and clamps hours', () => {
  const url = buildCalendarUrl({ title: 'a&evil=1', hours: 999, now });
  assert.ok(!url.includes('&evil=1'));
  assert.ok(url.includes('dates=20260108T000000Z'));
});

test('empty title falls back to a default', () => {
  assert.ok(buildCalendarUrl({ title: '', now }).includes('Punishment'));
});
