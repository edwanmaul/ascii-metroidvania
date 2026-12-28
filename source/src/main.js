import { altar, sightings, challenge, createRival, remember, stepRival, hitRival, stunRival, rivalStrike } from './erratum.js';
import { wraithReady } from './wraith.js';
import { cathedralReady } from './cathedral.js';
import { canRead, meltTime, muralX } from './doctrine.js';
import { prisonMap, wall } from './prologue.js';
import { setArea, sound } from './audio.js';
import { deflect, fracture, dashInk } from './ink.js';
import { initMenu } from './menu.js';
import { monstersReady } from './monsters.js';
import { animatePlayer } from './animation.js';
import { ready } from './inquisitor.js';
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
import { loadSave, writeSave, freshSave } from './save.js';

import { notes, inscription, intact, manuscriptMap } from './manuscript.js';

let renderer;
try { renderer = new Renderer(document.querySelector('canvas')); }
catch (e) { document.body.innerHTML = `<p id=err>Game tidak bisa dimulai: ${e.message}</p>`; throw e; }

const touch = isTouch();
const controls = touch ? initTouch() : null;

const ROOM = Object.fromEntries(ROOMS.map((r) => [r.id, r]));
const s = {
  room: null, level: null, player: null, enemies: [], things: [], shots: [], cam: {},
  save: null, debug: false, map: false, msg: null, title: null, hintT: 900, fps: 60, time: 0,
  rooms: ROOMS, boss: null, prompt: null, ending: 0, touch, dashNagT: 0,
};
const centre = (b) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
const say = (text, t = 150) => { s.msg = { text, t }; };

// ---- rooms ----------------------------------------------------------------------------------

function persist() {
  s.unsaved = !writeSave(s.save);
}

function rebuildLevel() {
  const map = manuscriptMap(s.room, s.save);
  s.seals = intact(s.room.id, s.save);
  s.level = new Level(s.cellLocked ? prisonMap(map) : map, s.room);
  renderer.setLevel(s.level);
}

function enterRoom(id, at) {
  const room = ROOM[id];
  s.room = room;
  s.rival = s.apparition = null;
  s.muralAge = 0;
  s.doctrineAge = s.save.doctrine ? meltTime : 0;
  s.prompt = null;
  setArea(id);
  s.cellLocked = id === START_ROOM && !!s.save.copy && !s.save.freed;
  rebuildLevel();
  s.margins = notes.filter(note => note.room === id);
  s.nearNote = s.whisper = null;
  const discovered = !s.save.visited[id];
  s.save.visited[id] = true;
  s.enemies = []; s.things = []; s.shots = []; s.boss = null;
  for (const t of s.level.things) {
    if (t.type === 'bench') s.things.push({ ...t, kind: 'bench' });
    else if (t.type === 'shrine') { if (!s.save.dash) s.things.push({ ...t, kind: 'shrine' }); }
    else if (t.type === 'boss') { if (!s.save.bossDead) s.enemies.push((s.boss = createEnemy(t))); }
    else s.enemies.push(createEnemy(t));
  }
  let fragment = ROOMS.indexOf(room);
  for (const e of s.enemies) {
    if (e.type !== 'boss') e.inscription = inscription(s.save.copy, fragment++);
  }
  if (!s.player) s.player = createPlayer(s.level.spawn);
  const p = s.player;
  if (at) { p.x = at.x; p.y = at.y; }
  p.ox = p.x; p.oy = p.y; p.safe = { x: p.x, y: p.y };
  fx.parts.length = 0;
  snapCamera();
  s.title = { text: room.name, t: s.save.seen[id] ? 120 : 240 };
  s.save.seen[id] = true;
  if (id === 'arsip' && discovered) persist();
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
  persist();
  s.enemies.forEach((e) => { if (e.type !== 'boss') { e.respawn = 1; e.dead = true; } });
  burst(bench.x, bench.y - 1, 14, { chars: '*+.', color: '#9ff5e2', speed: 4, up: 3, grav: -2, life: 50 });
  say(s.unsaved ? 'Nyawa pulih. Progres gagal disimpan.' : 'Nyawa pulih, progres tersimpan');
}

