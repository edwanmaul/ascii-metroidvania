// Pixel-art sprites written as text: one character per pixel, '.' is transparent.
// One sprite pixel becomes one ASCII cell on screen (10 cells per tile), drawn 1:1.
const PLAYER_PAL = {
  H: '#93a3c6', h: '#5b6a8c', M: '#f4ecd8', m: '#bfb59c', E: '#6ff7e0',
  C: '#5a6a96', c: '#39456a', L: '#a9b2c8', l: '#6c7590', R: '#e0583f', r: '#9a3424', S: '#eef3fb',
};
// The hooded wanderer, facing right: head, scarf, cloak, legs; 12 px wide body, 20 px tall.
const HEAD = [
  '....hhhh....',
  '...hHHHHh...',
  '..hHHHHHHh..',
  '..hHMMMMHh..',
  '..hMMMMMMh..',
  '..hMMmMEEh..',
  '..hMMMMMMh..',
  '...hMMMMh...',
];
const HEAD_BLINK = HEAD.map((r, i) => (i === 5 ? '..hMMmMmmh..' : r));
const HEAD_HURT = HEAD.map((r, i) => (i === 5 ? '..hEMmMEMh..' : r));
const SCARF = ['..rRRRRRRr..', 'rrRRRRRRRRr.'];
const CLOAK = {
  idle: ['..cCCCCCCc..', '.cCCCCCCCCc.', '.cCCCCCCCCc.', 'cCCCCCCCCCCc', 'cCCCCCCCCCCc', '.cccccccccc.'],
  run: ['..cCCCCCCc..', 'ccCCCCCCCCc.', 'cCCCCCCCCCc.', 'ccCCCCCCCCCc', '.cCCCCCCCCCc', '..cccccccc..'],
  flare: ['..cCCCCCCc..', '.cCCCCCCCCc.', 'cCCCCCCCCCCc', 'cCCCCCCCCCCc', 'cCc.cCCc.cCc', 'c...c..c...c'],
  side: ['..cCCCCCCcSS', '.cCCCCCCCCSSS', '.cCCCCCCCCc.', 'cCCCCCCCCCCc', 'cCCCCCCCCCCc', '.cccccccccc.'],
  up: ['..cCCCCCCcS.', '.cCCCCCCCCS.', '.cCCCCCCCCc.', 'cCCCCCCCCCCc', 'cCCCCCCCCCCc', '.cccccccccc.'],
  down: ['..cCCCCCCc..', '.cCCCCCCCCc.', '.cCCCCCCCCc.', 'cCCCCSCCCCCc', 'cCCCCSCCCCCc', '.ccccSccccc.'],
  parry: ['..cCCCCCCcS.', '.cCCCCCCCCSS', '.cCCCCCCCCSS', 'cCCCCCCCCCSc', 'cCCCCCCCCCCc', '.cccccccccc.'],
  plunge: ['.cCCCCCCCc..', '.cCCCCCCCc..', '..cCCCCCc...', '..cCCCCCc...', '...cCSCc....', '....cSc.....'],
  dash: ['cccCCCCCCc..', 'ccCCCCCCCCcS', 'cCCCCCCCCCSS', 'ccCCCCCCCCc.', '..cccccccc..', '............'],
};
const LEGS = {
  idle: ['...LL..LL...', '...LL..LL...', '...LL..LL...', '..lLL..lLL..'],
  run1: ['..LL...LL...', '.LL.....LL..', 'LL.......LL.', 'l.........l.'],
  run2: ['....LLLL....', '....LL.LL...', '...LL...LL..', '...l.....l..'],
  tuck: ['...LLLLL....', '....LLL.....', '............', '............'],
  dash: ['............', '............', '............', '............'],
  down: ['...LLSLL....', '.....S......', '.....S......', '............'],
  plunge: ['....LSL.....', '.....S......', '.....S......', '.....S......'],
};
const pose = (head, cloak, legs) => [...head, ...SCARF, ...cloak, ...legs];
const PLAYER = {
  idle: pose(HEAD, CLOAK.idle, LEGS.idle),
  blink: pose(HEAD_BLINK, CLOAK.idle, LEGS.idle),
  run1: pose(HEAD, CLOAK.run, LEGS.run1),
  run2: pose(HEAD, CLOAK.run, LEGS.run2),
  rise: pose(HEAD, CLOAK.idle, LEGS.tuck),
  fall: pose(HEAD, CLOAK.flare, LEGS.idle),
  dash: pose(HEAD, CLOAK.dash, LEGS.dash),
  side: pose(HEAD, CLOAK.side, LEGS.idle),
  up: pose(HEAD, CLOAK.up, LEGS.idle),
  down: pose(HEAD, CLOAK.down, LEGS.down),
  hurt: pose(HEAD_HURT, CLOAK.flare, LEGS.run1),
  parry: pose(HEAD, CLOAK.parry, LEGS.idle),
  plunge: pose(HEAD, CLOAK.plunge, LEGS.plunge),
};
const CRAWLER_PAL = { o: '#9c4a26', O: '#e07a3c', d: '#ffc07a', y: '#ffe27a', l: '#8a5a48' };
const SHELL = [
  '......oooo......',
  '....ooOOOOoo....',
  '...oOOdOOOOdOo..',
  '..oOOOOOOdOOOOo.',
  '.oOOdOOOOOOOdOOo',
  'yyOOOOOOOOOOOOOo',
  'yOOOOOOOOOOOOOOo',
  '.oooooooooooooo.',
];
const CRAWLER = [
  [...SHELL, '..l..l...l..l...', '.l..l...l..l....'],
  [...SHELL, '...l..l...l..l..', '..l..l...l..l...'],
];
const OUTLINE = '#0b0e15';

