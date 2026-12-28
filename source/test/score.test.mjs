import test from 'node:test';
import assert from 'node:assert/strict';
import { scores } from '../src/score.js';
import { ROOMS } from '../src/rooms.js';

test('every room has a distinct playable four-bar phrase', () => {
  const phrases = new Set();
  for (const room of ROOMS) {
    const score = scores[room.id];
    assert.ok(score, room.id);
    assert.ok(score.bpm > 0 && Number.isFinite(score.tonic));
    assert.equal(score.bass.length, 4);
    const bars = new Set();
    for (const [beat, interval] of score.tune) {
      assert.ok(beat >= 0 && beat < 16 && Number.isFinite(interval));
      bars.add(Math.floor(beat / 4));
    }
    assert.equal(bars.size, 4);
    phrases.add(JSON.stringify(score.tune));
  }
  assert.equal(phrases.size, ROOMS.length);
});
