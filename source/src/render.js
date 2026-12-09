// Draws everything as monospace characters on a Canvas 2D. Each tile is a square cell with one
// glyph centred in it (the square-cell idea from ascii-magic-art's canvas runtime). Rock and the
// parallax background are baked once into off-screen canvases; moving things are drawn per frame
// at sub-cell positions so motion stays smooth.
import { VIEW_W, VIEW_H, COLORS, P } from './config.js';
import { SOLID, ONEWAY, SPIKE } from './level.js';
import { fx } from './fx.js';

export const FONT = 'Menlo, Consolas, "DejaVu Sans Mono", "Liberation Mono", monospace';
const PARALLAX = 0.5;
const MIRROR = { '/': '\\', '\\': '/', '(': ')', ')': '(', '<': '>', '>': '<', '{': '}', '}': '{', '[': ']', ']': '[', '`': "'", "'": '`' };
const mirror = (s) => [...s].reverse().map((c) => MIRROR[c] || c).join('');
const lerp = (a, b, t) => a + (b - a) * t;

// Player poses: 3 columns x 3 rows of small glyphs, facing right.
const POSE = {
  idle: [' o ', '/|\\', '/ \\'],
  blink: [' - ', '/|\\', '/ \\'],
  run1: [' o ', '/|-', '/ >'],
  run2: [' o ', '-|\\', ' |\\'],
  rise: ['\\o ', ' |\\', '/ /'],
  fall: ['\\o/', ' | ', '/ \\'],
  dash: ['   ', '=o>', '= >'],
  side: [' o ', '/|=', '/ \\'],
  up: [' o|', '/| ', '/ \\'],
  down: [' o ', '/|\\', '/|\\'],
  hurt: [' x ', '\\|/', '/ \\'],
};
const CRAWL = [['.-.', '(@)'], ['.-.', ')@(']];
// Sword arcs as [dx, dy, glyph] from the player's centre, facing right.
const ARC = {
  side: [[1.0, -1.1, "'"], [1.7, -0.6, '\\'], [2.1, 0, ')'], [1.7, 0.6, '/'], [1.0, 1.1, ',']],
  up: [[-1.0, -1.6, '/'], [-0.5, -2.1, '-'], [0, -2.3, '-'], [0.5, -2.1, '-'], [1.0, -1.6, '\\']],
  down: [[-1.0, 1.6, '\\'], [-0.5, 2.1, '-'], [0, 2.3, '-'], [0.5, 2.1, '-'], [1.0, 1.6, '/']],
};
const SHADE = ' .:-=+*#%@';

function hash(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi;
  const s = (t) => t * t * (3 - 2 * t), a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * s(u) + (c - a) * s(v) + (a - b - c + d) * s(u) * s(v);
}

