import { scores, scoreBar, effect } from './score.js';

const key = 'syntax-volume-v1';
export const volume = { music: 60, sfx: 80 };
try {
  const saved = JSON.parse(localStorage.getItem(key));
  for (const k of Object.keys(volume)) {
    if ([0, 20, 40, 60, 80, 100].includes(saved?.[k])) volume[k] = saved[k];
  }
} catch { /* Storage may be unavailable. */ }

let ctx, music, sfx, track, room, playing = false, quiet = false;

function mix() {
  if (!ctx) return;
  music.gain.setTargetAtTime(volume.music / 100 * (quiet ? 0 : playing ? .63 : .19), ctx.currentTime, .07);
  sfx.gain.setTargetAtTime(volume.sfx / 100, ctx.currentTime, .012);
}

export function adjust(channel, direction) {
  const current = volume[channel];
  volume[channel] = direction == null ? (current + 20) % 120
    : Math.min(100, Math.max(0, current + direction * 20));
  try { localStorage.setItem(key, JSON.stringify(volume)); } catch { /* Session only. */ }
  mix();
  if (channel === 'sfx' && volume.sfx) sound('parry');
}

export function sound(name, variant) {
  if (ctx && volume.sfx && !document.hidden) effect(sfx, name, variant);
}

function schedule() {
  if (!track || ctx.state !== 'running') return;
  if (track.next < ctx.currentTime) track.next = ctx.currentTime + .02;
  if (track.next < ctx.currentTime + .22) {
    scoreBar(track.bus, track.score, track.bar++, track.next);
    track.next += 240 / track.score.bpm;
  }
}

function changeTrack() {
  if (!ctx || !scores[room] || track?.room === room) return;
  const now = ctx.currentTime;
  if (track) {
    const old = track.bus;
    old.gain.cancelScheduledValues(now);
    old.gain.setTargetAtTime(0, now, .21);
    setTimeout(() => old.disconnect(), 1400);
  }
  const bus = ctx.createGain();
  bus.gain.value = 0;
  bus.gain.setTargetAtTime(1, now, .25);
  bus.connect(music);
  track = { room, bus, score: scores[room], bar: 0, next: now + .02 };
  schedule();
}

export function setArea(id) {
  room = id;
  if (playing) changeTrack();
}

export function setPlaying(active, silent = false) {
  quiet = silent;
  playing = active;
  if (playing) changeTrack();
  mix();
}

function unlock() {
  if (!window.AudioContext) return;
  if (!ctx) {
    try { ctx = new AudioContext(); } catch { return; }
    music = ctx.createGain();
    sfx = ctx.createGain();
    const master = ctx.createDynamicsCompressor();
    master.threshold.value = -10;
    master.ratio.value = 5;
    master.connect(ctx.destination);
    sfx.connect(master);
    music.connect(master);
    const echo = ctx.createDelay();
    echo.delayTime.value = .34;
    const wet = ctx.createGain();
    wet.gain.value = .23;
    music.connect(echo).connect(wet).connect(master);
    mix();
    setInterval(schedule, 65);
    ctx.onstatechange = schedule;
    if (playing) changeTrack();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
}

// Browser audio must begin on a user gesture, including touch release on mobile.
for (const type of ['keydown','pointerdown','pointerup']) addEventListener(type, unlock, true);
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  if (document.hidden) ctx.suspend().catch(() => {});
  else unlock();
});
