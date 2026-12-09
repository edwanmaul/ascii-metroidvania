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
  dash: ['cccCCCCCCc..', 'ccCCCCCCCCcS', 'cCCCCCCCCCSS', 'ccCCCCCCCCc.', '..cccccccc..', '............'],
};
const LEGS = {
  idle: ['...LL..LL...', '...LL..LL...', '...LL..LL...', '..lLL..lLL..'],
  run1: ['..LL...LL...', '.LL.....LL..', 'LL.......LL.', 'l.........l.'],
  run2: ['....LLLL....', '....LL.LL...', '...LL...LL..', '...l.....l..'],
  tuck: ['...LLLLL....', '....LLL.....', '............', '............'],
  dash: ['............', '............', '............', '............'],
  down: ['...LLSLL....', '.....S......', '.....S......', '............'],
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
