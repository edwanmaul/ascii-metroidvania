import { TICK, VIEW_W, VIEW_H, COLORS, P, V_JUMP } from './config.js';
import { Level } from './level.js';
import { ROOMS, START_ROOM } from './rooms.js';
import { overlap } from './physics.js';
import { createPlayer, updatePlayer, attackBox, pogo, recoil, hurt, placeAt, parried, plungeBounce } from './player.js';
import { createEnemy, updateEnemy, hitEnemy, wakeBoss, updateShots, stagger } from './enemy.js';
import { fx, burst, dust, shake, updateFx } from './fx.js';
import { readInput, consumePresses, isTouch } from './input.js';
import { initTouch } from './touch.js';
import { Renderer } from './render.js';
import { loadSave, writeSave, clearSave } from './save.js';
import { createPrologue, prologueKey, updatePrologue } from './prologue.js';
import { TEXT, FRAGMENTS, UI, CODEX } from './story.js';

let renderer;
try { renderer = new Renderer(document.querySelector('canvas')); }
catch (e) { document.body.innerHTML = `<p id=err>${UI.noStart}: ${e.message}</p>`; throw e; }

const touch = isTouch();
if (touch) initTouch();

const ROOM = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
const s = {
  room: null, level: null, player: null, enemies: [], things: [], shots: [], cam: {},
  save: null, debug: false, map: false, msg: null, title: null, hintT: 900, fps: 60, time: 0,
  rooms: ROOMS, boss: null, prompt: null, ending: 0, touch, dashNagT: 0, whisper: null, prologue: null, titleScreen: CODEX, titleT: 0,
};
const centre = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
const say = (text, t = 150) => { s.msg = { text, t }; };
const whisper = (text, t = 360) => { s.whisper = { text, t }; };

// ---- rooms ----------------------------------------------------------------------------------

function enterRoom(id, at) {
  const room = ROOM[id];
  s.room = room;
  s.level = new Level(room.map, room);
  s.level.locked = false;
  for (const k of s.save.broken[id] || []) s.level.smash(k % s.level.w, Math.floor(k / s.level.w));
  s.save.visited[id] = true;
  s.enemies = []; s.things = []; s.shots = []; s.boss = null;
  let frag = ROOMS.indexOf(room);
  for (const t of s.level.things) {
    if (t.type === 'bench') s.things.push({ ...t, kind: 'bench' });
    else if (t.type === 'note') s.things.push({ ...t, kind: 'note', text: (room.notes || [])[s.things.filter((q) => q.kind === 'note').length] || '' });
    else if (t.type === 'mural') s.things.push({ ...t, kind: 'mural', melt: s.save.melted ? 1 : null });
    else if (t.type === 'shrine') { if (!s.save.dash) s.things.push({ ...t, kind: 'shrine' }); }
    else if (t.type === 'boss') { if (!s.save.bossDead) s.enemies.push((s.boss = createEnemy(t))); }
    else s.enemies.push(Object.assign(createEnemy(t), { frag: FRAGMENTS[frag++ % FRAGMENTS.length] }));
  }
  if (!s.player) s.player = createPlayer(s.level.spawn);
  const p = s.player;
  if (at) { p.x = at.x; p.y = at.y; }
  p.ox = p.x; p.oy = p.y; p.safe = { x: p.x, y: p.y };
  fx.parts.length = 0;
  renderer.setLevel(s.level);
  snapCamera();
  s.title = { text: room.name, t: s.save.seen[id] ? 120 : 240 };
  s.save.seen[id] = true;
}

