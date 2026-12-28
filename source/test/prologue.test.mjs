import test from 'node:test';
import assert from 'node:assert/strict';
import { copyLetter, keys, original, prisonMap, wall } from '../src/prologue.js';
import { Level } from '../src/level.js';
import { ROOMS, START_ROOM } from '../src/rooms.js';

test('keyboard and touch can copy the line with exactly one corrupted final letter', () => {
  let line = '';
  for (const letter of original.replaceAll(' ', '')) {
    assert.ok(keys.includes(letter));
    assert.equal(copyLetter(line, 'X'), line);
    assert.equal(copyLetter(line, 'Enter'), line);
    line = copyLetter(line, letter.toLowerCase());
  }
  assert.equal(line, 'HAPUSLAH DOS@');
  assert.equal(copyLetter(line, 'A'), line);
});

test('FRG closes the starting cell without changing the rest of the map', () => {
  const room = ROOMS.find(r => r.id === START_ROOM);
  const start = new Level(room.map), locked = new Level(prisonMap(room.map));
  assert.deepEqual(locked.spawn, start.spawn);
  assert.deepEqual(locked.things, start.things);
  for (let y=0; y<start.h; y++) for (let x=0; x<start.w; x++) {
    const seal = x === wall.x && y >= wall.y && y < wall.y + wall.h;
    assert.equal(locked.solid(x,y), seal || start.solid(x,y));
  }
});
