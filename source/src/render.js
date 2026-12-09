// Dense coloured ASCII renderer.
//  1. The world is painted as small coloured pixels into a scene canvas (RES pixels per tile,
//     one pixel per character cell): baked rock, moss, roots and parallax layers, pixel-art sprites.
//  2. A WebGL2 shader lights every cell (warm lantern on the player, teal glow bulbs, sword flashes),
//     picks a glyph by brightness from a glyph atlas and tints it with the cell's colour, so every
//     cell on screen is a character (the image-to-ASCII "look" idea from ascii-magic-art).
//  3. The HUD is drawn crisp on a 2D overlay canvas.
import { VIEW_W, VIEW_H, RES, COLORS as C, P } from './config.js';
import { SOLID, ONEWAY, SPIKE } from './level.js';
import { fx } from './fx.js';
import { buildSprites, EYE } from './sprites.js';

export const FONT = 'Menlo, Consolas, "DejaVu Sans Mono", "Liberation Mono", monospace';
const RAMP = " .'`:-~=+*ixoO#%@";
const COLS = VIEW_W * RES, ROWS = Math.round(VIEW_H * RES);
const MAX_LIGHTS = 24;
const K = RES / 6; // sizes below were tuned at 6 cells per tile
const lerp = (a, b, t) => a + (b - a) * t;
const SPR_P = 1, SPR_E = 1; // sprites are authored at 10 px per tile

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
const rgb = (hex) => { const v = parseInt(hex.slice(1), 16); return [v >> 16, (v >> 8) & 255, v & 255]; };
const hexToGL = (hex) => rgb(hex).map((v) => v / 255);

