import { P, TICK, G_RISE, V_JUMP } from './config.js';
import { moveX, moveY, fitsAt, touchesTile } from './physics.js';
import { SPIKE, SOLID } from './level.js';

const approach = (v, t, a) => (v < t ? Math.min(v + a, t) : Math.max(v - a, t));

export function createPlayer(spawn) {
  const p = {
    w: P.w, h: P.h, vx: 0, vy: 0, facing: 1, grounded: false, hitWall: 0, hitCeil: false,
    airT: 99, buffer: 0, jumping: false, dropT: 0,
    dashT: 0, dashCd: 0, airDash: true,
    atkT: 0, atkCd: 0, atkDir: 'side', hitIds: new Set(), atkBounced: false, recoilT: 0,
    hp: P.maxHp, inv: 0, knockT: 0, anim: 0,
    jump: { on: false, startY: 0, minY: 0, t: 0, apexT: 0, height: 0, apexTime: 0 },
  };
  placeAt(p, spawn);
  p.safe = { x: p.x, y: p.y };
  return p;
}

export function placeAt(p, spawn) {
  p.x = spawn.x - P.w / 2; p.y = spawn.y - P.h; p.ox = p.x; p.oy = p.y;
  p.vx = p.vy = 0; p.dashT = p.knockT = p.atkT = p.recoilT = 0;
}

// The sword's hitbox while the swing is active, or null.
export function attackBox(p) {
  if (!p.atkT) return null;
  const t = P.attackTicks - p.atkT;
  if (t < P.attackFrom || t > P.attackTo) return null;
  const cx = p.x + p.w / 2;
  if (p.atkDir === 'up') return { x: cx - 1.1, y: p.y - 2.2, w: 2.2, h: 2.4 };
  if (p.atkDir === 'down') return { x: cx - 1.1, y: p.y + p.h - 0.2, w: 2.2, h: 2.4 };
  return p.facing > 0 ? { x: p.x + p.w, y: p.y - 0.2, w: 2.4, h: 2.2 } : { x: p.x - 2.4, y: p.y - 0.2, w: 2.4, h: 2.2 };
}

// Bounce off something hit with a down-slash.
export function pogo(p) {
  p.vy = -V_JUMP * P.pogoMul; p.airDash = true; p.jumping = false; p.atkBounced = true;
}

// Push back after a sideways hit lands.
export function recoil(p) {
  p.vx = -p.facing * P.recoil; p.recoilT = P.recoilTicks;
}

export function hurt(p, fromX) {
  if (p.inv > 0) return false;
  p.hp--; p.inv = P.iframes; p.knockT = P.knockTicks;
  const dir = Math.sign(p.x + p.w / 2 - fromX) || -p.facing;
  p.vx = dir * P.knockX; p.vy = -P.knockY;
  p.dashT = 0; p.atkT = 0; p.jumping = false;
  return true;
}

