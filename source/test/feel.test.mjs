// Headless checks of the jump feel and the grace windows (see the platformer skill).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Level } from '../src/level.js';
import { createPlayer, updatePlayer } from '../src/player.js';
import { P, TICK } from '../src/config.js';

const ROOM = `
##############################
#                            #
#                            #
#                            #
#                            #
#                            #
#                            #
#                            #
#                            #
#                            #
#                            #
#                            #
#                            #
#           ====             #
#                            #
#   P                        #
#########          ##########
#########^^^^^^^^^^##########
##############################`;

const none = () => ({ left: false, right: false, up: false, down: false, jumpHeld: false, jumpPressed: false, attackPressed: false, dashPressed: false, parryPressed: false });
function setup() {
  const lv = new Level(ROOM), p = createPlayer(lv.spawn), events = [];
  const step = (inp = {}) => updatePlayer(p, { ...none(), ...inp }, lv, (e) => events.push(e));
  for (let i = 0; i < 5; i++) step(); // settle on the floor
  return { lv, p, step, events };
}

// Hold jump for `hold` ticks, then release; return apex height (tiles) and time to apex (s).
function jump(hold, fullJump = false) {
  const { p, step } = setup();
  const y0 = p.y; let minY = y0, apexT = 0;
  for (let t = 0; t < 120; t++) {
    step({ jumpPressed: t === 0, jumpHeld: t < hold, fullJump: fullJump && t === 0 });
    if (p.y < minY) { minY = p.y; apexT = t + 1; }
    if (t > 2 && p.grounded) break;
  }
  return { height: y0 - minY, apex: apexT * TICK };
}

test('full jump reaches about 4 tiles in about 0.35 s', () => {
  const j = jump(999);
  console.log(`  full jump: ${j.height.toFixed(2)} tiles, apex ${j.apex.toFixed(3)} s`);
  assert.ok(j.height > 3.6 && j.height < 4.4, `height ${j.height}`);
  assert.ok(j.apex > 0.3 && j.apex < 0.45, `apex ${j.apex}`);
});

test('a tap gives a short hop (15-60% of a full jump)', () => {
  const full = jump(999).height, tap = jump(1).height;
  console.log(`  tap hop: ${tap.toFixed(2)} tiles (${((tap / full) * 100).toFixed(0)}%)`);
  assert.ok(tap / full > 0.15 && tap / full < 0.6);
});

test('coyote time: a jump still works a few ticks after walking off a ledge', () => {
  for (const [n, expect] of [[P.coyoteTicks, true], [P.coyoteTicks + 1, false]]) {
    const { p, step } = setup();
    p.x = 8.0 - p.w - 0.05; // just left of the ledge edge (x = 9)
    let off = -1;
    for (let t = 0; t < 60 && off < 0; t++) { step({ right: true }); if (!p.grounded) off = 0; }
    for (let t = 0; t < n - 1; t++) step({ right: true });
    step({ right: true, jumpPressed: true, jumpHeld: true });
    assert.equal(p.vy < 0, expect, `pressed ${n} ticks after leaving the ledge`);
  }
});

test('jump buffer: pressing just before landing still jumps', () => {
  const { p, step } = setup();
  step({ jumpPressed: true, jumpHeld: true });
  let t = 0;
  while (p.vy <= 0 && t++ < 100) step({ jumpHeld: true });       // rise
  // fall until a few ticks before landing, then press
  while (p.y + p.h < 15.6 && t++ < 200) step();
  step({ jumpPressed: true, jumpHeld: true });
  let jumped = false;
  for (let i = 0; i < P.bufferTicks + 2; i++) { step({ jumpHeld: true }); if (p.vy < -5) jumped = true; }
  assert.ok(jumped, 'buffered press should fire on landing');
});

test('one-way platform: jump up through it and land on top', () => {
  const { p, step } = setup();
  p.x = 12.2;
  step({ jumpPressed: true, jumpHeld: true });
  for (let t = 0; t < 80; t++) step({ jumpHeld: true });
  assert.ok(p.grounded && Math.abs(p.y + p.h - 13) < 1e-6, `stood at ${p.y + p.h}`);
});

test('down-slash on spikes bounces the player up (pogo)', () => {
  const { p, step, events } = setup();
  p.x = 13; p.y = 13; p.vy = 5; p.grounded = false; // above the spike pit
  let t = 0;
  while (p.y + p.h < 16.4 && t++ < 60) step();
  step({ down: true, attackPressed: true });
  for (let i = 0; i < 4; i++) step({ down: true });
  assert.ok(events.includes('pogo') && p.vy < 0, 'should bounce');
});

test('plunge: down + jump in the air dives fast and lands with a shock', () => {
  const { p, step, events } = setup();
  step({ jumpPressed: true, jumpHeld: true });
  for (let t = 0; t < 12; t++) step({ jumpHeld: true });
  step({ down: true, jumpPressed: true });
  for (let t = 0; t < P.plungeHang + 2; t++) step({ down: true });
  assert.equal(p.plunge, 2, 'diving');
  assert.ok(p.vy >= P.plungeSpeed - 1e-6, `vy ${p.vy}`);
  for (let t = 0; t < 30 && !events.includes('plungeLand'); t++) step();
  assert.ok(events.includes('plungeLand') && p.grounded && p.landLag > 0);
  step({ jumpPressed: true, jumpHeld: true });
  assert.ok(p.vy >= 0, 'no jump during landing lag');
});

test('parry opens a short window and has a cooldown', () => {
  const { p, step, events } = setup();
  step({ parryPressed: true });
  assert.ok(p.parryT > 0 && events.includes('parry'));
  for (let t = 0; t < P.parryTicks; t++) step();
  assert.equal(p.parryT, 0);
  step({ parryPressed: true });
  assert.equal(p.parryT, 0, 'still cooling down');
});

test('one touch gives a full jump without holding or changing keyboard taps', () => {
  assert.deepEqual(jump(0, true), jump(999));
  assert.ok(jump(0).height < jump(0, true).height);
});