// rows padded to a common width, then painted with a 1 px dark outline so the sprite
// separates from the background once it turns into characters
function paint(rows, pal, tintAll) {
  const w = Math.max(...rows.map((r) => r.length)) + 2, h = rows.length + 2;
  const grid = [Array(w).fill('.'), ...rows.map((r) => ['.', ...r.padEnd(w - 2, '.'), '.']), Array(w).fill('.')];
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  const solid = (x, y) => grid[y] && grid[y][x] && grid[y][x] !== '.';
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (solid(x, y)) { c.fillStyle = tintAll || pal[grid[y][x]]; c.fillRect(x, y, 1, 1); }
    else if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) { c.fillStyle = OUTLINE; c.fillRect(x, y, 1, 1); }
  }
  return cv;
}
const flip = (rows) => { const w = Math.max(...rows.map((r) => r.length)); return rows.map((r) => [...r.padEnd(w, '.')].reverse().join('')); };

// sprites.player[pose] = { r, l } (facing right / left); red = hurt flash, ghost = dash trail
export function buildSprites() {
  const player = {}, red = {}, ghost = {};
  for (const [k, rows] of Object.entries(PLAYER)) {
    player[k] = { r: paint(rows, PLAYER_PAL), l: paint(flip(rows), PLAYER_PAL) };
    red[k] = { r: paint(rows, PLAYER_PAL, '#ff5a48'), l: paint(flip(rows), PLAYER_PAL, '#ff5a48') };
    ghost[k] = { r: paint(rows, PLAYER_PAL, '#3fa9c4'), l: paint(flip(rows), PLAYER_PAL, '#3fa9c4') };
  }
  const crawler = CRAWLER.map((rows) => ({ l: paint(rows, CRAWLER_PAL), r: paint(flip(rows), CRAWLER_PAL), w: paint(rows, CRAWLER_PAL, '#ffffff'), wr: paint(flip(rows), CRAWLER_PAL, '#ffffff') }));
  return { player, red, ghost, crawler };
}
// where the glowing eye sits in the right-facing sprite, from the feet centre (pixels)
export const EYE = { x: 2, y: -16 };

