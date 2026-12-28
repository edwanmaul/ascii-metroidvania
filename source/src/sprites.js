// Pixel-art sprites written as text: one character per pixel, '.' is transparent.
const OUTLINE = '#0b0e15';

// rows padded to a common width, then painted with a 1 px dark outline so the sprite
// separates from the background once it turns into characters
function paint(rows, pal) {
  const w = Math.max(...rows.map((r) => r.length)) + 2, h = rows.length + 2;
  const grid = [Array(w).fill('.'), ...rows.map((r) => ['.', ...r.padEnd(w - 2, '.'), '.']), Array(w).fill('.')];
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d');
  const solid = (x, y) => grid[y] && grid[y][x] && grid[y][x] !== '.';
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (solid(x, y)) { c.fillStyle = pal[grid[y][x]]; c.fillRect(x, y, 1, 1); }
    else if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) { c.fillStyle = OUTLINE; c.fillRect(x, y, 1, 1); }
  }
  return cv;
}
export const EYE = { x: 2, y: -16 };
const BENCH_PAL = { W: '#c08f5a', w: '#7a5534', T: '#9ff5e2' };
const BENCH = ['.......T........', '......TTT.......', '.......w........', '.WWWWWWWWWWWWWW.', '.wwwwwwwwwwwwww.', '.WWWWWWWWWWWWWW.', '..w..........w..', '..w..........w..', '.ww..........ww.'];
export function buildProps() { return { bench: paint(BENCH, BENCH_PAL) }; }
