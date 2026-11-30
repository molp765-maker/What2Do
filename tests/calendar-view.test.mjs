import test, {afterEach} from 'node:test';
import assert from 'node:assert/strict';
import {C, calView, enterCalendar, tlV} from '../js/features/calendar.js';
import {S} from '../js/storage/store.js';

const cells = h => (h.match(/class="cell /g) || []).length;
afterEach(() => { S.events = []; C.view = 'month'; });

test('month shows only the weeks it needs', () => {
  C.view = 'month';
  C.d = new Date(2026, 7, 10); assert.equal(cells(calView()), 42); // Aug 2026: 6 rows
  C.d = new Date(2026, 5, 10); assert.equal(cells(calView()), 35); // Jun 2026: 5 rows
  C.d = new Date(2027, 1, 10); assert.equal(cells(calView()), 28); // Feb 2027: 4 rows
});

test('month grid tells CSS how many rows it has', () => {
  C.view = 'month'; C.d = new Date(2026, 5, 10);
  assert.match(calView(), /class="month"[^>]*style="--rows:5"/);
});

test('every calendar level renders inside the zoom wrapper', () => {
  for (const v of ['month', 'week', 'day']) {
    C.view = v; C.d = new Date(2026, 10, 18);
    assert.match(calView(), new RegExp(`<div class="cal-zoom" data-level="${v}">`));
  }
});

test('day view uses taller hour rows than week view', () => {
  const d = new Date(2026, 10, 18);
  const day = tlV([d]);
  assert.match(day, /--hour:64px/);
  assert.match(day, /data-hour="64"/);
  const week = tlV(Array.from({length: 7}, (_, i) => new Date(2026, 10, 16 + i)));
  assert.match(week, /--hour:48px/);
  assert.match(week, /data-hour="48"/);
});

test('timed events are placed using the hour height of the view', () => {
  S.events = [{id: 'e1', title: 'Lunch', date: '2026-11-18', start: '14:00', end: '15:00', cat: 'personal'}];
  const day = tlV([new Date(2026, 10, 18)]);
  assert.match(day, /top:513px;height:62px/); // (14-6)*64+1, 64-2
});

test('week hour labels have a short form for phones', () => {
  const week = tlV(Array.from({length: 7}, (_, i) => new Date(2026, 10, 16 + i)));
  assert.match(week, /<span class="hl">9am<\/span><span class="hs">9a<\/span>/);
});

test('arriving on the calendar shows the month', () => {
  C.view = 'week';
  enterCalendar();
  assert.equal(C.view, 'month');
});

test('a notification link that asks for a day keeps the day view once', () => {
  C.view = 'day'; C.keepView = true;
  enterCalendar();
  assert.equal(C.view, 'day');
  enterCalendar();
  assert.equal(C.view, 'month');
});
