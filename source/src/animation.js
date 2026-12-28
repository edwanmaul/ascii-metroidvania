import { P, TICK, V_JUMP } from './config.js';
import sheet from '../../assets/inquisitor/sheet.json' with { type: 'json' };

const clips = sheet.animations;
const last = clips.turn.frames - 1;
const turnTicks = 12;

// The turn cursor spans both profiles. Reverse it in place on rapid direction changes.
export function animatePlayer(p) {
  const target = p.facing < 0 ? turnTicks : 0;
  const a = p.animation ??= { turn: 0, name: 'idle', ticks: 0, grounded: p.grounded };
  const action = p.knockT || p.dashT || p.plunge || p.parryT || p.parryLag || p.atkT;
  const turning = !action && a.turn !== target;
  if (action) a.turn = target;
  else a.turn += Math.sign(target - a.turn);

  if (!a.grounded && p.grounded) a.landing = 5;
  else if (a.landing) a.landing--;
  a.grounded = p.grounded;

  let name, frame;
  if (turning) {
    name = 'turn';
    frame = Math.round(last * (a.turn - (target ? 1 : 0)) / (turnTicks - 1));
  } else if (p.knockT || p.landLag) {
    name = 'jump'; frame = 6;
  } else if (p.plunge) {
    name = 'jump'; frame = p.plunge === 1 ? 3 : 5;
  } else if (p.dashT) {
    name = 'run'; frame = 3;
  } else if (p.parryT || p.parryLag) {
    name = 'parry';
    frame = p.parryT ? Math.floor(4 * (1 - p.parryT / P.parryTicks))
      : 4 + Math.floor(4 * (1 - p.parryLag / P.parryRecover));
  } else if (p.atkT) {
    name = 'attack';
    frame = Math.floor(clips.attack.frames * (1 - p.atkT / P.attackTicks));
  } else if (!p.grounded) {
    name = 'jump';
    frame = p.vy < -0.9 * V_JUMP ? 0 : p.vy < -0.6 * V_JUMP ? 1 :
      p.vy < -2 ? 2 : p.vy < 2 ? 3 : p.vy < 8 ? 4 : 5;
  } else if (a.landing) {
    name = 'jump'; frame = a.landing > 2 ? 6 : 7;
  } else name = Math.abs(p.vx) > 0.5 ? 'run' : 'idle';

  a.ticks = a.name === name ? a.ticks + 1 : 0;
  a.name = name;
  const clip = clips[name];
  if (clip.loop) {
    let ms = (a.ticks * TICK * 1000) % clip.durationsMs.reduce((x, y) => x + y);
    frame = clip.durationsMs.findIndex(duration => (ms -= duration) < 0);
  }
  a.frame = frame;
  a.left = name !== 'turn' && p.facing < 0;
}