function die() {
  say('kamu tumbang... bangkit di bangku terakhir', 180);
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

function newGame(line) {
  s.save = freshSave();
  s.player = null;
  s.save.copy = line;
  s.ending = 0;
  s.msg = s.prompt = null;
  s.hintT = 450;
  fx.hitstop = fx.flash = fx.shake = 0;
  enterRoom(START_ROOM);
  if (line) persist();
}

// ---- events from the player ------------------------------------------------------------------

function emit(name, who) {
  const p = s.player, c = centre(p), feet = p.y + p.h;
  remember(s.rival,name,s.save.dash);
  if (s.apparition && name==='swing') s.apparition.echo=32;
  if (name === 'swing' || name === 'parry' || name === 'dash') sound(name, p.atkDir);
  if (name === 'plungeStart') sound('swing', 'down');
  if (name === 'jump') { dust(c.x, feet, p.facing); }
  else if (name === 'land') { dust(c.x, feet, 1); dust(c.x, feet, -1); }
  else if (name === 'swing') p.inkRiposte = p.riposte > 0;
  else if (name === 'pogo') { fx.hitstop = 2; burst(c.x, feet + 1, 6, { chars: '*+', color: COLORS.spike, speed: 6 }); }
  else if (name === 'spike') {
    if (hurt(p, c.x)) { fx.hitstop = 8; shake(0.6); burst(c.x, c.y, 10, { chars: 'x+*', color: COLORS.playerHurt }); }
    fx.flash = 8; fx.flashColor = '#000';
    placeAt(p, { x: p.safe.x + p.w / 2, y: p.safe.y + p.h });
    if (p.hp <= 0) die();
  } else if (name === 'spit') { const e = centre(who); burst(e.x, e.y - 0.4, 4, { color: '#c9f27a', speed: 3, life: 14 }); }
  else if (name === 'plungeStart') burst(c.x, c.y - 0.5, 6, { color: '#cfe9ff', speed: 3, grav: 0, life: 10 });
  else if (name === 'plungeLand') plungeShock();
  else if (name === 'roar') shake(0.5);
  else if (name === 'bonk') { shake(1.1); fx.hitstop = 4; const e = centre(who); burst(e.x + who.dir * 1.8, e.y, 16, { color: COLORS.rock[1], speed: 7 }); }
  else if (name === 'slam') { shake(0.9); const e = centre(who); burst(e.x, who.y + who.h, 18, { color: COLORS.rock[0], speed: 8, up: 3 }); }
}

// ---- combat ----------------------------------------------------------------------------------

function damageEnemy(e, dir, damage) {
  const killed = hitEnemy(e, dir, damage);
  fracture(e, dir, killed);
  if (killed) sound('death', e.type);
  if (killed && e.type === 'boss') bossDefeated();
  return killed;
}

function combat() {
  const p = s.player, box = attackBox(p);
  if (s.cellLocked && box && overlap(box, wall)) {
    s.cellLocked = false;
    s.save.freed = true;
    persist();
    rebuildLevel();
    for (let j = 0; j < wall.h; j++) {
      burst(wall.x + .5, wall.y + j, 6, { chars: '#%&@', color: '#86f2b7', speed: 6, life: 39, grav: 9, kind: 'glyph', size: .44 });
    }
    sound('stain');
    fx.hitstop = 4;
    shake(.35);
  }
  if (box) for (const seal of s.seals) {
    if (!overlap(box, seal) || p.atkDir !== seal.direction) continue;
    s.save.broken[seal.id] = true;
    persist();
    rebuildLevel();
    for (let y = 0; y < seal.h; y++) for (let x = 0; x < seal.w; x++) {
      burst(seal.x+x+.5, seal.y+y+.5, 4, { chars:'FRG@', color:'#86f2b7', speed:5, life:32, grav:8, kind:'glyph', size:.42 });
    }
    if (seal.direction === 'down') { p.grounded = false; pogo(p); }
    sound('stain');
    fx.hitstop = 4;
    shake(.35);
  }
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
    sound('deflect');
    fx.hitstop = 9; shake(0.45); fx.flash = 4; fx.flashColor = '#cfe9ff';
    const c = centre(p);
    const dir = Math.sign(fromX - c.x) || p.facing;
    deflect(c.x + dir * .85, c.y, dir);
    say('TANGKIS!  serangan berikutnya 2x', 70);
  };
  if (s.rival) {
    const r=s.rival;
    const dive=p.plunge===2 && overlap({...body,h:p.h+.3},r);
    const slash=box && !p.hitIds.has(r) && overlap(box,r);
    if (dive || slash) {
      const result=hitRival(r,dive || p.riposte>0 ? 2 : 1);
      if (result!=='miss') {
        p.hitIds.add(r);
        if (dive) plungeBounce(p);
        else if (p.atkDir==='down') pogo(p);
        else if (p.atkDir==='side') recoil(p);
        if (result==='blocked') {
          sound('deflect');
          deflect(r.x+r.w/2, r.y+1, r.dir);
          fx.hitstop=5;
        } else {
          if (!dive) p.riposte=0;
          fracture(r,p.facing,!r.hp);
          shake(.3);
          fx.hitstop=4;
          if (!r.hp) {
            s.rival=null;
            s.level.locked=false;
            s.save.erratumDefeated=true;
            persist();
            sound('death','boss');
            setArea(s.room.id);
            menu.open('vision','victory');
            return;
          }
        }
      }
    }
    const strike=rivalStrike(r);
    if(strike && overlap(body,strike)) {
      r.spent=true;
      const x=r.x+r.w/2;
      if(p.parryT>0) { parryOk(x); stunRival(r); }
      else hurtBy(x);
      if(s.player!==p) return;
    }
  }
  for (const e of s.enemies) {
    if (e.dead) continue;
    // a plunge hits whatever it lands on, then bounces off
    if (p.plunge === 2 && overlap({ x: p.x - 0.2, y: p.y + 0.5, w: p.w + 0.4, h: p.h }, e)) {
      damageEnemy(e, 0, 2);
      fx.hitstop = 6; shake(0.6);
      plungeBounce(p);
      continue;
    }
    if (box && !p.hitIds.has(e) && overlap(box, e)) {
      p.hitIds.add(e);
      const dir = p.atkDir === 'side' ? p.facing : Math.sign(e.x - p.x) || p.facing;
      const dmg = p.riposte > 0 ? 2 : 1;
      if (dmg === 2) p.riposte = 0;
      const killed = damageEnemy(e, dir, dmg);
      fx.hitstop = killed ? (e.type === 'boss' ? 30 : 6) : 3;
      shake(killed ? 0.6 : 0.25);
      if (p.atkDir === 'down') pogo(p);
      else if (p.atkDir === 'side') recoil(p);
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
        damageEnemy(e, Math.sign(sh.vx) || 1, 2);
        fx.hitstop = 4;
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
      damageEnemy(e, Math.sign(ec.x - c.x) || 1, 2);
    }
  }
  for (const sh of s.shots) if (!sh.friendly && Math.abs(sh.x - c.x) < P.plungeRadius && Math.abs(sh.y - feet) < 1.5) sh.life = 0;
}

