import { CRAWLER, TICK, G_RISE } from './config.js';
import { moveX, moveY } from './physics.js';
import { SOLID, ONEWAY } from './level.js';

export function createEnemy(def) {
  const e = { def, type: def.type, w: 1.6, h: 1, anim: 0 };
  resetEnemy(e);
  return e;
}

export function resetEnemy(e) {
  Object.assign(e, {
    x: e.def.x - e.w / 2, y: e.def.y - e.h, vx: 0, vy: 0, dir: -1, knockVx: 0,
    hp: CRAWLER.hp, flash: 0, dead: false, respawn: 0, grounded: false,
  });
  e.ox = e.x; e.oy = e.y;
}

export function updateEnemy(e, lv) {
  if (e.dead) { if (--e.respawn <= 0) resetEnemy(e); return; }
  e.anim++;
  if (e.flash > 0) e.flash--;
  // crawler: walk, turn at walls and ledges
  if (e.grounded && Math.abs(e.knockVx) < 1) {
    const ax = Math.floor(e.dir > 0 ? e.x + e.w + 0.05 : e.x - 0.05);
    const floor = lv.get(ax, Math.floor(e.y + e.h + 0.05));
    if ((floor !== SOLID && floor !== ONEWAY) || lv.solid(ax, Math.floor(e.y + e.h / 2))) e.dir = -e.dir;
  }
  e.knockVx *= 0.82;
  e.vx = e.dir * CRAWLER.speed + e.knockVx;
  e.vy = Math.min(e.vy + G_RISE * 1.5 * TICK, 20);
  moveX(e, e.vx * TICK, lv);
  moveY(e, e.vy * TICK, lv);
  if (e.grounded) e.vy = 0;
}

// Returns true when the hit kills it.
export function hitEnemy(e, dir) {
  e.hp--; e.flash = 8; e.knockVx = dir * CRAWLER.knock;
  if (e.hp <= 0) { e.dead = true; e.respawn = CRAWLER.respawnTicks; return true; }
  return false;
}
