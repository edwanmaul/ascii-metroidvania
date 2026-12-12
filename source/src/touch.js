// On-screen controls for phones: a stick on the left (move, aim up/down, rest at benches),
// buttons on the right (jump, attack, the CUR syllable) and a map button. Multi-touch via pointer events.
import { setHeld, tap } from './input.js';
import { UI } from './story.js';

const CSS = `
#touch { position: fixed; inset: 0; pointer-events: none; z-index: 5; user-select: none; -webkit-user-select: none; }
#touch * { touch-action: none; -webkit-tap-highlight-color: transparent; }
#stick { position: absolute; left: 0; bottom: 0; width: 45%; height: 70%; pointer-events: auto; }
#knob { position: absolute; width: 22vmin; height: 22vmin; margin: -11vmin 0 0 -11vmin; border-radius: 50%;
  border: 2px solid rgba(241,234,216,.25); display: none; }
#knob i { position: absolute; left: 50%; top: 50%; width: 9vmin; height: 9vmin; margin: -4.5vmin; border-radius: 50%;
  background: rgba(241,234,216,.28); }
.btn { position: absolute; pointer-events: auto; border-radius: 50%; display: flex; align-items: center; justify-content: center;
  font: bold 3.2vmin Menlo, Consolas, monospace; color: rgba(241,234,216,.85); background: rgba(20,28,40,.45);
  border: 2px solid rgba(241,234,216,.3); }
.btn.on { background: rgba(127,232,214,.35); }
.btn.small { width: 11vmin; height: 11vmin; font-size: 2.6vmin; border-radius: 3vmin; }
#b-jump { width: 19vmin; height: 19vmin; right: 4vmin; bottom: 6vmin; }
#b-atk { width: 16vmin; height: 16vmin; right: 25vmin; bottom: 4vmin; }
#b-dash { width: 14vmin; height: 14vmin; right: 9vmin; bottom: 28vmin; }
#b-parry { width: 14vmin; height: 14vmin; right: 28vmin; bottom: 23vmin; font-size: 2.6vmin; }
#b-map { right: 3vmin; top: 3vmin; }
#b-full { right: 16vmin; top: 3vmin; }
#rotate { position: fixed; inset: 0; z-index: 9; display: none; align-items: center; justify-content: center; text-align: center;
  background: #05070c; color: #f1ead8; font: bold 5vmin Menlo, Consolas, monospace; padding: 2em; }
@media (orientation: portrait) { #rotate { display: flex; } }
`;

export function initTouch() {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);
  const root = document.createElement('div');
  root.id = 'touch';
  root.innerHTML = `<div id=stick><div id=knob><i></i></div></div>
    <div class=btn id=b-jump>${UI.jump}</div><div class=btn id=b-atk>${UI.attack}</div><div class=btn id=b-dash>CUR</div><div class=btn id=b-parry>${UI.parryBtn}</div>
    <div class="btn small" id=b-map>${UI.mapBtn}</div><div class="btn small" id=b-full>[ ]</div>`;
  document.body.append(root);
  const rot = document.createElement('div');
  rot.id = 'rotate';
  rot.textContent = UI.rotate;
  document.body.append(rot);

  // stick: where the finger first lands is the centre; dragging past a dead zone moves
  const stick = root.querySelector('#stick'), knob = root.querySelector('#knob'), dot = knob.firstChild;
  let id = null, ox = 0, oy = 0;
  const dead = () => Math.min(innerWidth, innerHeight) * 0.04;
  const apply = (dx, dy) => {
    const d = dead();
    setHeld('left', dx < -d); setHeld('right', dx > d);
    setHeld('up', dy < -d * 2.2); setHeld('down', dy > d * 2.2);
    const max = Math.min(innerWidth, innerHeight) * 0.08, len = Math.hypot(dx, dy) || 1, k = Math.min(1, max / len);
    dot.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
  };
  stick.addEventListener('pointerdown', (e) => {
    if (id !== null) return;
    id = e.pointerId; ox = e.clientX; oy = e.clientY;
    stick.setPointerCapture(id);
    knob.style.display = 'block'; knob.style.left = ox + 'px'; knob.style.top = oy - stick.getBoundingClientRect().top + 'px';
    apply(0, 0);
  });
  stick.addEventListener('pointermove', (e) => { if (e.pointerId === id) apply(e.clientX - ox, e.clientY - oy); });
  const release = (e) => {
    if (e.pointerId !== id) return;
    id = null; knob.style.display = 'none';
    for (const a of ['left', 'right', 'up', 'down']) setHeld(a, false);
  };
  stick.addEventListener('pointerup', release);
  stick.addEventListener('pointercancel', release);

  // buttons: held while a finger is on them
  const hold = (el, action) => {
    const on = (e) => { e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add('on'); setHeld(action, true); };
    const off = () => { el.classList.remove('on'); setHeld(action, false); };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
  };
  hold(root.querySelector('#b-jump'), 'jump');
  hold(root.querySelector('#b-atk'), 'attack');
  hold(root.querySelector('#b-dash'), 'dash');
  hold(root.querySelector('#b-parry'), 'parry');
  root.querySelector('#b-map').addEventListener('pointerdown', (e) => { e.preventDefault(); tap('map'); });
  root.querySelector('#b-full').addEventListener('pointerdown', (e) => { e.preventDefault(); fullscreen(); });

  // the first touch also goes full screen and locks landscape where the browser allows it
  addEventListener('pointerdown', function first() { removeEventListener('pointerdown', first); fullscreen(); }, { once: true });
  document.addEventListener('contextmenu', (e) => e.preventDefault());
}

function fullscreen() {
  const el = document.documentElement;
  if (!document.fullscreenElement && el.requestFullscreen) {
    el.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
  }
}