// ---- more creatures and props -----------------------------------------------------------------
const MOTH_PAL = { p: '#5b3f8c', P: '#a47ce0', v: '#3a2c55', V: '#7a62b4', y: '#ff7be0' };
const MOTH = [
  ['pp..........pp', 'pPp........pPp', 'pPPp..vv..pPPp', '.pPPp.VV.pPPp.', '..ppVVyyVVpp..', '....vVVVVv....', '.....vvvv.....', '......vv......'],
  ['..............', '..............', '......vv......', '.ppPPVVVVPPpp.', 'pPPPPVyyVPPPPp', 'pPPp.VVVV.pPPp', 'pp...vvvv...pp', '......vv......'],
];
const SPIT_PAL = { g: '#2f6b5a', G: '#4fa88a', y: '#b9e26a', Y: '#f4ff9a', t: '#3d5a3a', l: '#5d8a4a' };
const SPIT = [
  ['....gggg....', '...gGGGGg...', '..gGGyyGGg..', '.gGGyYYyGGg.', '.gGGyYYyGGg.', '..gGGyyGGg..', '...gGGGGg...', '.....tt.....', '..l..tt..l..', '..ll.tt.ll..', '...lltttll..', '..tttttttt..'],
  ['...gggggg...', '..gGGGGGGg..', '.gGGYYYYGGg.', 'gGGYYYYYYGGg', 'gGGYYYYYYGGg', '.gGGYYYYGGg.', '..gGGGGGGg..', '.....tt.....', '..l..tt..l..', '..ll.tt.ll..', '...lltttll..', '..tttttttt..'],
];
const BENCH_PAL = { W: '#c08f5a', w: '#7a5534', T: '#9ff5e2' };
const BENCH = ['.......T........', '......TTT.......', '.......w........', '.WWWWWWWWWWWWWW.', '.wwwwwwwwwwwwww.', '.WWWWWWWWWWWWWW.', '..w..........w..', '..w..........w..', '.ww..........ww.'];

// The Rubrikator is drawn from shapes: a domed, plated body of red ink with a quill-horn, eyes and legs.
function paintBoss(frame, tint) {
  const W = 42, H = 28, cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  const px = (x, y, col) => { c.fillStyle = tint || col; c.fillRect(x, y, 1, 1); };
  // legs
  for (let i = 0; i < 4; i++) {
    const lx = 10 + i * 7 + (frame && i % 2 ? 1 : 0);
    for (let k = 0; k < 6; k++) px(lx + (k > 3 ? (i < 2 ? -1 : 1) : 0), 21 + k, '#6e4a3a');
  }
  // shell
  for (let y = 0; y < 22; y++) for (let x = 0; x < W; x++) {
    const dx = (x - 24) / 17, dy = (y - 21) / 18;
    if (dx * dx + dy * dy > 1 || y > 21) continue;
    const edge = dx * dx + dy * dy > 0.86;
    const plate = (Math.floor(Math.atan2(dy, dx) * 4) & 1) === 0;
    const spot = (x * 7 + y * 13) % 23 === 0;
    px(x, y, edge ? '#4a0f16' : spot ? '#ffd0a0' : plate ? '#d23a3a' : '#8e1f2a');
  }
  // head with horn and eyes (facing left)
  for (let y = 10; y < 22; y++) for (let x = 2; x < 12; x++) {
    const dx = (x - 8) / 6, dy = (y - 16) / 6;
    if (dx * dx + dy * dy <= 1) px(x, y, dx * dx + dy * dy > 0.7 ? '#3a0c12' : '#6e1622');
  }
  for (let k = 0; k < 7; k++) { px(4 - (k >> 1), 10 - k, '#f1e2c0'); px(5 - (k >> 1), 10 - k, '#c9b48e'); }
  for (const [x, y] of [[4, 15], [5, 15], [4, 16], [7, 14], [8, 14]]) px(x, y, '#ffe27a');
  return cv;
}

function flipCanvas(src) {
  const cv = document.createElement('canvas');
  cv.width = src.width; cv.height = src.height;
  const c = cv.getContext('2d');
  c.translate(src.width, 0); c.scale(-1, 1); c.drawImage(src, 0, 0);
  return cv;
}
const both = (cv) => ({ l: cv, r: flipCanvas(cv) });

export function buildProps() {
  return {
    moth: MOTH.map((rows) => ({ ...both(paint(rows, MOTH_PAL)), wl: paint(rows, MOTH_PAL, '#fff'), wr: flipCanvas(paint(rows, MOTH_PAL, '#fff')) })),
    spit: SPIT.map((rows) => ({ ...both(paint(rows, SPIT_PAL)), wl: paint(rows, SPIT_PAL, '#fff'), wr: flipCanvas(paint(rows, SPIT_PAL, '#fff')) })),
    bench: paint(BENCH, BENCH_PAL),
    boss: [0, 1].map((f) => ({ ...both(paintBoss(f)), wl: paintBoss(f, '#ffffff'), wr: flipCanvas(paintBoss(f, '#ffffff')), tl: paintBoss(f, '#ff6a3d'), tr: flipCanvas(paintBoss(f, '#ff6a3d')) })),
  };
}
