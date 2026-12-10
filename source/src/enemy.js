// Enemies and their projectiles. Every enemy has a box (x, y, w, h), hp and a flash timer;
// update(e, lv, w) gets the world: { player, shots, emit }.
import { TICK, G_RISE } from './config.js';
import { moveX, moveY } from './physics.js';
import { SOLID, ONEWAY } from './level.js';

export const KINDS = {
  crawler: { w: 1.6, h: 1, hp: 3, knock: 9 },
  flyer: { w: 1.2, h: 0.9, hp: 2, knock: 11 },
  spitter: { w: 1.2, h: 1.2, hp: 3, knock: 0 },
  boss: { w: 3.6, h: 2.4, hp: 24, knock: 0 },
};
const RESPAWN_TICKS = 600;

export function createEnemy(def) {
  const e = { def, type: def.type, anim: 0, ...KINDS[def.type] };
  resetEnemy(e);
  return e;
}

export function resetEnemy(e) {
  Object.assign(e, {
    x: e.def.x - e.w / 2, y: e.def.y - e.h - (e.type === 'flyer' ? 0.6 : 0), vx: 0, vy: 0, dir: -1, knockVx: 0,
    hp: KINDS[e.type].hp, flash: 0, dead: false, respawn: 0, grounded: false, cd: 90, wind: 0, aggro: false,
    state: 'sleep', t: 0, phase: 1, stun: 0,
  });
  e.ox = e.x; e.oy = e.y;
}

const centre = (b) => [b.x + b.w / 2, b.y + b.h / 2];
export function shoot(w, x, y, vx, vy, kind = 'orb') {
  w.shots.push({ kind, x: x - 0.25, y: y - 0.25, ox: x - 0.25, oy: y - 0.25, w: kind === 'wave' ? 0.9 : 0.5, h: kind === 'wave' ? 0.7 : 0.5, vx, vy, life: 360 });
}

export function updateEnemy(e, lv, w) {
  if (e.dead) { if (e.type !== 'boss' && --e.respawn <= 0) resetEnemy(e); return; }
  e.anim++;
  if (e.flash > 0) e.flash--;
  e.knockVx *= 0.82;
  if (e.stun > 0 && e.type !== 'boss') {
    // staggered by a parry: slide back, fall, do nothing else
    e.stun--;
    moveX(e, e.knockVx * TICK, lv);
    if (e.type !== 'flyer') { e.vy = Math.min(e.vy + G_RISE * TICK, 20); moveY(e, e.vy * TICK, lv); if (e.grounded) e.vy = 0; }
    return;
  }
  UPDATE[e.type](e, lv, w);
}

