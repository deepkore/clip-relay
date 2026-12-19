import {test} from 'node:test';
import assert from 'node:assert/strict';
import {publishDay,previousMonthDay} from '../lib/publish-day.js';

test('publish day keeps Friday evening and Saturday morning in separate Eastern days',()=>{
  assert.equal(publishDay('2026-12-19T01:30:00Z'),'2026-12-18');
  assert.equal(publishDay('2026-12-19T15:15:00Z'),'2026-12-19');
});

test('publish day follows Eastern daylight saving time',()=>{
  assert.equal(publishDay('2026-07-11T00:30:00Z'),'2026-07-10');
  assert.equal(publishDay('2026-07-11T14:15:00Z'),'2026-07-11');
});

test('previousMonthDay clamps month-end dates in Eastern time',()=>{
  assert.equal(previousMonthDay('2026-12-31T08:00:00Z'),'2026-11-30');
  assert.equal(previousMonthDay('2026-03-31T15:00:00Z'),'2026-02-28');
  assert.equal(previousMonthDay('2024-03-31T15:00:00Z'),'2024-02-29');
  assert.equal(previousMonthDay('2026-05-31T15:00:00Z'),'2026-04-30');
  assert.equal(previousMonthDay('2027-01-31T15:00:00Z'),'2026-12-31');
  assert.equal(previousMonthDay('2027-01-01T08:00:00Z'),'2026-12-01');
  assert.equal(previousMonthDay('2026-12-31T04:59:59Z'),'2026-11-30');
});