// when the player walks off the edge, find the room that covers that spot in the world
function checkExit() {
  const p = s.player, lv = s.level, c = centre(p);
  if (c.x >= 0 && c.x < lv.w && c.y >= 0 && c.y < lv.h) return;
  const wx = s.room.x + c.x, wy = s.room.y + c.y;
  const next = ROOMS.find((r) => r !== s.room && wx >= r.x && wy >= r.y && wx < r.x + roomW(r) && wy < r.y + roomH(r));
  if (!next) {
    if (c.y >= lv.h) fallOut();
    return;
  }
  const up = c.y < 0;
  enterRoom(next.id, { x: p.x + s.room.x - next.x, y: p.y + s.room.y - next.y });
  if (up) p.vy = Math.min(p.vy, -V_JUMP * 1.3); // a boost so you clear the ledge above and can step onto it
  fx.flash = 6; fx.flashColor = '#000';
}
const dims = new Map();
function measure(r) { if (!dims.has(r.id)) { const l = new Level(r.map); dims.set(r.id, [l.w, l.h]); } return dims.get(r.id); }
const roomW = (r) => measure(r)[0], roomH = (r) => measure(r)[1];

function fallOut() {
  const p = s.player;
  hurt(p, p.x);
  fx.hitstop = 8; fx.flash = 10; fx.flashColor = '#000'; shake(0.5);
  placeAt(p, { x: p.safe.x + p.w / 2, y: p.safe.y + p.h });
  if (p.hp <= 0) die();
}

// ---- saving, resting, dying ------------------------------------------------------------------

function rest(bench) {
  const p = s.player;
  p.hp = P.maxHp;
  s.save.bench = { room: s.room.id, x: bench.x, y: bench.y };
  writeSave(s.save);
  s.enemies.forEach((e) => { if (e.type !== 'boss') { e.respawn = 1; e.dead = true; } });
  burst(bench.x, bench.y - 1, 14, { chars: '*+.', color: '#9ff5e2', speed: 4, up: 3, grav: -2, life: 50 });
  say(TEXT.rest);
}

function die() {
  say(TEXT.fall, 180);
  fx.flash = 14; fx.flashColor = '#000';
  s.player = null;
  respawnAtBench();
}

function respawnAtBench() {
  const b = s.save.bench;
  s.player = null;
  if (b) {
    enterRoom(b.room);
    placeAt(s.player, { x: b.x, y: b.y });
    s.player.safe = { x: s.player.x, y: s.player.y };
  } else enterRoom(START_ROOM);
  s.player.hp = P.maxHp;
}

function newGame() {
  clearSave();
  s.save = loadSave();
  s.player = null;
  s.ending = 0;
  enterRoom(START_ROOM);
  startPrologue();
}

// ---- prologue --------------------------------------------------------------------------------

function startPrologue() { s.prologue = createPrologue(touch); }
function onPrologueKey(e) {
  if (s.titleScreen) return;
  if (!s.prologue || e.repeat || (e.target && e.target.tagName === 'INPUT')) return;
  const k = e.key && e.key.length === 1 ? e.key.toUpperCase() : null;
  if (s.prologue.step === 'whisper') prologueKey(s.prologue, null);
  else if (k && k >= 'A' && k <= 'Z') prologueKey(s.prologue, k);
}
// the title screen (codex build) waits for any key or tap
const leaveTitle = (e) => {
  if (!s.titleScreen || s.titleT < 0.5) return;
  if (e.stopImmediatePropagation) e.stopImmediatePropagation();
  s.titleScreen = false;
  if (s.prologue) s.prologue.t = 0;
  consumePresses();
};
addEventListener('keydown', leaveTitle);
addEventListener('pointerdown', leaveTitle);
addEventListener('keydown', onPrologueKey);
// on a phone a tap writes the next letter (there is no keyboard to copy with)
addEventListener('pointerdown', () => { if (!s.titleScreen && s.prologue && (touch || s.prologue.step === 'whisper')) prologueKey(s.prologue, null); });
function endPrologue() {
  s.save.prologue = true;
  s.save.name = s.prologue.name;
  writeSave(s.save);
  s.prologue = null;
  s.title = { text: s.room.name, t: 240 };
  whisper(TEXT.wake, 480);
  s.hintT = 900;
}

// ---- events from the player ------------------------------------------------------------------

