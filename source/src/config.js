// All tuning lives here so a retune is a one-line change.
// Units: tiles and seconds; physics runs at a fixed 60 Hz tick.
export const TICK = 1 / 60;
export const VIEW_W = 64, VIEW_H = 36; // tiles on screen (16:9)

export const P = {
  w: 0.8, h: 1.8,
  runSpeed: 9, accelTicks: 4, decelTicks: 3, airControl: 0.65,
  jumpHeight: 3.9, apexTime: 0.34, fallMul: 1.8, termVel: 22,
  apexHangFrac: 0.3, apexHangMul: 0.6, // half gravity near the apex while jump is held
  cutMul: 0.4, // releasing jump early multiplies upward speed by this
  coyoteTicks: 6, bufferTicks: 7, corner: 0.45,
  dashSpeed: 24, dashTicks: 9, dashCooldown: 30,
  attackTicks: 16, attackFrom: 1, attackTo: 7, attackCooldown: 20,
  pogoMul: 0.8, recoil: 7, recoilTicks: 6,
  maxHp: 5, iframes: 70, knockTicks: 10, knockX: 9, knockY: 9,
};
export const G_RISE = (2 * P.jumpHeight) / P.apexTime ** 2;
export const V_JUMP = (2 * P.jumpHeight) / P.apexTime;

export const CRAWLER = { speed: 2.5, hp: 3, respawnTicks: 300, knock: 9 };

export const COLORS = {
  bg: '#05070c',
  far0: '#0c121c', far1: '#111a26', far2: '#16202e', glint: '#2b4a55',
  rock: ['#9aa4b8', '#646e82', '#41495a', '#2a303d', '#1b1f28'],
  rockTop: '#b9c3d3', oneway: '#b48a52', spike: '#e4e8f0',
  moss: '#5f9a78', moss2: '#3f6d58', root: '#4a6a5c', bulb: '#8ff0dc',
  hood: '#8b98b4', mask: '#f1ead8', eye: '#7fe8d6', cloak: '#5a6782', cloakTail: '#3f4a61', legs: '#a3adc2',
  sword: '#dfe6f2', trail: '#4fb8c9',
  playerHurt: '#ff6b5a', slash: '#ffffff', slashGlow: '#9ff3ff',
  crawler: '#f08a4b', crawlerDark: '#b5582f', crawlerLeg: '#a0705a', crawlerEye: '#ffd76b',
  hit: '#ffffff', spore: '#8ff0dc',
  hud: '#f1ead8', hudGlow: '#9ff3ff', hudDim: '#363d4c', hudSub: '#9aa4b8', debug: '#7fd4c1',
};