export class Renderer {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.cell = 16;
  }

  resize(level) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cell = Math.max(6, Math.floor(Math.min((innerWidth * dpr) / VIEW_W, (innerHeight * dpr) / VIEW_H)));
    this.cv.width = VIEW_W * this.cell;
    this.cv.height = VIEW_H * this.cell;
    this.cv.style.width = this.cv.width / dpr + 'px';
    this.cv.style.height = this.cv.height / dpr + 'px';
    this.bakeTerrain(level);
    this.bakeBackground(level);
    this.bakeVignette();
  }

  font(c, size) {
    const f = `bold ${Math.round(size)}px ${FONT}`;
    if (c.font !== f) c.font = f;
  }

  bakeTerrain(lv) {
    const n = this.cell, cv = (this.terrain = document.createElement('canvas'));
    cv.width = lv.w * n; cv.height = lv.h * n;
    const c = cv.getContext('2d');
    c.textAlign = 'center'; c.textBaseline = 'middle';
    this.font(c, n * 1.02);
    for (let y = 0; y < lv.h; y++) {
      for (let x = 0; x < lv.w; x++) {
        const t = lv.get(x, y);
        let ch = '', col = '';
        if (t === SOLID) {
          const d = depth(lv, x, y), r = hash(x, y);
          if (d === 1) { ch = r < 0.15 ? 'H' : '#'; col = lv.solid(x, y - 1) ? COLORS.rock[0] : COLORS.rockTop; }
          else if (d === 2) { ch = r < 0.5 ? '%' : '#'; col = COLORS.rock[1]; }
          else if (d === 3) { ch = r < 0.5 ? '+' : '='; col = COLORS.rock[2]; }
          else if (d === 4) { ch = r < 0.6 ? ':' : '.'; col = COLORS.rock[3]; }
          else if (r < 0.35) { ch = '.'; col = COLORS.rock[4]; }
        } else if (t === ONEWAY) { ch = '='; col = COLORS.oneway; }
        else if (t === SPIKE) { ch = '^'; col = COLORS.spike; }
        if (ch) { c.fillStyle = col; c.fillText(ch, (x + 0.5) * n, (y + 0.55) * n); }
      }
    }
  }

  bakeBackground(lv) {
    const n = this.cell;
    const bw = Math.ceil(lv.w * PARALLAX + VIEW_W * (1 - PARALLAX)) + 2;
    const bh = Math.ceil(lv.h * PARALLAX + VIEW_H * (1 - PARALLAX)) + 2;
    const cv = (this.bg = document.createElement('canvas'));
    cv.width = bw * n; cv.height = bh * n;
    const c = cv.getContext('2d');
    c.fillStyle = COLORS.bg; c.fillRect(0, 0, cv.width, cv.height);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    this.font(c, n * 0.95);
    for (let x = 0; x < bw; x++) {
      const top = (noise(x * 0.13, 0.5) * 0.75 + noise(x * 0.6, 3.1) * 0.25) * bh * 0.42;
      const bot = (noise(x * 0.11, 7.7) * 0.75 + noise(x * 0.5, 9.3) * 0.25) * bh * 0.38;
      for (let y = 0; y < bh; y++) {
        const inTop = top - y, inBot = y - (bh - bot);
        const d = Math.max(inTop, inBot);
        let ch = '', col = '';
        if (d > 0) {
          const k = Math.min(SHADE.length - 1, Math.floor(1 + (d / 6) * (SHADE.length - 2) + hash(x, y) * 1.5));
          ch = SHADE[Math.min(k, 4)];
          col = d > 5 ? COLORS.far2 : COLORS.far1;
        } else {
          const r = hash(x + 99, y);
          if (r < 0.015) { ch = '.'; col = COLORS.far1; }
          else if (r < 0.017) { ch = '*'; col = COLORS.glint; }
        }
        if (ch) { c.fillStyle = col; c.fillText(ch, (x + 0.5) * n, (y + 0.55) * n); }
      }
    }
  }

  bakeVignette() {
    const w = this.cv.width, h = this.cv.height, cv = (this.vig = document.createElement('canvas'));
    cv.width = w; cv.height = h;
    const c = cv.getContext('2d');
    const g = c.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, w * 0.62);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.7)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  }

  draw(s, alpha) {
    const { ctx: c, cell: n } = this;
    const sh = fx.shake;
    const camX = lerp(s.cam.ox, s.cam.x, alpha) + (sh ? (Math.random() - 0.5) * sh : 0);
    const camY = lerp(s.cam.oy, s.cam.y, alpha) + (sh ? (Math.random() - 0.5) * sh : 0);
    const sx = (x) => (x - camX) * n, sy = (y) => (y - camY) * n;

    c.fillStyle = COLORS.bg; c.fillRect(0, 0, this.cv.width, this.cv.height);
    c.drawImage(this.bg, -Math.round(camX * PARALLAX * n), -Math.round(camY * PARALLAX * n));
    c.drawImage(this.terrain, -Math.round(camX * n), -Math.round(camY * n));
    c.textAlign = 'center'; c.textBaseline = 'middle';

    // enemies
    for (const e of s.enemies) {
      if (e.dead) continue;
      const x = lerp(e.ox, e.x, alpha), y = lerp(e.oy, e.y, alpha);
      const rows = CRAWL[(e.anim / 10) & 1];
      this.sprite(rows.map((r) => (e.dir > 0 ? mirror(r) : r)), sx(x + e.w / 2), sy(y - 0.2), n * 0.7, n * 0.6, e.flash ? COLORS.hit : COLORS.crawler);
    }

    // player
    const p = s.player;
    const px = lerp(p.ox, p.x, alpha), py = lerp(p.oy, p.y, alpha);
    if (!(p.inv > 0 && (p.inv >> 2) & 1)) {
      const rows = this.pose(p);
      this.sprite(p.facing < 0 ? rows.map(mirror) : rows, sx(px + p.w / 2), sy(py + p.h - 2.2), n * 0.7, n * 0.74, p.knockT ? COLORS.playerHurt : COLORS.player);
    }

    // sword arc
    if (p.atkT) {
      const t = P.attackTicks - p.atkT;
      if (t <= P.attackTo + 3) {
        c.globalAlpha = t <= P.attackTo ? 1 : 0.4;
        this.font(c, n * 1.25);
        c.fillStyle = COLORS.slash;
        const cx = px + p.w / 2, cy = py + p.h / 2;
        for (const [dx, dy, ch] of ARC[p.atkDir]) {
          const flip = p.atkDir === 'side' && p.facing < 0;
          c.fillText(flip ? MIRROR[ch] || ch : ch, sx(cx + (flip ? -dx : dx)), sy(cy + dy));
        }
        c.globalAlpha = 1;
      }
    }

    // particles
    this.font(c, n * 0.9);
    for (const q of fx.parts) {
      c.globalAlpha = Math.min(1, (q.life / q.max) * 1.5);
      c.fillStyle = q.color;
      c.fillText(q.ch, sx(lerp(q.ox, q.x, alpha)), sy(lerp(q.oy, q.y, alpha)));
    }
    c.globalAlpha = 1;

    c.drawImage(this.vig, 0, 0);
    if (fx.flash) { c.globalAlpha = fx.flash / 12; c.fillStyle = fx.flashColor; c.fillRect(0, 0, this.cv.width, this.cv.height); c.globalAlpha = 1; }
    this.hud(s);
  }

  pose(p) {
    if (p.knockT) return POSE.hurt;
    if (p.dashT) return POSE.dash;
    if (p.atkT > 4) return POSE[p.atkDir];
    if (!p.grounded) return p.vy < 0 ? POSE.rise : POSE.fall;
    if (Math.abs(p.vx) > 0.5) return (p.anim / 6) & 1 ? POSE.run2 : POSE.run1;
    return p.anim % 200 < 8 ? POSE.blink : POSE.idle;
  }

  // rows of glyphs centred on cx, top edge at top
  sprite(rows, cx, top, colW, rowH, color) {
    const c = this.ctx;
    this.font(c, rowH * 1.12);
    c.fillStyle = color;
    rows.forEach((row, r) => {
      for (let i = 0; i < row.length; i++) {
        if (row[i] !== ' ') c.fillText(row[i], cx + (i - (row.length - 1) / 2) * colW, top + (r + 0.55) * rowH);
      }
    });
  }

  hud(s) {
    const { ctx: c, cell: n } = this, p = s.player;
    c.textAlign = 'center';
    this.font(c, n * 1.3);
    for (let i = 0; i < P.maxHp; i++) {
      c.fillStyle = i < p.hp ? COLORS.hud : COLORS.hudDim;
      c.fillText(i < p.hp ? 'O' : 'o', (1.6 + i * 1.5) * n, 1.6 * n);
    }
    if (s.msg && s.msg.t > 0) {
      c.globalAlpha = Math.min(1, s.msg.t / 30);
      this.font(c, n * 1.1); c.fillStyle = COLORS.hud;
      c.fillText(s.msg.text, (VIEW_W / 2) * n, (VIEW_H * 0.3) * n);
      c.globalAlpha = 1;
    }
    if (s.hintT > 0) {
      c.globalAlpha = Math.min(1, s.hintT / 60) * 0.85;
      this.font(c, n * 0.75); c.fillStyle = COLORS.hud;
      c.fillText('A D gerak   W lompat (tahan = tinggi)   S serang (+ panah atas/bawah)   Shift dash   bawah+W turun   ` debug', (VIEW_W / 2) * n, (VIEW_H - 1.2) * n);
      c.globalAlpha = 1;
    }
    if (s.debug) {
      c.textAlign = 'left';
      this.font(c, n * 0.7);
      c.fillStyle = 'rgba(5,7,12,0.8)'; c.fillRect(0.6 * n, 2.8 * n, 30 * n, 5 * n);
      c.fillStyle = COLORS.debug;
      const j = p.jump;
      [
        `fps ${s.fps.toFixed(0)}   cell ${n}px`,
        `pos ${p.x.toFixed(2)}, ${p.y.toFixed(2)}   vel ${p.vx.toFixed(1)}, ${p.vy.toFixed(1)}`,
        `ground ${p.grounded ? 1 : 0}  air ${Math.min(p.airT, 99)}t  buffer ${p.buffer}  airdash ${p.airDash ? 1 : 0}  dashCd ${p.dashCd}`,
        `lompatan terakhir: tinggi ${j.height.toFixed(2)} tile, ke puncak ${j.apexTime.toFixed(2)} s`,
        `R = ulang dari awal`,
      ].forEach((t, i) => c.fillText(t, 1 * n, (3.4 + i * 0.9) * n));
    }
  }
}

// distance from a rock tile to the nearest open tile, capped at 5
function depth(lv, x, y) {
  for (let d = 1; d <= 4; d++)
    for (let dy = -d; dy <= d; dy++)
      for (let dx = -d; dx <= d; dx++)
        if ((Math.abs(dx) === d || Math.abs(dy) === d) && !lv.solid(x + dx, y + dy)) return d;
  return 5;
}