function emit(name, who) {
  const p = s.player, c = centre(p), feet = p.y + p.h;
  if (name === 'jump') { dust(c.x, feet, p.facing); p.squash = -0.22; }
  else if (name === 'land') { dust(c.x, feet, 1); dust(c.x, feet, -1); p.squash = 0.25; }
  else if (name === 'dash') burst(c.x - p.facing, c.y, 8, { chars: '-=~', color: '#6fe0a0', speed: 3, grav: 0, life: 18, naskah: true });
  else if (name === 'pogo') { fx.hitstop = 2; burst(c.x, feet + 1, 6, { chars: '*+', color: COLORS.spike, speed: 6 }); }
  else if (name === 'spike') {
    if (hurt(p, c.x)) { fx.hitstop = 8; shake(0.6); burst(c.x, c.y, 10, { chars: 'x+*', color: COLORS.playerHurt }); }
    fx.flash = 8; fx.flashColor = '#000';
    placeAt(p, { x: p.safe.x + p.w / 2, y: p.safe.y + p.h });
    if (p.hp <= 0) die();
  } else if (name === 'spit') { const e = centre(who); burst(e.x, e.y - 0.4, 4, { color: '#c9f27a', speed: 3, life: 14 }); }
  else if (name === 'parry') burst(c.x + p.facing * 0.8, c.y, 3, { chars: '|', color: '#cfe9ff', speed: 1, grav: 0, life: 8 });
  else if (name === 'plungeStart') burst(c.x, c.y - 0.5, 6, { color: '#cfe9ff', speed: 3, grav: 0, life: 10 });
  else if (name === 'plungeLand') plungeShock();
  else if (name === 'roar') shake(0.5);
  else if (name === 'bonk') { shake(1.1); fx.hitstop = 4; const e = centre(who); burst(e.x + who.dir * 1.8, e.y, 16, { color: COLORS.rock[1], speed: 7 }); }
  else if (name === 'slam') { shake(0.9); const e = centre(who); burst(e.x, who.y + who.h, 18, { color: COLORS.rock[0], speed: 8, up: 3 }); }
}

// ---- combat ----------------------------------------------------------------------------------

// FRG: the sword breaks loose type
function smashType(box) {
  const p = s.player, lv = s.level;
  let hit = false;
  for (let y = Math.floor(box.y); y < box.y + box.h; y++) for (let x = Math.floor(box.x); x < box.x + box.w; x++) {
    if (!lv.smash(x, y)) continue;
    hit = true;
    (s.save.broken[s.room.id] ||= []).push(y * lv.w + x);
    burst(x + 0.5, y + 0.5, 10, { color: '#9ff5c2', speed: 7, up: 3, life: 40, naskah: true });
  }
  if (!hit) return;
  writeSave(s.save);
  renderer.setLevel(lv);
  fx.hitstop = 4; shake(0.5);
  if (p.atkDir === 'down') pogo(p);
}

