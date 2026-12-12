// Loose type (X) and bare Naskah (%) from the story update.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Level, SOLID, EMPTY } from '../src/level.js';
import { syllables, COPY_LINE, TYPO } from '../src/story.js';

const ROOM = `
######
#X%  #
######
`;

test('loose type is solid until FRG breaks it', () => {
  const lv = new Level(ROOM);
  assert.equal(lv.get(1, 1), SOLID);
  assert.ok(lv.brittle(1, 1));
  assert.ok(lv.smash(1, 1));
  assert.equal(lv.get(1, 1), EMPTY);
  assert.ok(!lv.smash(1, 1), 'breaks only once');
  assert.ok(!lv.smash(0, 0), 'stone does not break');
});

test('bare Naskah is decoration you walk through', () => {
  const lv = new Level(ROOM);
  assert.equal(lv.get(2, 1), EMPTY);
  assert.ok(lv.ink(2, 1));
});

test('FRG from the start, CUR once found', () => {
  assert.deepEqual(syllables({}), ['FRG']);
  assert.deepEqual(syllables({ dash: true }), ['FRG', 'CUR']);
});

test('the typo changes the meaning of the copied line', () => {
  assert.equal(COPY_LINE.slice(0, -1) + TYPO, 'MAKA KITAB INI TAMAK');
});
