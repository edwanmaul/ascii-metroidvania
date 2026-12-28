const KEYS = {
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  ArrowUp: 'up', KeyI: 'up', ArrowDown: 'down', KeyK: 'down', // aim the sword / look around
  KeyW: 'jump', Space: 'jump', KeyZ: 'jump',
  KeyS: 'attack', KeyX: 'attack', KeyJ: 'attack',
  KeyE: 'parry', KeyQ: 'parry', KeyU: 'parry',
  ShiftLeft: 'dash', ShiftRight: 'dash', KeyC: 'dash', KeyL: 'dash',
  Tab: 'map', KeyM: 'map',
  Backquote: 'debug', F3: 'debug', KeyR: 'restart',
};
const held = {}, pressed = {};

addEventListener('keydown', (e) => {
  const a = KEYS[e.code];
  if (!a) return;
  e.preventDefault();
  if (!e.repeat) pressed[a] = true;
  held[a] = true;
});
addEventListener('keyup', (e) => { const a = KEYS[e.code]; if (a) held[a] = false; });
addEventListener('blur', () => { for (const k in held) held[k] = false; });

// What one physics tick sees. Presses stay latched until a tick has used them.
export function readInput() {
  return {
    left: !!held.left, right: !!held.right, up: !!held.up, down: !!held.down,
    jumpHeld: !!held.jump, jumpPressed: !!pressed.jump || !!pressed.touchJump,
    fullJump: !!pressed.touchJump, stickJump: !!pressed.stickJump,
    attackPressed: !!pressed.attack, dashPressed: !!pressed.dash, parryPressed: !!pressed.parry,
    upPressed: !!pressed.up, mapPressed: !!pressed.map, pausePressed: !!pressed.pause,
    debugPressed: !!pressed.debug, restartPressed: !!pressed.restart,
  };
}
export function consumePresses() { for (const k in pressed) pressed[k] = false; }
export function anyHeld() { return Object.values(held).some(Boolean); }

// Used by the on-screen touch controls.
export function setHeld(action, on) {
  if (on && !held[action]) pressed[action] = true;
  held[action] = on;
}
export function tap(action) { pressed[action] = true; }
export const isTouch = () => matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0 || 'ontouchstart' in window;

export function resetInput() {
  consumePresses();
  for (const k in held) held[k] = false;
}