const UPDATE = {
  crawler(e, lv) {
    if (e.grounded && Math.abs(e.knockVx) < 1) {
      const ax = Math.floor(e.dir > 0 ? e.x + e.w + 0.05 : e.x - 0.05);
      const floor = lv.get(ax, Math.floor(e.y + e.h + 0.05));
      if ((floor !== SOLID && floor !== ONEWAY) || lv.solid(ax, Math.floor(e.y + e.h / 2))) e.dir = -e.dir;
    }
    e.vx = e.dir * 2.5 + e.knockVx;
    e.vy = Math.min(e.vy + G_RISE * 1.5 * TICK, 20);
    moveX(e, e.vx * TICK, lv);
    moveY(e, e.vy * TICK, lv);
    if (e.grounded) e.vy = 0;
  },

  // a moth: drifts in place until you come close, then chases you through the air
  flyer(e, lv, w) {
    const [px, py] = centre(w.player), [ex, ey] = centre(e);
    const dx = px - ex, dy = py - 0.4 - ey, d = Math.hypot(dx, dy) || 1;
    if (d < 8) e.aggro = true;
    if (d > 16) e.aggro = false;
    if (e.aggro) { e.vx += (dx / d) * 9 * TICK; e.vy += (dy / d) * 9 * TICK; }
    else { e.vx *= 0.95; e.vy = Math.sin(e.anim / 25) * 1.2; }
    const sp = Math.hypot(e.vx, e.vy), max = 4.2;
    if (sp > max) { e.vx *= max / sp; e.vy *= max / sp; }
    e.dir = e.vx >= 0 ? 1 : -1;
    moveX(e, (e.vx + e.knockVx) * TICK, lv);
    if (e.hitWall) e.vx *= -0.5;
    moveY(e, e.vy * TICK, lv, true);
    if (e.grounded || e.hitCeil) e.vy *= -0.5;
  },

  // a rooted bulb that swells, then spits a glowing seed at you
  spitter(e, lv, w) {
    const [px, py] = centre(w.player), [ex, ey] = centre(e);
    e.dir = px > ex ? 1 : -1;
    e.vy = Math.min(e.vy + G_RISE * TICK, 20);
    moveY(e, e.vy * TICK, lv);
    if (e.grounded) e.vy = 0;
    if (e.wind > 0) {
      if (--e.wind === 0) {
        const dx = px - ex, dy = py - ey, d = Math.hypot(dx, dy) || 1;
        shoot(w, ex, ey - 0.3, (dx / d) * 7, (dy / d) * 7);
        w.emit('spit', e);
      }
    } else if (e.cd > 0) e.cd--;
    else if (Math.hypot(px - ex, py - ey) < 13) { e.wind = 36; e.cd = 110; }
  },

  // Penjaga Gema: charges, leaps and slams (shockwaves), or spits a fan of seeds
  boss(e, lv, w) {
    const p = w.player, [px] = centre(p), [ex, ey] = centre(e);
    e.vy = Math.min(e.vy + G_RISE * 1.3 * TICK, 26);
    if (e.state === 'sleep') { moveY(e, e.vy * TICK, lv); if (e.grounded) e.vy = 0; return; }
    e.phase = e.hp <= KINDS.boss.hp / 2 ? 2 : 1;
    const fast = e.phase === 2 ? 0.7 : 1;
    e.t--;
    switch (e.state) {
      case 'wait':
        e.vx = 0; e.dir = px > ex ? 1 : -1;
        if (e.t <= 0) {
          const r = Math.random();
          if (r < 0.4) set(e, 'teleCharge', 40 * fast);
          else if (r < 0.75) set(e, 'teleLeap', 28 * fast);
          else set(e, 'teleSpit', 34 * fast);
        }
        break;
      case 'teleCharge': e.vx = 0; if (e.t <= 0) { set(e, 'charge', 999); w.emit('roar', e); } break;
      case 'charge':
        e.vx = e.dir * (e.phase === 2 ? 15 : 12);
        if (e.hitWall) { set(e, 'stun', 55 * fast); w.emit('bonk', e); }
        break;
      case 'stun': e.vx = 0; if (e.t <= 0) set(e, 'wait', 30 * fast); break;
      case 'teleLeap':
        e.vx = 0;
        if (e.t <= 0) { set(e, 'leap', 999); e.vy = -21; e.vx = Math.max(-11, Math.min(11, (px - ex) * 1.3)); e.grounded = false; }
        break;
      case 'leap':
        if (e.grounded && e.vy >= 0) {
          w.emit('slam', e);
          const base = e.y + e.h - 0.35;
          shoot(w, ex - 1.6, base, -9, 0, 'wave'); shoot(w, ex + 1.6, base, 9, 0, 'wave');
          set(e, 'wait', 40 * fast);
        }
        break;
      case 'teleSpit':
        e.vx = 0;
        if (e.t <= 0) {
          const n = e.phase === 2 ? 5 : 3;
          for (let i = 0; i < n; i++) {
            const a = -Math.PI / 2 + (e.dir > 0 ? 1 : -1) * (0.35 + (i / (n - 1)) * 0.9);
            shoot(w, ex + e.dir * 1.2, ey - 0.6, Math.cos(a) * 9, Math.sin(a) * 9, 'seed');
          }
          w.emit('spit', e);
          set(e, 'wait', 50 * fast);
        }
        break;
    }
    moveX(e, e.vx * TICK, lv);
    moveY(e, e.vy * TICK, lv);
    if (e.grounded) e.vy = 0;
  },
};
const set = (e, state, t) => { e.state = state; e.t = t; };

// Wake the boss up for the fight.
export function wakeBoss(e) { if (e.state === 'sleep') { e.state = 'wait'; e.t = 50; } }

// Staggered by a parry. The boss is knocked out of a charge or a wind-up.
export function stagger(e, dir) {
  e.flash = 6;
  if (e.type === 'boss') { e.state = 'stun'; e.t = 70; e.vx = 0; return; }
  e.stun = 45; e.knockVx = dir * 14; e.wind = 0;
  if (e.type === 'flyer') { e.vx = 0; e.vy = 0; }
}

// Returns true when the hit kills it.
export function hitEnemy(e, dir, dmg = 1) {
  e.hp -= dmg; e.flash = 8; e.knockVx = dir * e.knock;
  if (e.type === 'flyer') { e.vx = dir * 6; e.vy = -2; }
  if (e.hp <= 0) { e.dead = true; e.respawn = RESPAWN_TICKS; return true; }
  return false;
}

// Seeds fall a little; waves slide along the ground; both burst on rock.
export function updateShots(shots, lv) {
  for (const s of shots) {
    s.ox = s.x; s.oy = s.y;
    if (s.kind === 'seed') s.vy += 14 * TICK;
    s.x += s.vx * TICK; s.y += s.vy * TICK; s.life--;
    const cx = Math.floor(s.x + s.w / 2), cy = Math.floor(s.y + s.h / 2);
    if (lv.solid(cx, cy)) s.life = 0;
    if (s.friendly && s.life > 90) s.life = 90;
  }
  return shots.filter((s) => s.life > 0);
}