function combat() {
  const p = s.player, box = attackBox(p);
  if (box) smashType(box);
  const body = { x: p.x + 0.1, y: p.y + 0.2, w: p.w - 0.2, h: p.h - 0.2 };
  const hurtBy = (x) => {
    if (!hurt(p, x)) return;
    fx.hitstop = 7; shake(0.7); fx.flash = 5; fx.flashColor = '#fff';
    const c = centre(p);
    burst(c.x, c.y, 10, { chars: 'x+*', color: COLORS.playerHurt });
    if (p.hp <= 0) die();
  };
  const parryOk = (fromX) => {
    parried(p);
    fx.hitstop = 9; shake(0.45); fx.flash = 4; fx.flashColor = '#cfe9ff';
    const c = centre(p);
    burst(c.x + Math.sign(fromX - c.x) * 0.8, c.y, 16, { chars: '*+', color: '#ffffff', speed: 9, grav: 0, life: 18 });
    say(TEXT.parry, 70);
  };
  for (const e of s.enemies) {
    if (e.dead) continue;
    // a plunge hits whatever it lands on, then bounces off
    if (p.plunge === 2 && overlap({ x: p.x - 0.2, y: p.y + 0.5, w: p.w + 0.4, h: p.h }, e)) {
      const killed = hitEnemy(e, 0, 2), c = centre(e);
      fx.hitstop = 6; shake(0.6);
      burst(c.x, c.y, 14, { color: '#ffffff', up: 4 });
      plungeBounce(p);
      if (killed && e.type === 'boss') bossDefeated();
      continue;
    }
    if (box && !p.hitIds.has(e) && overlap(box, e)) {
      p.hitIds.add(e);
      const dir = p.atkDir === 'side' ? p.facing : Math.sign(e.x - p.x) || p.facing;
      const dmg = p.riposte > 0 ? 2 : 1;
      if (dmg === 2) p.riposte = 0;
      const killed = hitEnemy(e, dir, dmg), c = centre(e);
      fx.hitstop = killed ? (e.type === 'boss' ? 30 : 6) : 3;
      shake(killed ? 0.6 : 0.25);
      const col = { crawler: '#e07a3c', flyer: '#b48cf0', spitter: '#7fd08a', boss: '#ff5a5a' }[e.type];
      burst(c.x, c.y, killed ? (e.type === 'boss' ? 60 : 18) : 7, { color: col, up: 4, speed: e.type === 'boss' && killed ? 14 : 8, naskah: true });
      if (p.atkDir === 'down') pogo(p);
      else if (p.atkDir === 'side') recoil(p);
      if (killed && e.type === 'boss') bossDefeated();
    }
    if (!e.dead && overlap(body, e)) {
      if (p.parryT > 0) { parryOk(e.x + e.w / 2); stagger(e, Math.sign(e.x + e.w / 2 - (p.x + p.w / 2)) || p.facing); continue; }
      hurtBy(e.x + e.w / 2); if (s.player !== p) return;
    }
  }
  for (const sh of s.shots) {
    if (sh.friendly) {
      // a parried shot flies back and hurts enemies
      for (const e of s.enemies) {
        if (e.dead || !overlap(sh, e)) continue;
        sh.life = 0;
        const killed = hitEnemy(e, Math.sign(sh.vx) || 1, 2), c = centre(e);
        burst(c.x, c.y, 10, { color: '#cfe9ff', up: 3 }); fx.hitstop = 4;
        if (killed && e.type === 'boss') bossDefeated();
        break;
      }
      continue;
    }
    if (box && overlap(box, sh)) { sh.life = 0; burst(sh.x, sh.y, 5, { color: '#ffffff', speed: 4, life: 12 }); fx.hitstop = 2; if (p.atkDir === 'down') pogo(p); continue; }
    if (overlap({ x: body.x - 0.3, y: body.y - 0.2, w: body.w + 0.6, h: body.h + 0.2 }, sh) && p.parryT > 0) {
      parryOk(sh.x);
      sh.friendly = true; sh.kind = sh.kind === 'wave' ? 'wave' : 'orb';
      const sp = Math.max(9, Math.hypot(sh.vx, sh.vy) * 1.3);
      const back = Math.sign(sh.vx) ? -Math.sign(sh.vx) : -p.facing;
      sh.vx = back * sp; sh.vy = sh.kind === 'wave' ? 0 : -1;
      continue;
    }
    if (overlap(body, sh)) { sh.life = 0; hurtBy(sh.x); if (s.player !== p) return; }
  }
}

