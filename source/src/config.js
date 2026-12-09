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
  far1: '#101722', far2: '#151d2a', far3: '#243047', glint: '#2b4a55',
  rock: ['#a7b0c2', '#6d7688', '#454d5e', '#2c3240', '#1d212b'],
  rockTop: '#c4ccd9', oneway: '#b48a52', spike: '#dfe4ee',
  player: '#efe8d6', playerHurt: '#ff6b5a', slash: '#ffffff',
  crawler: '#ff8a3d', hit: '#ffffff',
  hud: '#efe8d6', hudDim: '#3a4150', debug: '#7fd4c1',
};