function bossDefeated() {
  if (s.save.bossDead) return;
  s.save.bossDead = true;
  s.level.locked = false;
  persist();
  say('Penjaga Gema tumbang', 240);
  s.ending = 420;
}

// ---- things: benches and the dash shrine -----------------------------------------------------

function rivalSound(event) {
  const r=s.rival;
  if(event==='vanish' || event==='appear') {
    burst(r.x+r.w/2,r.y+1,22,{chars:'DOS@',kind:'glyph',size:.38,color:'#ff586f',speed:5,life:24,grav:5});
    sound(event==='vanish'?'whisper':'stain');
  } else if(event==='plungeStart') sound('swing','down');
  else sound(event,'side');
}

function encounter(inp) {
  const id=s.room.id, p=s.player, sight=sightings[id];
  if(s.save.erratumDefeated || s.rival) return;
  if(s.apparition && --s.apparition.t<=0) s.apparition=null;
  if(sight && !s.save.sightings[id] && (id!=='kuil'||s.save.dash)
      && p.x>=sight.from && p.x<=sight.to) {
    s.apparition={...sight,t:165};
    s.save.sightings[id]=true;
    persist();
    sound('whisper');
    s.whisper={line:sight.line,t:200};
    if(id==='kuil') s.msg=null;
    s.title=null;
  }
  if(s.apparition?.echo) s.apparition.echo--;
  if(!challenge(s)) return;
  s.prompt={x:altar,y:11.5,mural:true,text:'↑ Tantang bayangan'};
  if(!inp.upPressed) return;
  s.rival=createRival();
  s.level.locked=true;
  s.enemies=[]; s.shots=[];
  s.msg=s.whisper=s.title=s.prompt=null;
  s.hintT=0;
  setArea('erratum');
  menu.open('vision','duel');
}