// landing from a plunge: a shockwave along the ground
function plungeShock() {
  const p = s.player, c = centre(p), feet = p.y + p.h;
  fx.hitstop = 5; shake(0.9);
  for (let i = 0; i < 2; i++) burst(c.x + (i ? 1 : -1) * 0.6, feet - 0.1, 12, { chars: '~=-', color: '#cfe9ff', speed: 9, up: 2, grav: 30, life: 22 });
  for (const e of s.enemies) {
    if (e.dead) continue;
    const ec = centre(e);
    if (Math.abs(ec.x - c.x) < P.plungeRadius && e.y + e.h > feet - 2 && e.y < feet + 0.5) {
      const killed = hitEnemy(e, Math.sign(ec.x - c.x) || 1, 2);
      burst(ec.x, ec.y, 10, { color: '#ffffff', up: 4 });
      if (killed && e.type === 'boss') bossDefeated();
    }
  }
  for (const sh of s.shots) if (!sh.friendly && Math.abs(sh.x - c.x) < P.plungeRadius && Math.abs(sh.y - feet) < 1.5) sh.life = 0;
}

function bossDefeated() {
  if (s.save.bossDead) return;
  s.save.bossDead = true;
  s.level.locked = false;
  writeSave(s.save);
  say(TEXT.bossDown, 240);
  s.ending = 420;
}

// ---- things: benches and the dash shrine -----------------------------------------------------

function things(inp) {
  const p = s.player;
  s.prompt = null;
  for (const t of s.things) {
    const near = Math.abs(t.x - (p.x + p.w / 2)) < 1.4 && Math.abs(t.y - (p.y + p.h)) < 1;
    if (t.kind === 'bench' && near) {
      s.prompt = { x: t.x, y: t.y - 2.6, text: s.touch ? UI.restTouch : UI.restKeys };
      if (inp.upPressed && p.grounded) rest(t);
    }
    // margin notes whisper while you stand near them
    if (t.kind === 'note' && Math.abs(t.x - (p.x + p.w / 2)) < 2.5 && Math.abs(t.y - (p.y + p.h)) < 2.5) {
      t.read = true;
      if (!s.whisper || s.whisper.text !== t.text || s.whisper.t < 60) whisper(t.text, 200);
    }
    // one letter of the doctrine melts once you walk past it
    if (t.kind === 'mural' && t.melt == null && p.x + p.w / 2 > t.x + 2) t.melt = 0;
    if (t.kind === 'mural' && t.melt != null && t.melt < 1) {
      t.melt = Math.min(1, t.melt + 1 / 220);
      if (t.melt === 1) { s.save.melted = true; writeSave(s.save); }
    }
    if (t.kind === 'shrine' && !t.taken && Math.abs(t.x - (p.x + p.w / 2)) < 1 && Math.abs(t.y - 0.5 - (p.y + p.h / 2)) < 1.5) {
      t.taken = true;
      s.save.dash = true;
      writeSave(s.save);
      fx.flash = 20; fx.flashColor = '#9ff5e2'; fx.hitstop = 20; shake(0.6);
      burst(t.x, t.y - 0.5, 40, { color: '#9ff5e2', speed: 10, grav: 0, life: 50 });
      burst(t.x, t.y - 0.5, 30, { color: '#9ff5c2', speed: 8, grav: 0, life: 70, naskah: true });
      whisper(TEXT.curWhisper, 480);
      say(TEXT.curHint(s.touch), 300);
    }
  }
  s.things = s.things.filter((t) => !t.taken);
}

// ---- boss fight trigger ---------------------------------------------------------------------

function bossFight() {
  const b = s.boss;
  if (!b || b.dead) return;
  if (b.state === 'sleep' && s.player.x > 6) {
    s.level.locked = true;
    wakeBoss(b);
    shake(0.8);
    s.title = { text: TEXT.boss, t: 200, boss: true };
  }
}

// ---- camera ---------------------------------------------------------------------------------

