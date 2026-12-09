// Draws everything as monospace characters on a Canvas 2D. Each tile is a square cell with one
// glyph centred in it (the square-cell idea from ascii-magic-art's canvas runtime). Rock, moss,
// roots, glow bulbs and two parallax layers are baked once into off-screen canvases; moving things
// are drawn per frame at sub-cell positions so motion stays smooth. A lantern-light mask around the
// player, mist, drifting spores and a vignette are layered on top.
import { VIEW_W, VIEW_H, COLORS as C, P } from './config.js';
import { SOLID, ONEWAY, SPIKE } from './level.js';
import { fx } from './fx.js';

export const FONT = 'Menlo, Consolas, "DejaVu Sans Mono", "Liberation Mono", monospace';
const MIRROR = { '/': '\\', '\\': '/', '(': ')', ')': '(', '<': '>', '>': '<', '{': '}', '}': '{', '[': ']', ']': '[', '`': "'", "'": '`' };
const mirror = (s) => [...s].reverse().map((c) => MIRROR[c] || c).join('');
const lerp = (a, b, t) => a + (b - a) * t;

// Player poses, facing right: 4 columns x 4 rows of small glyphs. Column 0 is the cloak's tail,
// the body is centred on column 2. Row 0 hood, row 1 mask with its eye, row 2 cloak, row 3 legs.
const POSE = {
  idle: [' /^\\', ' |o|', ' /#\\', ' / \\'],
  blink: [' /^\\', ' |-|', ' /#\\', ' / \\'],
  run1: [' /^\\', ' |o|', '~/#\\', ' / >'],
  run2: [' /^\\', ' |o|', '=/#\\', '  |>'],
  rise: [' /^\\', ' |o|', '~/#\\', ' /| '],
  fall: [' /^\\', ' |o|', '~|#|', ' / \\'],
  dash: [' /^\\', '=|o>', '=/#\\', '=   '],
  side: [' /^\\', ' |o|', ' /#=', ' / \\'],
  up: [' /^|', ' |o|', ' /#\\', ' / \\'],
  down: [' /^\\', ' |o|', ' /#\\', ' /|\\'],
  hurt: [' /^\\', ' |x|', ' \\#/', ' / \\'],
};
const BODY_ANCHOR = 2;
// Crawler (facing left): a shelled beetle with one glowing eye.
const CRAWL = [
  [' .-==-.', '(o#####)', " ' ' ' "],
  [' .-==-.', '(o#####)', "' ' ' '"],
];
// Sword arcs as [dx, dy, glyph] from the player's centre, facing right.
const ARC = {
  side: [[0.9, -1.2, "'"], [1.6, -0.8, '\\'], [2.1, -0.2, ')'], [2.1, 0.4, ')'], [1.6, 0.9, '/'], [0.9, 1.2, ',']],
  up: [[-1.2, -1.5, '/'], [-0.6, -2.1, '-'], [0, -2.4, '-'], [0.6, -2.1, '-'], [1.2, -1.5, '\\']],
  down: [[-1.2, 1.6, '\\'], [-0.6, 2.2, '-'], [0, 2.5, '-'], [0.6, 2.2, '-'], [1.2, 1.6, '/']],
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
// nudge a #rrggbb colour lighter (k > 0) or darker (k < 0)
function tint(hex, k) {
  const v = parseInt(hex.slice(1), 16);
  const f = (c) => Math.max(0, Math.min(255, Math.round(c + (k > 0 ? (255 - c) * k : c * k))));
  return `rgb(${f(v >> 16)},${f((v >> 8) & 255)},${f(v & 255)})`;
}

export class Renderer {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.cell = 16;
    this.spores = Array.from({ length: 46 }, (_, i) => ({
      x: hash(i, 1) * VIEW_W, y: hash(i, 2) * VIEW_H, s: 0.3 + hash(i, 3) * 0.7, ph: hash(i, 4) * 6.28,
    }));
  }

  resize(level) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cell = Math.max(6, Math.floor(Math.min((innerWidth * dpr) / VIEW_W, (innerHeight * dpr) / VIEW_H)));
    this.cv.width = VIEW_W * this.cell;
    this.cv.height = VIEW_H * this.cell;
    this.cv.style.width = this.cv.width / dpr + 'px';
    this.cv.style.height = this.cv.height / dpr + 'px';
    this.bakeTerrain(level);
    this.far = this.bakeLayer(level, 0.25, 0, [C.far0, C.far0], 0.5, '|:!.');
    this.mid = this.bakeLayer(level, 0.5, 40, [C.far1, C.far2], 0.42, SHADE);
    this.bakeOverlays();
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
    const put = (ch, x, y, col, size = 1.02, dy = 0.55) => {
      this.font(c, n * size); c.fillStyle = col; c.fillText(ch, (x + 0.5) * n, (y + dy) * n);
    };
    const air = (x, y) => lv.get(x, y) !== SOLID;
    const bulbs = [];

    for (let y = 0; y < lv.h; y++) {
      for (let x = 0; x < lv.w; x++) {
        const t = lv.get(x, y), r = hash(x, y), tone = (noise(x * 0.25, y * 0.25) - 0.5) * 0.35;
        if (t === SOLID) {
          const d = depth(lv, x, y);
          if (d === 1) {
            const top = air(x, y - 1), bottom = air(x, y + 1);
            const ch = r < 0.12 ? 'H' : '#';
            put(ch, x, y, tint(top ? C.rockTop : C.rock[0], tone));
          } else if (d === 2) put(r < 0.5 ? '%' : '#', x, y, tint(C.rock[1], tone));
          else if (d === 3) put(r < 0.5 ? '+' : '=', x, y, tint(C.rock[2], tone));
          else if (d === 4) put(r < 0.6 ? ':' : '.', x, y, tint(C.rock[3], tone));
          else if (r < 0.3) put('.', x, y, C.rock[4]);
          continue;
        }
        if (t === ONEWAY) {
          put('=', x, y, tint(C.oneway, tone), 1.02, 0.35);
          // little posts under the planks
          if (lv.get(x - 1, y) !== ONEWAY || lv.get(x + 1, y) !== ONEWAY) put('|', x, y, tint(C.oneway, -0.4), 0.8, 0.9);
          continue;
        }
        if (t === SPIKE) { put('^', x, y, tint(C.spike, tone), 1.1, 0.6); put('|', x, y, tint(C.spike, -0.5), 0.6, 0.95); continue; }
        // empty tile: moss on floors, roots and glow bulbs under ceilings
        if (lv.solid(x, y + 1) && r < 0.75) {
          const ch = ",'\"vw.;"[(r * 70) % 7 | 0];
          put(ch, x, y, tint(r < 0.4 ? C.moss : C.moss2, tone), 0.9, 0.82);
        }
        if (lv.solid(x, y - 1) && r < 0.16) {
          const len = 1 + ((hash(x, y + 7) * 5) | 0);
          for (let i = 0; i < len && air(x, y + i) && lv.get(x, y + i) === 0; i++) {
            const last = i === len - 1;
            put(last ? (hash(x, 3) < 0.22 ? 'o' : '.') : '|:;!'[(hash(x, y + i) * 4) | 0], x, y + i,
              last && hash(x, 3) < 0.22 ? C.bulb : tint(C.root, -i * 0.12), 0.9);
            if (last && hash(x, 3) < 0.22) bulbs.push([x + 0.5, y + i + 0.5]);
          }
        }
      }
    }
    // soft glow around the bulbs
    c.globalCompositeOperation = 'lighter';
    for (const [bx, by] of bulbs) {
      const g = c.createRadialGradient(bx * n, by * n, 0, bx * n, by * n, n * 4);
      g.addColorStop(0, 'rgba(90,220,200,0.28)'); g.addColorStop(1, 'rgba(90,220,200,0)');
      c.fillStyle = g; c.fillRect((bx - 4) * n, (by - 4) * n, n * 8, n * 8);
    }
    c.globalCompositeOperation = 'source-over';
  }

  // A parallax layer of stalactites and stalagmites drawn in shading characters.
  bakeLayer(lv, par, seed, cols, reach, chars) {
    const n = this.cell;
    const bw = Math.ceil(lv.w * par + VIEW_W * (1 - par)) + 2;
    const bh = Math.ceil(lv.h * par + VIEW_H * (1 - par)) + 2;
    const cv = document.createElement('canvas');
    cv.width = bw * n; cv.height = bh * n;
    const c = cv.getContext('2d');
    c.textAlign = 'center'; c.textBaseline = 'middle';
    this.font(c, n * 0.95);
    for (let x = 0; x < bw; x++) {
      const top = (noise(x * 0.13 + seed, 0.5) * 0.75 + noise(x * 0.6, 3.1 + seed) * 0.25) * bh * reach;
      const bot = (noise(x * 0.11 + seed, 7.7) * 0.75 + noise(x * 0.5, 9.3 + seed) * 0.25) * bh * reach * 0.9;
      for (let y = 0; y < bh; y++) {
        const d = Math.max(top - y, y - (bh - bot));
        let ch = '', col = '';
        if (d > 0) {
          const k = Math.floor(1 + (d / 6) * (chars.length - 2) + hash(x + seed, y) * 1.5);
          ch = chars[Math.min(k, Math.min(chars.length - 1, 4))];
          col = d > 5 ? cols[1] : cols[0];
        } else if (par > 0.3) {
          const r = hash(x + 99, y);
          if (r < 0.012) { ch = '.'; col = C.far1; } else if (r < 0.014) { ch = '*'; col = C.glint; }
        }
        if (ch) { c.fillStyle = col; c.fillText(ch, (x + 0.5) * n, (y + 0.55) * n); }
      }
    }
    return { cv, par };
  }

  bakeOverlays() {
    const w = this.cv.width, h = this.cv.height;
    const mk = (W, H) => { const cv = document.createElement('canvas'); cv.width = W; cv.height = H; return [cv, cv.getContext('2d')]; };
    // vignette
    let [cv, c] = mk(w, h);
    let g = c.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, w * 0.62);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.65)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    this.vig = cv;
    // lantern light: darkness with a soft hole, twice the screen so it can follow the player
    [cv, c] = mk(w * 2, h * 2);
    g = c.createRadialGradient(w, h, this.cell * 3, w, h, this.cell * 22);
    g.addColorStop(0, 'rgba(4,6,12,0)'); g.addColorStop(0.6, 'rgba(4,6,12,0.25)'); g.addColorStop(1, 'rgba(4,6,12,0.6)');
    c.fillStyle = g; c.fillRect(0, 0, w * 2, h * 2);
    this.light = cv;
    // mist near the bottom of the screen
    [cv, c] = mk(w, h);
    g = c.createLinearGradient(0, h * 0.55, 0, h);
    g.addColorStop(0, 'rgba(60,90,120,0)'); g.addColorStop(1, 'rgba(60,90,120,0.12)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    this.mist = cv;
  }

  draw(s, alpha) {
    const { ctx: c, cell: n } = this;
    const sh = fx.shake;
    const camX = lerp(s.cam.ox, s.cam.x, alpha) + (sh ? (Math.random() - 0.5) * sh : 0);
    const camY = lerp(s.cam.oy, s.cam.y, alpha) + (sh ? (Math.random() - 0.5) * sh : 0);
    const sx = (x) => (x - camX) * n, sy = (y) => (y - camY) * n;
    const time = s.time || 0;

    c.fillStyle = C.bg; c.fillRect(0, 0, this.cv.width, this.cv.height);
    for (const L of [this.far, this.mid]) c.drawImage(L.cv, -Math.round(camX * L.par * n), -Math.round(camY * L.par * n));
    this.drawSpores(camX, camY, time, 0.6);
    c.drawImage(this.terrain, -Math.round(camX * n), -Math.round(camY * n));
    c.textAlign = 'center'; c.textBaseline = 'middle';

    // enemies
    for (const e of s.enemies) {
      if (e.dead) continue;
      const x = lerp(e.ox, e.x, alpha), y = lerp(e.oy, e.y, alpha);
      const rows = CRAWL[(e.anim / 8) & 1].map((r) => (e.dir > 0 ? mirror(r) : r));
      this.sprite(rows, sx(x + e.w / 2), sy(y + e.h - 1.5), n * 0.4, n * 0.5, (r, ch) =>
        e.flash ? C.hit : ch === 'o' ? C.crawlerEye : r === 2 ? C.crawlerLeg : ch === '#' ? C.crawlerDark : C.crawler,
        (r, ch) => (ch === 'o' ? C.crawlerEye : null), (rows[0].length - 1) / 2);
    }

    // player: dash afterimages, then the body with squash and stretch
    const p = s.player;
    const px = lerp(p.ox, p.x, alpha), py = lerp(p.oy, p.y, alpha);
    for (const t of p.trail || []) {
      c.globalAlpha = t.life / 14 * 0.5;
      this.drawPlayer(POSE.dash, t.facing, sx(t.x + p.w / 2), sy(t.y + p.h), 0, () => C.trail, () => null);
    }
    c.globalAlpha = 1;
    if (!(p.inv > 0 && (p.inv >> 2) & 1)) {
      const hurtCol = p.knockT ? C.playerHurt : null;
      this.drawPlayer(this.pose(p), p.facing, sx(px + p.w / 2), sy(py + p.h), p.squash || 0,
        (r, ch) => hurtCol || colorOf(r, ch), (r, ch) => ('ox'.includes(ch) && r === 1 ? C.eye : null));
    }

    // sword arc
    if (p.atkT) {
      const t = P.attackTicks - p.atkT;
      if (t <= P.attackTo + 4) {
        c.globalAlpha = t <= P.attackTo ? 1 : 0.35;
        this.font(c, n * 1.3);
        c.shadowColor = C.slashGlow; c.shadowBlur = n * 0.8;
        const cx = px + p.w / 2, cy = py + p.h / 2, flip = p.atkDir === 'side' && p.facing < 0;
        ARC[p.atkDir].forEach(([dx, dy, ch], i) => {
          c.fillStyle = i === 0 || i === ARC[p.atkDir].length - 1 ? C.slashGlow : C.slash;
          c.fillText(flip ? MIRROR[ch] || ch : ch, sx(cx + (flip ? -dx : dx)), sy(cy + dy));
        });
        c.shadowBlur = 0; c.globalAlpha = 1;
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

    // light, mist, foreground spores, vignette
    const lx = Math.round(sx(px + p.w / 2) - this.cv.width), ly = Math.round(sy(py + p.h / 2) - this.cv.height);
    c.drawImage(this.light, lx, ly);
    c.drawImage(this.mist, 0, 0);
    this.drawSpores(camX, camY, time, 1.25);
    c.drawImage(this.vig, 0, 0);
    if (fx.flash) { c.globalAlpha = fx.flash / 12; c.fillStyle = fx.flashColor; c.fillRect(0, 0, this.cv.width, this.cv.height); c.globalAlpha = 1; }
    this.hud(s);
  }

  // glowing spores drifting upward, wrapped around the screen; depth sets parallax and size
  drawSpores(camX, camY, time, depthMul) {
    const { ctx: c, cell: n } = this;
    c.shadowColor = C.spore; c.shadowBlur = n * 0.6; c.fillStyle = C.spore;
    this.font(c, n * 0.7 * depthMul);
    const half = depthMul > 1 ? 1 : 0;
    this.spores.forEach((q, i) => {
      if ((i & 1) !== half) return;
      const par = q.s * depthMul;
      const x = ((((q.x - camX * par + Math.sin(time * 0.6 + q.ph) * 1.2) % VIEW_W) + VIEW_W) % VIEW_W);
      const y = ((((q.y - camY * par - time * q.s * 0.8) % VIEW_H) + VIEW_H) % VIEW_H);
      c.globalAlpha = (0.25 + 0.35 * Math.sin(time * 2 + q.ph) ** 2) * (depthMul > 1 ? 0.8 : 0.5);
      c.fillText(q.s > 0.75 ? '*' : '.', x * n, y * n);
    });
    c.globalAlpha = 1; c.shadowBlur = 0;
  }

  pose(p) {
    if (p.knockT) return POSE.hurt;
    if (p.dashT) return POSE.dash;
    if (p.atkT > 4) return POSE[p.atkDir];
    if (!p.grounded) return p.vy < 0 ? POSE.rise : POSE.fall;
    if (Math.abs(p.vx) > 0.5) return (p.anim / 6) & 1 ? POSE.run2 : POSE.run1;
    return p.anim % 200 < 8 ? POSE.blink : POSE.idle;
  }

  // feet at (fx, fy) in screen pixels; squash > 0 flattens, < 0 stretches
  drawPlayer(rows, facing, fxp, fyp, squash, color, glow) {
    const c = this.ctx, n = this.cell;
    const r = facing < 0 ? rows.map(mirror) : rows;
    const anchor = facing < 0 ? rows[0].length - 1 - BODY_ANCHOR : BODY_ANCHOR;
    c.save();
    c.translate(fxp, fyp);
    c.scale(1 + squash * 0.5, 1 - squash);
    const rowH = n * 0.62;
    this.sprite(r, 0, -rowH * rows.length, n * 0.6, rowH, color, glow, anchor);
    c.restore();
  }

  // rows of glyphs; column `anchor` sits on cx; colour and glow are picked per glyph
  sprite(rows, cx, top, colW, rowH, color, glow = () => null, anchor = (rows[0].length - 1) / 2) {
    const c = this.ctx;
    this.font(c, rowH * 1.15);
    rows.forEach((row, r) => {
      for (let i = 0; i < row.length; i++) {
        const ch = row[i];
        if (ch === ' ') continue;
        const g = glow(r, ch);
        if (g) { c.shadowColor = g; c.shadowBlur = this.cell * 0.7; }
        c.fillStyle = color(r, ch);
        c.fillText(ch, cx + (i - anchor) * colW, top + (r + 0.55) * rowH);
        if (g) c.shadowBlur = 0;
      }
    });
  }

  hud(s) {
    const { ctx: c, cell: n } = this, p = s.player;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    // health masks
    this.font(c, n * 0.8);
    c.fillStyle = C.hudDim;
    c.fillText('~-=-~-=-~-=-~', 5.2 * n, 2.75 * n);
    for (let i = 0; i < P.maxHp; i++) {
      const full = i < p.hp, x = (1.8 + i * 1.7) * n;
      this.font(c, n * 1.35);
      if (full) { c.shadowColor = C.hudGlow; c.shadowBlur = n * 0.6; }
      c.fillStyle = full ? C.hud : C.hudDim;
      c.fillText(full ? '0' : 'o', x, 1.65 * n);
      c.shadowBlur = 0;
    }
    // room title
    if (s.titleT > 0) {
      const a = Math.min(1, s.titleT / 60, (360 - s.titleT) / 40);
      c.globalAlpha = Math.max(0, a);
      this.font(c, n * 1.6); c.fillStyle = C.hud; c.shadowColor = C.hudGlow; c.shadowBlur = n;
      c.fillText('G U A   G E M A', (VIEW_W / 2) * n, VIEW_H * 0.28 * n);
      c.shadowBlur = 0;
      this.font(c, n * 0.8); c.fillStyle = C.hudSub;
      c.fillText('~ ruang uji ~', (VIEW_W / 2) * n, (VIEW_H * 0.28 + 1.6) * n);
      c.globalAlpha = 1;
    }
    if (s.msg && s.msg.t > 0) {
      c.globalAlpha = Math.min(1, s.msg.t / 30);
      this.font(c, n * 1.1); c.fillStyle = C.hud;
      c.fillText(s.msg.text, (VIEW_W / 2) * n, (VIEW_H * 0.3) * n);
      c.globalAlpha = 1;
    }
    if (s.hintT > 0) {
      const a = Math.min(1, s.hintT / 60);
      const text = 'A D gerak  ·  W lompat (tahan = tinggi)  ·  S serang (+ panah atas/bawah)  ·  Shift dash  ·  bawah+W turun  ·  ` debug';
      this.font(c, n * 0.62);
      const w = c.measureText(text).width + n * 2;
      c.globalAlpha = a * 0.7; c.fillStyle = '#0b0f18';
      c.fillRect((VIEW_W * n - w) / 2, (VIEW_H - 2) * n, w, n * 1.4);
      c.globalAlpha = a; c.fillStyle = C.hudSub;
      c.fillText(text, (VIEW_W / 2) * n, (VIEW_H - 1.3) * n);
      c.globalAlpha = 1;
    }
    if (s.debug) {
      c.textAlign = 'left';
      this.font(c, n * 0.7);
      c.fillStyle = 'rgba(5,7,12,0.8)'; c.fillRect(0.6 * n, 3.4 * n, 30 * n, 5 * n);
      c.fillStyle = C.debug;
      const j = p.jump;
      [
        `fps ${s.fps.toFixed(0)}   cell ${n}px`,
        `pos ${p.x.toFixed(2)}, ${p.y.toFixed(2)}   vel ${p.vx.toFixed(1)}, ${p.vy.toFixed(1)}`,
        `ground ${p.grounded ? 1 : 0}  air ${Math.min(p.airT, 99)}t  buffer ${p.buffer}  airdash ${p.airDash ? 1 : 0}  dashCd ${p.dashCd}`,
        `lompatan terakhir: tinggi ${j.height.toFixed(2)} tile, ke puncak ${j.apexTime.toFixed(2)} s`,
        `R = ulang dari awal`,
      ].forEach((t, i) => c.fillText(t, 1 * n, (4 + i * 0.9) * n));
    }
  }
}

// colour of a player glyph by row: hood, mask, cloak, legs
function colorOf(r, ch) {
  if (r === 1) return 'ox-'.includes(ch) ? C.eye : C.mask;
  if (ch === '=' && r === 2) return C.sword;
  if (ch === '~' || ch === '=') return C.cloakTail;
  return [C.hood, C.mask, C.cloak, C.legs][r];
}

// distance from a rock tile to the nearest open tile, capped at 5
function depth(lv, x, y) {
  for (let d = 1; d <= 4; d++)
    for (let dy = -d; dy <= d; dy++)
      for (let dx = -d; dx <= d; dx++)
        if ((Math.abs(dx) === d || Math.abs(dy) === d) && !lv.solid(x + dx, y + dy)) return d;
  return 5;
}
