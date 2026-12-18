import {test} from 'node:test';
import assert from 'node:assert/strict';
import {publishDay} from '../lib/publish-day.js';

test('publish day keeps Friday evening and Saturday morning in separate Eastern days',()=>{
  assert.equal(publishDay('2026-12-19T01:30:00Z'),'2026-12-18');
  assert.equal(publishDay('2026-12-19T15:15:00Z'),'2026-12-19');
});

test('publish day follows Eastern daylight saving time',()=>{
  assert.equal(publishDay('2026-07-11T00:30:00Z'),'2026-07-10');
  assert.equal(publishDay('2026-07-11T14:15:00Z'),'2026-07-11');
});
