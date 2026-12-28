import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dashInk, deflect, fracture } from '../src/ink.js';
import { fx, updateFx } from '../src/fx.js';
import { TICK } from '../src/config.js';

test('lethal impacts release a ring and more ink than a wound', () => {
  const enemy = { x: 2, y: 1, w: 1, h: 1, type: 'crawler' };
  fracture(enemy, 1, false);
  const wound = fx.parts.splice(0);
  assert.ok(!wound.some(q => q.kind === 'ring'));
  fracture(enemy, -1, true);
  assert.ok(fx.parts.length > wound.length);
  assert.ok(fx.parts.some(q => q.kind === 'ring'));
  assert.ok(fx.parts.some(q => q.kind === 'glyph' && q.ch));
  fx.parts.length = 0;
});

test('dash ink moves opposite the player and all marks expire', () => {
  for (const facing of [-1, 1]) {
    dashInk({ x: 0, y: 0, w: .8, h: 1.8, dashT: 3, facing });
    assert.ok(fx.parts.some(q => q.kind === 'glyph'));
    assert.ok(fx.parts.every(q => q.vx * facing < 0));
    fx.parts.length = 0;
  }
  deflect(3, 2, 1);
  assert.ok(fx.parts.some(q => q.kind === 'seal'));
  fracture({ x: 1, y: 1, w: 3.6, h: 2.4, type: 'boss' }, 1, true);
  for (let i = 0; i < 40; i++) updateFx(TICK);
  assert.deepEqual(fx.parts, []);
});