function camTarget(lookY) {
  const p = s.player, lv = s.level, look = s.cam.look || 0;
  const x = Math.max(0, Math.min(lv.w - VIEW_W, p.x + p.w / 2 - VIEW_W / 2 + look));
  const y = Math.max(0, Math.min(lv.h - VIEW_H, p.y + p.h / 2 - VIEW_H / 2 - 0.5 + lookY));
  return { x, y };
}
function snapCamera() {
  s.cam = { look: 0 };
  const c = camTarget(0);
  Object.assign(s.cam, { x: c.x, y: c.y, ox: c.x, oy: c.y });
}
let holdV = 0;
function updateCamera(inp) {
  const p = s.player, cam = s.cam;
  cam.ox = cam.x; cam.oy = cam.y;
  cam.look += (p.facing * 2.5 - cam.look) * 0.04;
  const still = p.grounded && Math.abs(p.vx) < 0.1;
  holdV = still && (inp.up || inp.down) && !s.prompt ? holdV + 1 : 0;
  const t = camTarget(holdV > 25 ? (inp.down ? 4.5 : -4.5) : 0);
  cam.x += (t.x - cam.x) * 0.1;
  cam.y += (t.y - cam.y) * (p.vy > 12 ? 0.2 : 0.08);
}

// ---- main tick ------------------------------------------------------------------------------

function tick() {
  if (s.titleScreen) { s.titleT += TICK; consumePresses(); return; }
  if (s.prologue) {
    updatePrologue(s.prologue, TICK);
    consumePresses();
    if (s.prologue.done) endPrologue();
    return;
  }
  const inp = readInput();
  if (inp.debugPressed) s.debug = !s.debug;
  if (inp.restartPressed && s.debug) newGame();
  if (inp.mapPressed) s.map = !s.map;
  if (s.map) { consumePresses(); return; }
  if (!s.save.dash && inp.dashPressed) {
    inp.dashPressed = false;
    if (s.dashNagT <= 0) { whisper(TEXT.curMissing, 240); s.dashNagT = 240; }
  }
  if (s.dashNagT > 0) s.dashNagT--;
  const p = s.player;
  for (const b of [p, ...s.enemies, ...fx.parts, ...s.shots]) { b.ox = b.x; b.oy = b.y; }
  if (fx.hitstop > 0) { fx.hitstop--; s.cam.ox = s.cam.x; s.cam.oy = s.cam.y; return; }
  updatePlayer(p, inp, s.level, emit);
  if (s.player !== p) return consumePresses(); // died and respawned
  p.squash = (p.squash || 0) * 0.78;
  p.trail = (p.trail || []).filter((t) => --t.life > 0);
  if ((p.dashT || p.plunge === 2) && p.anim % 2 === 0) p.trail.push({ x: p.x, y: p.y, facing: p.facing, life: 14, pose: p.plunge ? 'plunge' : 'dash' });
  const world = { player: p, shots: s.shots, emit };
  for (const e of s.enemies) updateEnemy(e, s.level, world);
  s.shots = updateShots(s.shots, s.level);
  combat();
  if (s.player !== p) return consumePresses();
  things(inp);
  bossFight();
  checkExit();
  updateCamera(inp);
  updateFx(TICK);
  if (s.msg) s.msg.t--;
  if (s.whisper) s.whisper.t--;
  if (s.title) s.title.t--;
  if (s.hintT > 0) s.hintT--;
  if (s.ending > 0) s.ending--;
  s.time += TICK;
  consumePresses();
}

s.save = loadSave();
respawnAtBench();
if (!s.save.prologue) startPrologue();
renderer.resize(s.level);
addEventListener('resize', () => renderer.resize(s.level));

let last = performance.now(), acc = 0, frames = 0, fpsT = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now; acc += dt;
  frames++; fpsT += dt;
  if (fpsT > 0.5) { s.fps = frames / fpsT; frames = 0; fpsT = 0; }
  while (acc >= TICK) { tick(); acc -= TICK; }
  const tc = document.getElementById('touch');
  if (tc) tc.style.display = s.prologue || s.titleScreen ? 'none' : '';
  if (s.titleScreen) renderer.drawTitle(s.titleT);
  else if (s.prologue) renderer.drawPrologue(s.prologue);
  else renderer.draw(s, acc / TICK);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.game = s; // handy in the browser console
s.enterRoom = enterRoom;