const VS = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0.0, 1.0); }`;
const FS = `#version 300 es
precision highp float;
uniform sampler2D uScene, uGlyphs;
uniform vec2 uGrid, uRes;
uniform float uN, uAmbient;
uniform int uCount;
uniform vec4 uLights[${MAX_LIGHTS}];
uniform vec3 uLightCol[${MAX_LIGHTS}];
out vec4 o;
void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 cs = uRes / uGrid;
  vec2 cell = floor(p / cs);
  vec2 local = (p - cell * cs) / cs;
  vec4 sc = texture(uScene, (cell + 0.5) / uGrid);
  vec3 light = vec3(uAmbient);
  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    if (i >= uCount) break;
    float f = clamp(1.0 - length(cell + 0.5 - uLights[i].xy) / uLights[i].z, 0.0, 1.0);
    light += uLightCol[i] * (f * f) * uLights[i].w;
  }
  vec3 col = sc.rgb * light;
  float lum = dot(col, vec3(0.3, 0.59, 0.11));
  float g = clamp(floor(pow(clamp(lum * 1.5, 0.0, 1.0), 0.75) * uN + 0.5), 1.0, uN - 1.0);
  float m = texture(uGlyphs, vec2((g + local.x) / uN, local.y)).r;
  vec3 tc = col * 2.4 / (1.0 + col * 1.3); // soft tone map keeps hues instead of clipping to white
  o = vec4(tc * m, 1.0);
}`;

export class Renderer {
  constructor(canvas) {
    this.cv = canvas;
    this.gl = canvas.getContext('webgl2', { antialias: false });
    if (!this.gl) throw new Error('Browser ini belum mendukung WebGL2.');
    this.scene = document.createElement('canvas');
    this.scene.width = COLS; this.scene.height = ROWS;
    this.sc = this.scene.getContext('2d', { alpha: false });
    this.sc.imageSmoothingEnabled = false;
    this.hudCv = document.createElement('canvas');
    this.hudCv.style.cssText = 'position:absolute;pointer-events:none';
    canvas.after(this.hudCv);
    this.ctx = this.hudCv.getContext('2d');
    this.sprites = buildSprites();
    this.spores = Array.from({ length: 70 }, (_, i) => ({ x: hash(i, 1) * COLS, y: hash(i, 2) * ROWS, s: 0.3 + hash(i, 3) * 0.7, ph: hash(i, 4) * 6.28 }));
    this.initGL();
  }

  initGL() {
    const gl = this.gl;
    const sh = (type, src) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      return s;
    };
    const pr = (this.prog = gl.createProgram());
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr); gl.useProgram(pr);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'a');
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.u = {};
    for (const n of ['uScene', 'uGlyphs', 'uGrid', 'uRes', 'uN', 'uAmbient', 'uCount', 'uLights', 'uLightCol']) this.u[n] = gl.getUniformLocation(pr, n);
    const tex = (unit) => {
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    this.sceneTex = tex(0);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.glyphTex = tex(1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.uniform1i(this.u.uScene, 0); gl.uniform1i(this.u.uGlyphs, 1);
    gl.uniform2f(this.u.uGrid, COLS, ROWS); gl.uniform1f(this.u.uN, RAMP.length);
    this.lightBuf = new Float32Array(MAX_LIGHTS * 4); this.lightCol = new Float32Array(MAX_LIGHTS * 3);
  }

  bakeGlyphs(px) {
    const S = Math.max(8, px * 2), cv = document.createElement('canvas');
    cv.width = S * RAMP.length; cv.height = S;
    const c = cv.getContext('2d');
    c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height);
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `bold ${Math.round(S * 1.05)}px ${FONT}`;
    [...RAMP].forEach((ch, i) => c.fillText(ch, (i + 0.5) * S, S * 0.56));
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.glyphTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
  }

  resize(level) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const px = Math.max(3, Math.floor(Math.min((innerWidth * dpr) / COLS, (innerHeight * dpr) / ROWS)));
    this.px = px; this.cell = px * RES; // HUD works in tile-sized units
    for (const cv of [this.cv, this.hudCv]) {
      cv.width = COLS * px; cv.height = ROWS * px;
      cv.style.width = cv.width / dpr + 'px'; cv.style.height = cv.height / dpr + 'px';
    }
    const r = this.cv.getBoundingClientRect();
    this.hudCv.style.left = r.left + 'px'; this.hudCv.style.top = r.top + 'px';
    this.gl.viewport(0, 0, this.cv.width, this.cv.height);
    this.gl.uniform2f(this.u.uRes, this.cv.width, this.cv.height);
    this.bakeGlyphs(px);
    if (this.level !== level) { this.level = level; this.bakeWorld(level); }
  }

  bakeWorld(lv) {
    this.bulbs = [];
    this.terrain = this.bakeTerrain(lv);
    this.far = this.bakeLayer(lv, 0.3, 11, [52, 66, 92], 0.45);
    this.mid = this.bakeLayer(lv, 0.6, 47, [70, 84, 110], 0.35);
  }

  bakeTerrain(lv) {
    const W = lv.w * RES, H = lv.h * RES;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d'), img = c.createImageData(W, H), d = img.data;
    const set = (x, y, col, a = 255) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 4; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = a; };
    const depth = new Uint8Array(lv.w * lv.h);
    for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) depth[y * lv.w + x] = lv.solid(x, y) ? tileDepth(lv, x, y) : 0;
    const stone = rgb(C.stone), grass = rgb(C.grass), grass2 = rgb(C.grass2), soil = rgb(C.soil), wood = rgb(C.oneway), spike = rgb(C.spike), root = rgb(C.root), bulb = rgb(C.bulb);
    const mul = (col, k) => col.map((v) => Math.max(0, Math.min(255, v * k)));

    for (let py = 0; py < H; py++) {
      for (let px = 0; px < W; px++) {
        const tx = (px / RES) | 0, ty = (py / RES) | 0, lx = px % RES, ly = py % RES, t = lv.get(tx, ty);
        if (t === SOLID) {
          const dep = depth[ty * lv.w + tx];
          // brick-ish stone: offset rows of 6x3 blocks with dark mortar
          const by = (py / 5) | 0, bx = ((px + (by & 1) * 5) / 10) | 0;
          const mortar = py % 5 === 0 || (px + (by & 1) * 5) % 10 === 0;
          let k = (0.75 + hash(bx, by) * 0.45) * (0.85 + noise(px * 0.15, py * 0.15) * 0.3) * (mortar ? 0.6 : 1);
          k *= [1, 1, 0.72, 0.52, 0.38, 0.28][dep];
          let col = mul(stone, k);
          const airAbove = !lv.solid(tx, ty - 1), airBelow = !lv.solid(tx, ty + 1);
          if (airAbove && ly < 3) col = mul(hash(px, py) < 0.5 ? grass : grass2, 0.85 + hash(px, 7) * 0.3);
          else if (airAbove && ly < 5) col = mul(soil, 0.9 + hash(px, py) * 0.2);
          if (airBelow && ly === RES - 1) col = mul(col, 0.6);
          set(px, py, col);
        } else if (t === ONEWAY) {
          if (ly < 3) set(px, py, mul(wood, (ly === 2 ? 0.6 : 1) * (0.85 + hash(px, 3) * 0.3)));
          else if ((lv.get(tx - 1, ty) !== ONEWAY && lx >= 1 && lx <= 2) || (lv.get(tx + 1, ty) !== ONEWAY && lx >= RES - 3 && lx <= RES - 2)) set(px, py, mul(wood, 0.55));
        } else if (t === SPIKE) {
          const u = (lx % (RES / 2)) / (RES / 2) + 0.1;
          if (Math.abs(u - 0.5) * 2 < (ly + 1) / RES || ly === RES - 1) set(px, py, mul(spike, 0.65 + (ly / RES) * 0.45));
        }
      }
    }
    // grass blades above floors, roots and bulbs under ceilings
    for (let tx = 0; tx < lv.w; tx++) {
      for (let ty = 0; ty < lv.h; ty++) {
        if (lv.get(tx, ty) !== 0) continue;
        if (lv.solid(tx, ty + 1)) {
          for (let lx = 0; lx < RES; lx++) {
            const px = tx * RES + lx, h = (hash(px, ty) * 7) | 0;
            for (let i = 0; i < h; i++) set(px, ty * RES + RES - 1 - i, mul(i ? grass : grass2, 0.7 + i * 0.12));
          }
        }
        if (lv.solid(tx, ty - 1)) {
          for (let lx = 0; lx < RES; lx += 3) {
            const px = tx * RES + lx;
            if (hash(px, ty + 5) > 0.2) continue;
            const len = 3 + ((hash(px, ty) * 24) | 0);
            let y = ty * RES;
            for (let i = 0; i < len && !lv.solid((px / RES) | 0, ((y + i) / RES) | 0); i++) set(px + (hash(i, px) < 0.2 ? 1 : 0), y + i, mul(root, 1 - i * 0.03));
            if (hash(px, 3) < 0.25) {
              const by = y + len;
              for (let oy = 0; oy < 3; oy++) for (let ox = -1; ox < 2; ox++) if (ox * oy !== 1 && ox * oy !== -1 || oy === 1) set(px + ox, by + oy, bulb);
              this.bulbs.push([px, by + 1]);
            }
          }
        }
      }
    }
    c.putImageData(img, 0, 0);
    return cv;
  }

  // distant cave walls: stalactites and stalagmites in dim bricks, filling the whole layer
  bakeLayer(lv, par, seed, base, reach) {
    const W = Math.ceil((lv.w * par + VIEW_W * (1 - par)) * RES) + 4;
    const H = Math.ceil((lv.h * par + VIEW_H * (1 - par)) * RES) + 4;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d'), img = c.createImageData(W, H), d = img.data;
    for (let x = 0; x < W; x++) {
      const top = (noise(x * 0.012 + seed, 0.5) * 0.8 + noise(x * 0.055, seed) * 0.2) * H * reach;
      const bot = (noise(x * 0.011 + seed, 7.7) * 0.8 + noise(x * 0.05, seed + 3) * 0.2) * H * reach * 0.8;
      for (let y = 0; y < H; y++) {
        const i = (y * W + x) * 4;
        const rock = y < top || y > H - bot;
        if (!rock) { d[i + 3] = 0; continue; }
        const by = (y / 5) | 0, mortar = y % 5 === 0 || (x + (by & 1) * 5) % 10 === 0;
        const k = (0.7 + hash(((x + (by & 1) * 5) / 10) | 0, by + seed) * 0.5) * (mortar ? 0.65 : 1);
        d[i] = base[0] * k; d[i + 1] = base[1] * k; d[i + 2] = base[2] * k; d[i + 3] = 255;
      }
    }
    c.putImageData(img, 0, 0);
    return { cv, par };
  }

  draw(s, alpha) {
    const c = this.sc, sp = this.sprites;
    const sh = fx.shake;
    const camX = lerp(s.cam.ox, s.cam.x, alpha) + (sh ? (Math.random() - 0.5) * sh : 0);
    const camY = lerp(s.cam.oy, s.cam.y, alpha) + (sh ? (Math.random() - 0.5) * sh : 0);
    const X = (x) => Math.round((x - camX) * RES), Y = (y) => Math.round((y - camY) * RES);
    const time = s.time || 0;
    const lights = [];

    // background: a faint stone haze everywhere so every cell gets a character
    c.fillStyle = C.bg; c.fillRect(0, 0, COLS, ROWS);
    for (const L of [this.far, this.mid]) c.drawImage(L.cv, -Math.round(camX * L.par * RES), -Math.round(camY * L.par * RES));
    c.drawImage(this.terrain, -Math.round(camX * RES), -Math.round(camY * RES));

    // spores
    c.fillStyle = C.spore;
    for (const q of this.spores) {
      const x = ((((q.x - camX * RES * q.s + Math.sin(time * 0.6 + q.ph) * 6) % COLS) + COLS) % COLS) | 0;
      const y = ((((q.y - camY * RES * q.s - time * q.s * 8) % ROWS) + ROWS) % ROWS) | 0;
      if (Math.sin(time * 2 + q.ph) > -0.3) c.fillRect(x, y, q.s > 0.7 ? 2 : 1, q.s > 0.7 ? 2 : 1);
    }

    // enemies
    for (const e of s.enemies) {
      if (e.dead) continue;
      const x = lerp(e.ox, e.x, alpha), y = lerp(e.oy, e.y, alpha);
      const f = sp.crawler[(e.anim / 8) & 1], img = e.flash ? (e.dir > 0 ? f.wr : f.w) : e.dir > 0 ? f.r : f.l;
      const w = Math.round(img.width * SPR_E), h = Math.round(img.height * SPR_E);
      c.drawImage(img, X(x + e.w / 2) - (w >> 1), Y(y + e.h) - h, w, h);
      lights.push([X(x + e.w / 2) + (e.dir > 0 ? 6 : -6), Y(y + e.h) - 5, 12, 0.5, C.crawlerEye]);
    }

    // player
    const p = s.player, px = lerp(p.ox, p.x, alpha), py = lerp(p.oy, p.y, alpha);
    const pose = this.pose(p), side = p.facing < 0 ? 'l' : 'r';
    for (const t of p.trail || []) {
      if (t.life < 5) continue;
      const g = sp.ghost.dash[t.facing < 0 ? 'l' : 'r'];
      const w = g.width * SPR_P, h = g.height * SPR_P;
      c.globalAlpha = t.life / 14; c.drawImage(g, X(t.x + p.w / 2) - w / 2, Y(t.y + p.h) - h, w, h); c.globalAlpha = 1;
    }
    if (!(p.inv > 0 && (p.inv >> 2) & 1)) {
      const img = (p.knockT ? sp.red : sp.player)[pose][side];
      const sq = p.squash || 0, w = Math.round(img.width * SPR_P * (1 + sq * 0.5)), h = Math.round(img.height * SPR_P * (1 - sq));
      c.drawImage(img, X(px + p.w / 2) - (w >> 1), Y(py + p.h) - h, w, h);
    }
    const pcx = X(px + p.w / 2), pcy = Y(py + p.h / 2);
    if (!p.knockT) lights.push([pcx + EYE.x * p.facing, Y(py + p.h) + EYE.y, 9, 0.9, C.eye]);
    lights.push([pcx, pcy - 3, 95 * K, 0.95, C.lantern]);

    // sword arc
    if (p.atkT) {
      const t = P.attackTicks - p.atkT;
      if (t <= P.attackTo + 3) {
        const base = p.atkDir === 'up' ? -Math.PI / 2 : p.atkDir === 'down' ? Math.PI / 2 : p.facing > 0 ? 0 : Math.PI;
        const sweep = Math.min(1, (t + 1) / (P.attackTo - P.attackFrom + 1));
        c.fillStyle = t <= P.attackTo ? C.slash : C.slashGlow;
        for (let a = -1.25; a <= -1.25 + 2.5 * sweep; a += 0.03) {
          for (let r = Math.round(8 * K); r <= Math.round(12 * K); r++) {
            if (r === Math.round(12 * K) && hash(a * 100 | 0, r) < 0.5) continue;
            c.fillRect(Math.round(pcx + Math.cos(base + a) * r), Math.round(pcy + Math.sin(base + a) * r * 0.9), 1, 1);
          }
        }
        const ax = pcx + Math.cos(base) * 10 * K, ay = pcy + Math.sin(base) * 9 * K;
        lights.push([ax, ay, 26 * K, 1.0, C.slashGlow]);
      }
    }

    // particles
    for (const q of fx.parts) {
      c.globalAlpha = Math.min(1, (q.life / q.max) * 1.5);
      c.fillStyle = q.color;
      c.fillRect(X(lerp(q.ox, q.x, alpha)), Y(lerp(q.oy, q.y, alpha)), 2, 2);
    }
    c.globalAlpha = 1;
    if (fx.flash) { c.globalAlpha = fx.flash / 14; c.fillStyle = fx.flashColor; c.fillRect(0, 0, COLS, ROWS); c.globalAlpha = 1; }

    // glow bulbs in view
    const ox = Math.round(camX * RES), oy = Math.round(camY * RES);
    for (const [bx, by] of this.bulbs) {
      const x = bx - ox, y = by - oy;
      if (x > -50 && x < COLS + 50 && y > -50 && y < ROWS + 50) lights.push([x, y, 30 * K, 0.6 + 0.1 * Math.sin(time * 2 + bx), C.bulb]);
    }
    this.flush(lights);
    this.hud(s);
  }

  flush(lights) {
    const gl = this.gl, n = Math.min(lights.length, MAX_LIGHTS);
    for (let i = 0; i < n; i++) {
      const [x, y, r, k, col] = lights[i];
      this.lightBuf.set([x, y, r, k], i * 4);
      this.lightCol.set(hexToGL(col), i * 3);
    }
    gl.uniform1i(this.u.uCount, n);
    gl.uniform4fv(this.u.uLights, this.lightBuf);
    gl.uniform3fv(this.u.uLightCol, this.lightCol);
    gl.uniform1f(this.u.uAmbient, 0.5);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.scene);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  pose(p) {
    if (p.knockT) return 'hurt';
    if (p.dashT) return 'dash';
    if (p.atkT > 4) return p.atkDir;
    if (!p.grounded) return p.vy < 0 ? 'rise' : 'fall';
    if (Math.abs(p.vx) > 0.5) return (p.anim / 6) & 1 ? 'run2' : 'run1';
    return p.anim % 200 < 8 ? 'blink' : 'idle';
  }

  font(c, size) {
    const f = `bold ${Math.round(size)}px ${FONT}`;
    if (c.font !== f) c.font = f;
  }

  hud(s) {
    const c = this.ctx, n = this.cell * 0.6, p = s.player, W = this.hudCv.width, H = this.hudCv.height;
    c.clearRect(0, 0, this.hudCv.width, this.hudCv.height);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    this.font(c, n * 0.55);
    c.fillStyle = C.hudDim;
    c.fillText('~-=-~-=-~-=-~', 3.6 * n, 1.9 * n);
    for (let i = 0; i < P.maxHp; i++) {
      const full = i < p.hp, x = (1.2 + i * 1.15) * n;
      this.font(c, n * 0.95);
      if (full) { c.shadowColor = C.hudGlow; c.shadowBlur = n * 0.4; }
      c.fillStyle = full ? C.hud : C.hudDim;
      c.fillText(full ? '0' : 'o', x, 1.1 * n);
      c.shadowBlur = 0;
    }
    if (s.titleT > 0) {
      c.globalAlpha = Math.max(0, Math.min(1, s.titleT / 60, (360 - s.titleT) / 40));
      this.font(c, n * 1.1); c.fillStyle = C.hud; c.shadowColor = C.hudGlow; c.shadowBlur = n * 0.7;
      c.fillText('G U A   G E M A', W / 2, H * 0.26);
      c.shadowBlur = 0;
      this.font(c, n * 0.55); c.fillStyle = C.hudSub;
      c.fillText('~ ruang uji ~', W / 2, H * 0.26 + 1.1 * n);
      c.globalAlpha = 1;
    }
    if (s.msg && s.msg.t > 0) {
      c.globalAlpha = Math.min(1, s.msg.t / 30);
      this.font(c, n * 0.8); c.fillStyle = C.hud;
      c.fillText(s.msg.text, W / 2, H * 0.3);
      c.globalAlpha = 1;
    }
    if (s.hintT > 0) {
      const a = Math.min(1, s.hintT / 60);
      const text = 'A D gerak  ·  W lompat (tahan = tinggi)  ·  S serang (+ panah atas/bawah)  ·  Shift dash  ·  bawah+W turun  ·  ` debug';
      this.font(c, n * 0.42);
      const w = c.measureText(text).width + n * 1.4;
      c.globalAlpha = a * 0.75; c.fillStyle = '#0b0f18';
      c.fillRect((W - w) / 2, H - 1.4 * n, w, n * 0.95);
      c.globalAlpha = a; c.fillStyle = C.hudSub;
      c.fillText(text, W / 2, H - 0.92 * n);
      c.globalAlpha = 1;
    }
    if (s.debug) {
      c.textAlign = 'left';
      this.font(c, n * 0.45);
      c.fillStyle = 'rgba(5,7,12,0.8)'; c.fillRect(0.4 * n, 2.3 * n, 19 * n, 3.2 * n);
      c.fillStyle = C.debug;
      const j = p.jump;
      [
        `fps ${s.fps.toFixed(0)}   grid ${COLS}x${ROWS}, ${this.px}px per char`,
        `pos ${p.x.toFixed(2)}, ${p.y.toFixed(2)}   vel ${p.vx.toFixed(1)}, ${p.vy.toFixed(1)}`,
        `ground ${p.grounded ? 1 : 0}  air ${Math.min(p.airT, 99)}t  buffer ${p.buffer}  airdash ${p.airDash ? 1 : 0}  dashCd ${p.dashCd}`,
        `lompatan terakhir: tinggi ${j.height.toFixed(2)} tile, ke puncak ${j.apexTime.toFixed(2)} s`,
        `R = ulang dari awal`,
      ].forEach((t, i) => c.fillText(t, 0.7 * n, (2.7 + i * 0.58) * n));
    }
  }
}

function tileDepth(lv, x, y) {
  for (let d = 1; d <= 4; d++)
    for (let dy = -d; dy <= d; dy++)
      for (let dx = -d; dx <= d; dx++)
        if ((Math.abs(dx) === d || Math.abs(dy) === d) && !lv.solid(x + dx, y + dy)) return d;
  return 5;
}
