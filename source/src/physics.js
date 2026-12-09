import { SOLID, ONEWAY } from './level.js';
const EPS = 1e-4;

export const overlap = (a, b) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

// true if any tile of type `type` touches the box
export function touchesTile(lv, b, type) {
  for (let y = Math.floor(b.y + EPS); y <= Math.floor(b.y + b.h - EPS); y++)
    for (let x = Math.floor(b.x + EPS); x <= Math.floor(b.x + b.w - EPS); x++)
      if (lv.get(x, y) === type) return true;
  return false;
}

// Move along x and stop at rock. Speeds stay under one tile per tick, so one check is enough.
export function moveX(b, dx, lv) {
  b.x += dx; b.hitWall = 0;
  if (!dx) return;
  const y0 = Math.floor(b.y + EPS), y1 = Math.floor(b.y + b.h - EPS);
  const c = dx > 0 ? Math.floor(b.x + b.w - EPS) : Math.floor(b.x + EPS);
  for (let y = y0; y <= y1; y++) {
    if (lv.solid(c, y)) {
      if (dx > 0) { b.x = c - b.w; b.hitWall = 1; } else { b.x = c + 1; b.hitWall = -1; }
      return;
    }
  }
}

// Move along y. One-way platforms only stop a body falling onto them from above.
export function moveY(b, dy, lv, dropThrough = false) {
  const prevBottom = b.y + b.h;
  b.y += dy; b.grounded = false; b.hitCeil = false;
  if (!dy) return;
  const x0 = Math.floor(b.x + EPS), x1 = Math.floor(b.x + b.w - EPS);
  if (dy > 0) {
    const r = Math.floor(b.y + b.h - EPS);
    for (let x = x0; x <= x1; x++) {
      const t = lv.get(x, r);
      if (t === SOLID || (t === ONEWAY && !dropThrough && prevBottom <= r + EPS)) {
        b.y = r - b.h; b.grounded = true; return;
      }
    }
  } else {
    const r = Math.floor(b.y + EPS);
    for (let x = x0; x <= x1; x++) if (lv.solid(x, r)) { b.y = r + 1; b.hitCeil = true; return; }
  }
}

export function fitsAt(lv, x, y, w, h) {
  for (let ty = Math.floor(y + EPS); ty <= Math.floor(y + h - EPS); ty++)
    for (let tx = Math.floor(x + EPS); tx <= Math.floor(x + w - EPS); tx++)
      if (lv.solid(tx, ty)) return false;
  return true;
}
