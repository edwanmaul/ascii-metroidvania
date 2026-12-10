// All tuning lives here so a retune is a one-line change.
// Units: tiles and seconds; physics runs at a fixed 60 Hz tick.
export const TICK = 1 / 60;
export const VIEW_W = 24, VIEW_H = 13.5; // tiles on screen (16:9)
export const RES = 10; // character cells per tile: the screen is 240 x 135 characters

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
  parryTicks: 10, parryCooldown: 36, parryRecover: 14, riposteTicks: 90, // parry window, then a 2x counter
  plungeHang: 6, plungeSpeed: 30, plungeLag: 12, plungeRadius: 3, // dive: brief hang, fast drop, landing shock
  maxHp: 5, iframes: 70, knockTicks: 10, knockX: 9, knockY: 9,
};
export const G_RISE = (2 * P.jumpHeight) / P.apexTime ** 2;
export const V_JUMP = (2 * P.jumpHeight) / P.apexTime;

export const CRAWLER = { speed: 2.5, hp: 3, respawnTicks: 300, knock: 9 };

export const COLORS = {
  bg: '#222c3c',
  stone: '#4c566c', grass: '#5f9a5a', grass2: '#3f7448', soil: '#4a3e34',
  oneway: '#b48a52', spike: '#e4e8f0', root: '#4e6a55', bulb: '#9ff5e2',
  lantern: '#ffb877', eye: '#6ff7e0', crawlerEye: '#ffd76b',
  slash: '#ffffff', slashGlow: '#9ff3ff', spore: '#8ff0dc',
  hud: '#f1ead8', hudGlow: '#9ff3ff', hudDim: '#363d4c', hudSub: '#9aa4b8', debug: '#7fd4c1',
  playerHurt: '#ff6b5a', crawler: '#e07a3c', rock: ['#9aa4b8', '#646e82', '#41495a', '#2a303d', '#1b1f28'],
};
