import test from 'node:test';
import assert from 'node:assert/strict';
import {LEVELS, HOUR_PX, nextLevel, zoomTarget, decide, rubber, monthRows, mapRect, scaleAbout} from '../js/core/calzoom.js';
import {ymd} from '../js/core/utils.js';

test('levels run month to week to day', () => {
  assert.deepEqual(LEVELS, ['month', 'week', 'day']);
});

test('nextLevel steps one level and stops at the ends', () => {
  assert.equal(nextLevel('month', 1), 'week');
  assert.equal(nextLevel('week', 1), 'day');
  assert.equal(nextLevel('day', 1), null);
  assert.equal(nextLevel('month', -1), null);
  assert.equal(nextLevel('day', -1), 'week');
  assert.equal(nextLevel('week', -1), 'month');
});

test('zoomTarget lands on the anchor date at the next level', () => {
  const t = zoomTarget('week', 1, new Date(2026, 10, 18));
  assert.equal(t.view, 'day');
  assert.equal(ymd(t.date), '2026-11-18');
  const m = zoomTarget('month', 1, new Date(2026, 10, 3));
  assert.equal(m.view, 'week');
  assert.equal(ymd(m.date), '2026-11-03');
  assert.equal(zoomTarget('day', 1, new Date()), null);
});

test('decide commits past thresholds, on flicks, and otherwise springs back', () => {
  assert.equal(decide(1.4, 0), 'in');
  assert.equal(decide(1.35, 0), 'in');
  assert.equal(decide(0.7, 0), 'out');
  assert.equal(decide(0.75, 0), 'out');
  assert.equal(decide(1.1, 0), 'back');
  assert.equal(decide(1.1, 0.006), 'in');
  assert.equal(decide(0.95, -0.006), 'out');
});

test('rubber resists only in a direction that is not allowed', () => {
  assert.equal(rubber(1.5, false, true), 1.175);
  assert.equal(rubber(1.5, true, true), 1.5);
  assert.equal(rubber(0.5, true, false), 0.825);
  assert.equal(rubber(0.5, true, true), 0.5);
});

test('monthRows counts Monday-start weeks the month needs', () => {
  assert.equal(monthRows(2026, 1), 5); // Feb 2026 starts on a Sunday
  assert.equal(monthRows(2026, 5), 5); // June 2026 starts on a Monday
  assert.equal(monthRows(2026, 7), 6); // Aug 2026 starts on a Saturday, 31 days
  assert.equal(monthRows(2027, 1), 4); // Feb 2027 starts on a Monday, 28 days
});

test('day hours are taller than week hours', () => {
  assert.deepEqual(HOUR_PX, {day: 64, week: 48});
});

test('mapRect moves one screen region onto another for an element with origin at its top-left', () => {
  const box = {left: 100, top: 50, width: 800, height: 600};
  // squeeze the whole view into a week row
  assert.deepEqual(mapRect(box, box, {left: 100, top: 250, width: 800, height: 100}), {tx: 0, ty: 200, sx: 1, sy: 1 / 6});
  // blow a cell up to fill the view
  assert.deepEqual(mapRect(box, {left: 300, top: 150, width: 200, height: 100}, box), {tx: -800, ty: -600, sx: 4, sy: 6});
});

test('live scale about a point becomes a top-left-origin transform', () => {
  assert.deepEqual(scaleAbout(2, 10, 20), {tx: -10, ty: -20, sx: 2, sy: 2});
  assert.deepEqual(scaleAbout(1, 10, 20), {tx: 0, ty: 0, sx: 1, sy: 1});
});
