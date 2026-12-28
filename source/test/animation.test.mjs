import test from 'node:test';
import assert from 'node:assert/strict';
import { animatePlayer } from '../src/animation.js';
import { P } from '../src/config.js';

function advance(p, ticks) {
  return Array.from({ length: ticks }, () => {
    animatePlayer(p);
    return p.animation.frame;
  });
}

test('turns through both profiles without mirroring the turn strip', () => {
  const p = { grounded: true, facing: -1, vx: -4 };
  const frames = advance(p, 12);
  assert.deepEqual([...new Set(frames)], [0,1,2,3,4,5,6,7]);
  assert.equal(p.animation.left, false);
  animatePlayer(p);
  assert.equal(p.animation.name, 'run');
  assert.equal(p.animation.left, true);
  p.facing = 1;
  assert.deepEqual(advance(p, 12), frames.reverse());
  animatePlayer(p);
  assert.equal(p.animation.left, false);
});

test('reverses mid-turn and allows immediate combat', () => {
  const p = { grounded: true, facing: -1, vx: 0 };
  const start = advance(p, 6);
  p.facing = 1;
  assert.deepEqual(advance(p, 6), start.reverse());
  p.facing = -1;
  advance(p, 3);
  p.parryT = P.parryTicks;
  animatePlayer(p);
  assert.equal(p.animation.name, 'parry');
  assert.equal(p.animation.left, true);
  p.parryT = 0;
  p.atkT = P.attackTicks;
  animatePlayer(p);
  assert.equal(p.animation.name, 'attack');
});