// inp: { left, right, up, down, jumpHeld, jumpPressed, attackPressed, dashPressed }
// emit(name) reports events (jump, land, dash, swing, pogo, spike) to the game.
export function updatePlayer(p, inp, lv, emit = () => {}) {
  p.anim++;
  if (inp.jumpPressed) p.buffer = P.bufferTicks; else if (p.buffer > 0) p.buffer--;
  p.airT = p.grounded ? 0 : p.airT + 1; // ticks since we last stood on something
  if (p.dashCd > 0) p.dashCd--;
  if (p.atkCd > 0) p.atkCd--;
  if (p.atkT > 0) p.atkT--;
  if (p.inv > 0) p.inv--;
  const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);

  // dash
  if (inp.dashPressed && !p.dashCd && !p.dashT && !p.knockT && (p.grounded || p.airDash)) {
    if (dir) p.facing = dir;
    p.dashT = P.dashTicks; p.atkT = 0; p.jumping = false; p.recoilT = 0;
    if (!p.grounded) p.airDash = false;
    emit('dash');
  }

  // horizontal control
  if (p.knockT > 0) p.knockT--;
  else if (p.dashT > 0) {
    p.dashT--; p.vx = p.facing * P.dashSpeed; p.vy = 0;
    if (!p.dashT) { p.vx = p.facing * P.runSpeed; p.dashCd = P.dashCooldown; }
  } else if (p.recoilT > 0) {
    p.recoilT--; p.vx *= 0.8;
  } else {
    if (dir && !p.atkT) p.facing = dir;
    const acc = (P.runSpeed / (dir ? P.accelTicks : P.decelTicks)) * (p.grounded ? 1 : P.airControl);
    p.vx = approach(p.vx, dir * P.runSpeed, acc);
  }

  // drop through a one-way platform with down + jump
  if (inp.down && p.buffer > 0 && p.grounded && !standingOnRock(p, lv)) {
    p.dropT = 10; p.buffer = 0; p.airT = 99;
  }

  // jump (buffered press + coyote time)
  if (!p.dashT && !p.knockT && p.buffer > 0 && p.airT <= P.coyoteTicks) {
    p.vy = -V_JUMP; p.buffer = 0; p.airT = 99; p.jumping = true; p.grounded = false;
    Object.assign(p.jump, { on: true, startY: p.y, minY: p.y, t: 0, apexT: 0 });
    emit('jump');
  }
  if (p.jumping && !inp.jumpHeld && p.vy < 0) { p.vy *= P.cutMul; p.jumping = false; }
  if (p.vy >= 0) p.jumping = false;

  // gravity: heavier on the way down, lighter at the apex while jump is held
  if (!p.dashT) {
    let g = p.vy < 0 ? G_RISE : G_RISE * P.fallMul;
    if (inp.jumpHeld && Math.abs(p.vy) < V_JUMP * P.apexHangFrac) g *= P.apexHangMul;
    p.vy = Math.min(p.vy + g * TICK, P.termVel);
  }

  // move and collide
  const wasGrounded = p.grounded;
  moveX(p, p.vx * TICK, lv);
  if (p.hitWall && !p.dashT) p.vx = 0;
  const dy = p.vy * TICK, wantY = p.y + dy;
  moveY(p, dy, lv, p.dropT > 0);
  if (p.dropT > 0) p.dropT--;
  if (p.hitCeil && !cornerCorrect(p, lv, wantY)) { p.vy = 0; p.jumping = false; }
  if (p.grounded) {
    p.vy = 0; p.airDash = true;
    if (!wasGrounded) {
      emit('land');
      if (p.jump.on) { p.jump.on = false; p.jump.height = p.jump.startY - p.jump.minY; p.jump.apexTime = p.jump.apexT * TICK; }
    }
  }
  if (p.jump.on) {
    p.jump.t++;
    if (p.y < p.jump.minY) { p.jump.minY = p.y; p.jump.apexT = p.jump.t; }
    if (p.vy > 0 && p.jump.t > 400) p.jump.on = false;
  }

  // attack
  if (inp.attackPressed && !p.atkCd && !p.dashT && !p.knockT) {
    p.atkDir = inp.up ? 'up' : inp.down && !p.grounded ? 'down' : 'side';
    p.atkT = P.attackTicks; p.atkCd = P.attackCooldown; p.hitIds = new Set(); p.atkBounced = false;
    emit('swing');
  }
  const box = attackBox(p);
  if (box && p.atkDir === 'down' && !p.atkBounced && touchesTile(lv, box, SPIKE)) { pogo(p); emit('pogo'); }

  // spikes
  const body = { x: p.x + 0.15, y: p.y + 0.3, w: p.w - 0.3, h: p.h - 0.3 };
  if (touchesTile(lv, body, SPIKE)) emit('spike');
  else if (p.grounded && !p.dashT && safeGround(p, lv)) p.safe = { x: p.x, y: p.y };
}

function standingOnRock(p, lv) {
  const r = Math.floor(p.y + p.h + 0.01);
  for (let x = Math.floor(p.x); x <= Math.floor(p.x + p.w - 1e-4); x++) if (lv.solid(x, r)) return true;
  return false;
}

// both feet on rock and no spikes right next to us
function safeGround(p, lv) {
  const r = Math.floor(p.y + p.h + 0.01);
  if (!lv.solid(Math.floor(p.x), r) || !lv.solid(Math.floor(p.x + p.w), r)) return false;
  return !touchesTile(lv, { x: p.x - 1, y: p.y, w: p.w + 2, h: p.h + 1 }, SPIKE);
}

// Nudge sideways around a ceiling corner instead of bonking.
function cornerCorrect(p, lv, wantY) {
  for (let s = 0.05; s <= P.corner + 1e-6; s += 0.05) {
    for (const d of [-1, 1]) {
      if (fitsAt(lv, p.x + d * s, wantY, p.w, p.h)) { p.x += d * s; p.y = wantY; p.hitCeil = false; return true; }
    }
  }
  return false;
}