function things(inp) {
  const p = s.player;
  s.prompt = null;
  encounter(inp);
  if(s.rival) return;
  if (canRead(s.room.id,p)) {
    s.prompt = { x:muralX, y:9.5, mural:true, text:'↑ Baca mural' };
    if(inp.upPressed) {
      if (!s.save.doctrine) {
        s.save.doctrine = true;
        persist();
      }
      menu.open('vision');
      return;
    }
  }
  const note = s.margins.find(n =>
    Math.abs(n.x - p.x - p.w/2) < 1.7 && Math.abs(n.y - p.y - p.h) < 1.5);
  if (note && note !== s.nearNote) {
    if(!s.apparition) s.whisper = { line: note.line, t: 300 };
    sound('whisper');
    if (!s.save.notes[note.id]) {
      s.save.notes[note.id] = true;
      persist();
    }
  }
  s.nearNote = note;
  if (s.whisper && --s.whisper.t <= 0) s.whisper = null;
  for (const t of s.things) {
    const near = Math.abs(t.x - (p.x + p.w / 2)) < 1.4 && Math.abs(t.y - (p.y + p.h)) < 1;
    if (t.kind === 'bench' && near) {
      s.prompt = { x: t.x, y: t.y - 2.6, text: s.touch ? 'geser stik ke atas: istirahat' : 'tekan atas: istirahat' };
      if (inp.upPressed && p.grounded) rest(t);
    }
    if (t.kind === 'shrine' && !t.taken && Math.abs(t.x - (p.x + p.w / 2)) < 1 && Math.abs(t.y - 0.5 - (p.y + p.h / 2)) < 1.5) {
      t.taken = true;
      s.save.dash = true;
      persist();
      fx.flash = 20; fx.flashColor = '#9ff5e2'; fx.hitstop = 20; shake(0.6);
      burst(t.x, t.y - 0.5, 40, { color: '#9ff5e2', speed: 10, grav: 0, life: 50 });
      say(s.touch ? 'CUR diperoleh · Ketuk DASH di udara' : 'CUR diperoleh · Tekan Shift di udara', 300);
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
    s.title = { text: 'Penjaga Gema', t: 200, boss: true };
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
  if (s.menu) return;
  const inp = readInput();
  if (inp.debugPressed) s.debug = !s.debug;
  if (inp.restartPressed && s.debug) newGame();
  if (inp.mapPressed || inp.pausePressed) return menu.open(inp.mapPressed ? 'map' : 'pause');
  if (!s.save.dash && inp.dashPressed) {
    inp.dashPressed = false;
    if (s.dashNagT <= 0) { say('Cari CUR di Katedral Iluminasi untuk membuka Dash.', 200); s.dashNagT = 240; }
  }
  if (s.dashNagT > 0) s.dashNagT--;
  const p = s.player;
  for (const b of [p, ...s.enemies, ...fx.parts, ...s.shots]) { b.ox = b.x; b.oy = b.y; }
  if (fx.hitstop > 0) { fx.hitstop--; s.cam.ox = s.cam.x; s.cam.oy = s.cam.y; return; }
  // Up at a bench or mural is reserved for interaction.
  if (inp.stickJump && !s.prompt && !inp.down && !canRead(s.room.id,p) && !challenge(s)) inp.jumpPressed = inp.fullJump = true;
  inp.onLooseFloor = inp.down && s.seals.some(g =>
    g.direction === 'down' && overlap(g, { x:p.x, y:p.y+p.h, w:p.w, h:.1 }));
  updatePlayer(p, inp, s.level, emit);
  if (s.player !== p) return consumePresses(); // died and respawned
  animatePlayer(p);
  if (p.dashT) dashInk(p);
  p.trail = (p.trail || []).filter((t) => --t.life > 0);
  if ((p.dashT || p.plunge === 2) && p.anim % 2 === 0) p.trail.push({ x: p.x, y: p.y, facing: p.facing, life: 14, pose: p.plunge ? 'plunge' : 'dash' });
  const world = { player: p, shots: s.shots, emit };
  for (const e of s.enemies) updateEnemy(e, s.level, world);
  s.shots = updateShots(s.shots, s.level);
  if(s.rival) stepRival(s.rival,p,s.save.dash,rivalSound);
  combat();
  if(s.menu) return;
  if (s.player !== p) return consumePresses();
  things(inp);
  if (s.menu) return;
  if (s.room.id==='kuil' && (s.doctrineAge || Math.abs(centre(p).x-muralX)<3.4)) {
    if (!s.doctrineAge) sound('whisper');
    s.doctrineAge=Math.min(meltTime,s.doctrineAge+TICK);
  }
  bossFight();
  checkExit();
  if (s.room.id === START_ROOM && s.save.freed && (s.muralAge || p.x > 11)) s.muralAge += TICK;
  updateCamera(inp);
  updateFx(TICK,s.level);
  if (s.msg) s.msg.t--;
  if (s.title) s.title.t--;
  if (s.hintT > 0) s.hintT--;
  if (s.ending > 0) s.ending--;
  s.time += TICK;
  consumePresses();
}

s.save = loadSave();
respawnAtBench();
const menu = initMenu(s, renderer.cv, newGame, controls);
renderer.resize(s.level);
addEventListener('resize', () => renderer.resize(s.level));
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !s.menu) menu.open('pause');
});

let last = performance.now(), acc = 0, frames = 0, fpsT = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now; acc += dt;
  frames++; fpsT += dt;
  if (fpsT > 0.5) { s.fps = frames / fpsT; frames = 0; fpsT = 0; }
  while (acc >= TICK) { tick(); acc -= TICK; }
  if (s.map) renderer.drawMap(s);
  else if (s.menu) menu.draw(renderer.ctx, now);
  else renderer.draw(s, acc / TICK);
  requestAnimationFrame(frame);
}
Promise.all([ready, monstersReady, cathedralReady, wraithReady]).then(() => {
  // A saved cathedral bench loads before the embedded images finish decoding.
  if (s.room.id === 'kuil') renderer.setLevel(s.level);
  last = performance.now();
  requestAnimationFrame(frame);
});
window.game = s; // handy in the browser console
s.enterRoom = enterRoom;
