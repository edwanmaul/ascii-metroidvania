import { TICK, VIEW_W, VIEW_H, COLORS } from './config.js';
import { Level } from './level.js';
import { TEST_ROOM } from './rooms.js';
import { overlap } from './physics.js';
import { createPlayer, updatePlayer, attackBox, pogo, recoil, hurt, placeAt } from './player.js';
import { createEnemy, updateEnemy, hitEnemy, resetEnemy } from './enemy.js';
import { fx, burst, dust, shake, updateFx } from './fx.js';
import { readInput, consumePresses } from './input.js';
import { Renderer } from './render.js';

const level = new Level(TEST_ROOM);
let renderer;
try { renderer = new Renderer(document.querySelector('canvas')); }
catch (e) { document.body.innerHTML = `<p id=err>Game tidak bisa dimulai: ${e.message}</p>`; throw e; }
const s = { player: null, enemies: [], cam: {}, debug: false, msg: null, hintT: 900, titleT: 360, fps: 60, time: 0 };

function reset() {
  s.player = createPlayer(level.spawn);
  s.enemies = level.enemies.map(createEnemy);
  fx.parts.length = 0;
  const c = camTarget(0);
  s.cam = { x: c.x, y: c.y, ox: c.x, oy: c.y, look: 0, lookY: 0 };
}

function die() {
  s.msg = { text: 'kamu tumbang... bangkit lagi', t: 150 };
  fx.flash = 12; fx.flashColor = '#000';
  s.player = createPlayer(level.spawn);
  s.enemies.forEach(resetEnemy);
}

const centre = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

function emit(name) {
  const p = s.player, c = centre(p), feet = p.y + p.h;
  if (name === 'jump') { dust(c.x, feet, p.facing); p.squash = -0.22; }
  else if (name === 'land') { dust(c.x, feet, 1); dust(c.x, feet, -1); p.squash = 0.25; }
  else if (name === 'dash') burst(c.x - p.facing, c.y, 6, { chars: '-=~', color: '#7fd0e0', speed: 3, grav: 0, life: 14 });
  else if (name === 'pogo') { fx.hitstop = 2; burst(c.x, feet + 1, 6, { chars: '*+', color: COLORS.spike, speed: 6 }); }
  else if (name === 'spike') {
    // spikes hurt and put you back on the last safe ground
    if (hurt(p, c.x)) { fx.hitstop = 8; shake(0.6); burst(c.x, c.y, 10, { chars: 'x+*', color: COLORS.playerHurt }); }
    fx.flash = 8; fx.flashColor = '#000';
    placeAt(p, { x: p.safe.x + p.w / 2, y: p.safe.y + p.h });
    if (p.hp <= 0) die();
  }
}

function combat() {
  const p = s.player, box = attackBox(p);
  const body = { x: p.x + 0.1, y: p.y + 0.2, w: p.w - 0.2, h: p.h - 0.2 };
  for (const e of s.enemies) {
    if (e.dead) continue;
    if (box && !p.hitIds.has(e) && overlap(box, e)) {
      p.hitIds.add(e);
      const dir = p.atkDir === 'side' ? p.facing : Math.sign(e.x - p.x) || p.facing;
      const killed = hitEnemy(e, dir), c = centre(e);
      fx.hitstop = killed ? 6 : 3;
      shake(killed ? 0.5 : 0.25);
      burst(c.x, c.y, killed ? 18 : 7, { chars: killed ? '*#%+.' : '*+', color: COLORS.crawler, up: 4 });
      if (p.atkDir === 'down') pogo(p);
      else if (p.atkDir === 'side') recoil(p);
    }
    if (!e.dead && overlap(body, e) && hurt(p, e.x + e.w / 2)) {
      fx.hitstop = 7; shake(0.7); fx.flash = 5; fx.flashColor = '#fff';
      const c = centre(p);
      burst(c.x, c.y, 10, { chars: 'x+*', color: COLORS.playerHurt });
      if (p.hp <= 0) return die();
    }
  }
}

function camTarget(lookY) {
  const p = s.player, look = s.cam.look || 0;
  const x = Math.max(0, Math.min(level.w - VIEW_W, p.x + p.w / 2 - VIEW_W / 2 + look));
  const y = Math.max(0, Math.min(level.h - VIEW_H, p.y + p.h / 2 - VIEW_H / 2 - 0.5 + lookY));
  return { x, y };
}

let holdV = 0;
function updateCamera(inp) {
  const p = s.player, cam = s.cam;
  cam.ox = cam.x; cam.oy = cam.y;
  cam.look += (p.facing * 2.5 - cam.look) * 0.04;
  // hold up or down while standing still to look around
  const still = p.grounded && Math.abs(p.vx) < 0.1;
  holdV = still && (inp.up || inp.down) ? holdV + 1 : 0;
  const lookY = holdV > 25 ? (inp.down ? 4.5 : -4.5) : 0;
  const t = camTarget(lookY);
  cam.x += (t.x - cam.x) * 0.1;
  cam.y += (t.y - cam.y) * (p.vy > 12 ? 0.2 : 0.08);
}

function tick() {
  const inp = readInput();
  if (inp.debugPressed) s.debug = !s.debug;
  if (inp.restartPressed) reset();
  const p = s.player;
  for (const b of [p, ...s.enemies, ...fx.parts]) { b.ox = b.x; b.oy = b.y; }
  if (fx.hitstop > 0) { fx.hitstop--; s.cam.ox = s.cam.x; s.cam.oy = s.cam.y; return; }
  updatePlayer(p, inp, level, emit);
  p.squash = (p.squash || 0) * 0.78;
  p.trail = (p.trail || []).filter((t) => --t.life > 0);
  if (p.dashT && p.anim % 2 === 0) p.trail.push({ x: p.x, y: p.y, facing: p.facing, life: 14 });
  for (const e of s.enemies) updateEnemy(e, level);
  combat();
  updateCamera(inp);
  updateFx(TICK);
  if (s.msg) s.msg.t--;
  if (s.hintT > 0) s.hintT--;
  if (s.titleT > 0) s.titleT--;
  s.time += TICK;
  consumePresses();
}

reset();
renderer.resize(level);
addEventListener('resize', () => renderer.resize(level));

let last = performance.now(), acc = 0, frames = 0, fpsT = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now; acc += dt;
  frames++; fpsT += dt;
  if (fpsT > 0.5) { s.fps = frames / fpsT; frames = 0; fpsT = 0; }
  while (acc >= TICK) { tick(); acc -= TICK; }
  renderer.draw(s, acc / TICK);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.game = s; // handy in the browser console
