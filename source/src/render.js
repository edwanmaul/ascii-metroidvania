// Two layers of one world: Iluminasi (pixel art) and Naskah (ASCII).
//  1. The world is painted as small coloured pixels into a scene canvas (RES pixels per tile):
//     baked rock, moss, roots and parallax layers, pixel-art sprites.
//  2. A mask canvas of the same size marks the cells where the painted page has torn and the raw
//     text underneath shows: monsters (mutated words), loose type walls, ink cracks, projectiles,
//     syllables and letter debris.
//  3. A WebGL2 shader lights every cell (warm lantern on the player, glow bulbs, sword flashes).
//     Unmasked cells are drawn as plain pixels (Iluminasi). Masked cells pick a glyph by brightness
//     from a glyph atlas and tint it with the cell's colour (Naskah), flickering a little.
//  4. The HUD is drawn crisp on a 2D overlay canvas.
import { VIEW_W, VIEW_H, RES, COLORS as C, P } from './config.js';
import { SOLID, ONEWAY, SPIKE, GATE, BRITTLE, INK } from './level.js';
import { drawPrologue } from './prologue.js';
import { ART } from './assets.js';
import { KITAB, DOCTRINE, MELT_LETTER, TEXT, UI, syllables } from './story.js';
import { fx } from './fx.js';
import { buildSprites, buildProps, EYE } from './sprites.js';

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
uniform sampler2D uScene, uGlyphs, uMask;
uniform vec2 uGrid, uRes;
uniform float uN, uAmbient, uTime;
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
  vec3 tc = col * 2.4 / (1.0 + col * 1.3); // soft tone map keeps hues instead of clipping to white
  if (sc.a < 0.5) {
    // empty air in the codex build: let the painted cathedral behind show through, darker away from light
    float lit = clamp((light.r + light.g + light.b) / 3.0 - uAmbient, 0.0, 1.5);
    o = vec4(0.0, 0.0, 0.0, clamp(0.6 - lit * 0.45, 0.08, 0.6));
    return;
  }
  float naskah = texture(uMask, (cell + 0.5) / uGrid).r;
  if (naskah < 0.5) {
    // Iluminasi: plain pixels, lit more gently than glyphs (a pixel fills its whole cell)
    vec3 pc = sc.rgb * (0.35 + 0.65 * light);
    o = vec4(pc * 1.1 / (1.0 + pc * 0.15), 1.0);
    return;
  }
  // Naskah: a glyph by brightness, and now and then a cell flickers to its neighbour glyph
  float flick = step(0.9, fract(sin(dot(cell, vec2(12.9898, 78.233)) + floor(uTime * 9.0) * 1.7) * 43758.5453));
  float g = clamp(floor(pow(clamp(lum * 1.5, 0.0, 1.0), 0.75) * uN + 0.5) + flick, 1.0, uN - 1.0);
  float m = texture(uGlyphs, vec2((g + local.x) / uN, local.y)).r;
  o = vec4(tc * m * 1.25, 1.0);
}`;

export class Renderer {
  constructor(canvas) {
    this.cv = canvas;
    this.gl = canvas.getContext('webgl2', { antialias: false, alpha: !!ART, premultipliedAlpha: true });
    if (!this.gl) throw new Error(UI.noGL);
    this.scene = document.createElement('canvas');
    this.scene.width = COLS; this.scene.height = ROWS;
    this.sc = this.scene.getContext('2d', { alpha: !!ART });
    this.sc.imageSmoothingEnabled = false;
    this.mask = document.createElement('canvas');
    this.mask.width = COLS; this.mask.height = ROWS;
    this.mk = this.mask.getContext('2d', { alpha: false });
    this.hudCv = document.createElement('canvas');
    this.hudCv.style.cssText = 'position:absolute;pointer-events:none';
    canvas.after(this.hudCv);
    this.ctx = this.hudCv.getContext('2d');
    this.sprites = buildSprites();
    this.props = buildProps();
    this.spores = Array.from({ length: 70 }, (_, i) => ({ x: hash(i, 1) * COLS, y: hash(i, 2) * ROWS, s: 0.3 + hash(i, 3) * 0.7, ph: hash(i, 4) * 6.28 }));
    this.initGL();
    if (ART) {
      const img = (src) => { const i = new Image(); i.src = src; return i; };
      this.art = { title: img(ART.title), wraith: img(ART.wraith), meta: ART.wraithMeta };
      canvas.style.background = `#05070c url(${ART.cathedral}) 0 50% / auto 112% repeat-x`;
    }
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
    for (const n of ['uScene', 'uGlyphs', 'uMask', 'uGrid', 'uRes', 'uN', 'uAmbient', 'uTime', 'uCount', 'uLights', 'uLightCol']) this.u[n] = gl.getUniformLocation(pr, n);
    const tex = (unit) => {
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    this.sceneTex = tex(0);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    this.glyphTex = tex(1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    this.maskTex = tex(2);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.uniform1i(this.u.uScene, 0); gl.uniform1i(this.u.uGlyphs, 1); gl.uniform1i(this.u.uMask, 2);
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
    // phones get a lower pixel ratio to keep the frame rate up
    const coarse = matchMedia('(pointer: coarse)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
    const px = Math.max(3, Math.floor(Math.min((innerWidth * dpr) / COLS, (innerHeight * dpr) / ROWS)));
    this.px = px; this.cell = px * RES; // HUD works in tile-sized units
    // fill the window (keeping 16:9) even when the whole-pixel size leaves a gap
    const cssW = Math.min(innerWidth, (innerHeight * COLS) / ROWS), cssH = (cssW * ROWS) / COLS;
    this.cssW = cssW;
    for (const cv of [this.cv, this.hudCv]) {
      cv.width = COLS * px; cv.height = ROWS * px;
      cv.style.width = cssW + 'px'; cv.style.height = cssH + 'px';
    }
    const r = this.cv.getBoundingClientRect();
    this.hudCv.style.left = r.left + 'px'; this.hudCv.style.top = r.top + 'px';
    this.gl.viewport(0, 0, this.cv.width, this.cv.height);
    this.gl.uniform2f(this.u.uRes, this.cv.width, this.cv.height);
    this.bakeGlyphs(px);
    if (this.level !== level) this.setLevel(level);
  }

  setLevel(level) { this.level = level; this.bakeWorld(level); }

  bakeWorld(lv) {
    this.bulbs = [];
    this.terrain = this.bakeTerrain(lv);
    this.terrainMask = this.bakeTerrainMask(lv);
    if (!ART) {
      this.far = this.bakeLayer(lv, 0.3, 11, [52, 66, 92], 0.45);
      this.mid = this.bakeLayer(lv, 0.6, 47, [70, 84, 110], 0.35);
    }
  }

  bakeTerrain(lv) {
    const W = lv.w * RES, H = lv.h * RES;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d'), img = c.createImageData(W, H), d = img.data;
    const set = (x, y, col, a = 255) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 4; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = a; };
    const depth = new Uint8Array(lv.w * lv.h);
    for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) depth[y * lv.w + x] = lv.solid(x, y) ? tileDepth(lv, x, y) : 0;
    const stone = rgb(ART ? '#4d4447' : C.stone), grass = rgb(ART ? '#8a7a66' : C.grass), grass2 = rgb(ART ? '#b8963e' : C.grass2), soil = rgb(ART ? '#3a3234' : C.soil), wood = rgb(C.oneway), spike = rgb(C.spike), root = rgb(C.root), bulb = rgb(C.bulb);
    const mul = (col, k) => col.map((v) => Math.max(0, Math.min(255, v * k)));

    for (let py = 0; py < H; py++) {
      for (let px = 0; px < W; px++) {
        const tx = (px / RES) | 0, ty = (py / RES) | 0, lx = px % RES, ly = py % RES, t = lv.get(tx, ty);
        if (t === SOLID && !lv.brittle(tx, ty)) {
          const dep = depth[ty * lv.w + tx];
          // brick-ish stone: offset rows of 6x3 blocks with dark mortar
          const by = (py / 5) | 0, bx = ((px + (by & 1) * 5) / 10) | 0;
          const mortar = py % 5 === 0 || (px + (by & 1) * 5) % 10 === 0;
          let k = (0.75 + hash(bx, by) * 0.45) * (0.85 + noise(px * 0.15, py * 0.15) * 0.3) * (mortar ? 0.6 : 1);
          k *= [1, 1, 0.72, 0.52, 0.38, 0.28][dep];
          let col = mul(stone, k);
          const airAbove = !lv.solid(tx, ty - 1), airBelow = !lv.solid(tx, ty + 1);
          if (ART && airAbove && ly < 3) col = mul(ly === 2 ? grass2 : grass, 0.85 + hash(px >> 2, 7) * 0.25);
          else if (airAbove && ly < 3) col = mul(hash(px, py) < 0.5 ? grass : grass2, 0.85 + hash(px, 7) * 0.3);
          else if (airAbove && ly < 5) col = mul(soil, 0.9 + hash(px, py) * 0.2);
          if (airBelow && ly === RES - 1) col = mul(col, 0.6);
          set(px, py, col);
        } else if (lv.brittle(tx, ty) || lv.ink(tx, ty)) {
          // raw Naskah: green-black ink with bright strokes, so the glyphs vary
          const ink = lv.ink(tx, ty);
          const k = ink ? 0.25 + hash(px, py) * 0.55 : (lx === 0 || ly === 0 ? 0.25 : 0.5 + hash(px >> 1, py) * 0.7);
          set(px, py, mul(ink ? [90, 200, 130] : [150, 230, 170], k));
          continue;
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
        if (ART || lv.get(tx, ty) !== 0 || lv.ink(tx, ty)) continue;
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

  // loose type and ink cracks are Naskah: white in the mask
  bakeTerrainMask(lv) {
    const cv = document.createElement('canvas'); cv.width = lv.w * RES; cv.height = lv.h * RES;
    const c = cv.getContext('2d');
    c.fillStyle = '#000'; c.fillRect(0, 0, cv.width, cv.height);
    c.fillStyle = '#fff';
    for (let ty = 0; ty < lv.h; ty++) for (let tx = 0; tx < lv.w; tx++) {
      if (lv.brittle(tx, ty)) c.fillRect(tx * RES, ty * RES, RES, RES);
      else if (lv.ink(tx, ty)) {
        // a ragged tear: most of the tile, with a few cells of the painted page left at the edges
        for (let y = 0; y < RES; y++) for (let x = 0; x < RES; x++) {
          const e = Math.min(x, y, RES - 1 - x, RES - 1 - y);
          if (e > 1 || hash(tx * RES + x, ty * RES + y) < 0.45) c.fillRect(tx * RES + x, ty * RES + y, 1, 1);
        }
      }
    }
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
    this.camX = camX; this.camY = camY;
    const time = s.time || 0;
    const lights = [];

    // background (in the codex build the painted cathedral sits behind the canvas instead)
    if (ART) {
      c.clearRect(0, 0, COLS, ROWS);
      const tile = (this.cssW || innerWidth) / VIEW_W;
      this.cv.style.backgroundPositionX = `${-Math.round(((s.room ? s.room.x : 0) + camX) * tile * 0.3)}px`;
    } else { c.fillStyle = C.bg; c.fillRect(0, 0, COLS, ROWS); }
    const m = this.mk;
    m.fillStyle = '#000'; m.fillRect(0, 0, COLS, ROWS);
    m.drawImage(this.terrainMask, -Math.round(camX * RES), -Math.round(camY * RES));
    m.fillStyle = '#fff';
    if (!ART) for (const L of [this.far, this.mid]) c.drawImage(L.cv, -Math.round(camX * L.par * RES), -Math.round(camY * L.par * RES));
    c.drawImage(this.terrain, -Math.round(camX * RES), -Math.round(camY * RES));

    // spores
    c.fillStyle = ART ? '#b8402a' : C.spore;
    for (const q of this.spores) {
      const x = ((((q.x - camX * RES * q.s + Math.sin(time * 0.6 + q.ph) * 6) % COLS) + COLS) % COLS) | 0;
      const y = ((((q.y - camY * RES * q.s - time * q.s * 8) % ROWS) + ROWS) % ROWS) | 0;
      if (ART) { if (Math.sin(time * 2 + q.ph) > 0.4) c.fillRect(x, y, 1, 1); }
      else if (Math.sin(time * 2 + q.ph) > -0.3) c.fillRect(x, y, q.s > 0.7 ? 2 : 1, q.s > 0.7 ? 2 : 1);
    }

    // benches and the dash shrine
    for (const t of s.things) {
      if (t.kind === 'bench') {
        const img = this.props.bench;
        c.drawImage(img, X(t.x) - (img.width >> 1), Y(t.y) - img.height + 1);
        lights.push([X(t.x), Y(t.y) - 8, 30 * K, 0.6, C.bulb]);
      } else if (t.kind === 'shrine') {
        // the CUR syllable: a block of lead type circled by loose letters
        const cx = X(t.x), cy = Y(t.y - 0.6) + Math.round(Math.sin(time * 2) * 2);
        for (let a = 0; a < 6.28; a += 0.2) {
          const r = 7 + Math.sin(time * 3 + a * 3) * 1.2;
          const x = Math.round(cx + Math.cos(a + time) * r), y = Math.round(cy + Math.sin(a + time) * r);
          c.fillStyle = '#9ff5c2'; c.fillRect(x, y, 1, 1); m.fillRect(x, y, 1, 1);
        }
        c.fillStyle = '#8a6038'; c.fillRect(cx - 4, cy - 3, 8, 6);
        c.fillStyle = '#c3cad6'; c.fillRect(cx - 3, cy - 2, 6, 4);
        c.fillStyle = '#ffffff'; c.fillRect(cx - 2, cy - 1, 1, 2); c.fillRect(cx, cy - 1, 1, 2); c.fillRect(cx + 2, cy - 1, 1, 2);
        lights.push([cx, cy, 55 * K, 0.9 + 0.2 * Math.sin(time * 3), '#9ff5c2']);
      } else if (t.kind === 'note') {
        // a margin note: a small torn page pinned to the ground
        const x = X(t.x), y = Y(t.y), bob = Math.round(Math.sin(time * 1.5 + t.x) * 0.6);
        c.fillStyle = '#e8dcb8'; c.fillRect(x - 3, y - 8 + bob, 6, 7);
        c.fillStyle = '#9b8a66'; for (let k = 0; k < 3; k++) c.fillRect(x - 2, y - 6 + k * 2 + bob, 4 - (k & 1), 1);
        c.fillStyle = '#b0362c'; c.fillRect(x + 2, y - 8 + bob, 1, 1);
        lights.push([x, y - 5, 16 * K, t.read ? 0.25 : 0.5 + 0.15 * Math.sin(time * 3 + t.x), '#f3e2b0']);
      } else if (t.kind === 'mural') {
        // the doctrine, painted in gold on lapis (Iluminasi); the words themselves go on the HUD
        const x0 = X(t.x - 5), y0 = Y(t.y - 8.2), w = 10 * RES, h = 3 * RES;
        c.fillStyle = '#a8843a'; c.fillRect(x0 - 2, y0 - 2, w + 4, h + 4);
        c.fillStyle = '#e2c46a'; c.fillRect(x0 - 1, y0 - 1, w + 2, 1); c.fillRect(x0 - 1, y0 + h, w + 2, 1);
        c.fillStyle = '#1d2a5c'; c.fillRect(x0, y0, w, h);
        for (let k = 0; k < w; k += 6) { c.fillStyle = (k / 6) & 1 ? '#b0362c' : '#e2c46a'; c.fillRect(x0 + k, y0 + 1, 2, 1); c.fillRect(x0 + k + 2, y0 + h - 2, 2, 1); }
        lights.push([x0 + w / 2, y0 + h / 2, 70 * K, 0.5, '#f3d98a']);
        if (t.melt != null && t.melt < 1) {
          // the melted letter crawls away as raw ink
          const mx = X(t.x + 2.6), my = y0 + h + Math.round(t.melt * 50);
          for (let k = 0; k < 6; k++) { const yy = my - k * 3; c.fillStyle = '#6fe0a0'; c.fillRect(mx + ((k * 5) % 3) - 1, yy, 2, 2); m.fillRect(mx + ((k * 5) % 3) - 1, yy, 2, 2); }
        }
      }
    }

    // gates (only while shut)
    if (this.level.locked) {
      const lv = this.level;
      c.fillStyle = '#b9c3d3';
      for (let ty = 0; ty < lv.h; ty++) for (let tx = 0; tx < lv.w; tx++) {
        if (lv.raw(tx, ty) !== GATE) continue;
        for (let k = 1; k < RES; k += 3) c.fillRect(X(tx) + k, Y(ty), 2, RES);
      }
    }

    // enemies
    for (const e of s.enemies) {
      if (e.dead) continue;
      const x = lerp(e.ox, e.x, alpha), y = lerp(e.oy, e.y, alpha), right = e.dir > 0;
      let img;
      if (e.type === 'crawler') { const f = sp.crawler[(e.anim / 8) & 1]; img = e.flash ? (right ? f.wr : f.w) : right ? f.r : f.l; }
      else if (e.type === 'flyer') { const f = this.props.moth[(e.anim / 5) & 1]; img = e.flash ? (right ? f.wr : f.wl) : right ? f.r : f.l; }
      else if (e.type === 'spitter') { const f = this.props.spit[e.wind > 0 && (e.wind >> 2) & 1 ? 1 : 0]; img = e.flash ? (right ? f.wr : f.wl) : right ? f.r : f.l; }
      else {
        const f = this.props.boss[e.state === 'charge' || e.state === 'leap' ? (e.anim / 4) & 1 : 0];
        const tele = e.state.startsWith('tele') && (e.anim >> 2) & 1;
        img = e.flash ? (right ? f.wr : f.wl) : tele ? (right ? f.tr : f.tl) : right ? f.r : f.l;
      }
      const ex = X(x + e.w / 2), ey = Y(y + e.h);
      const yOff = e.type === 'flyer' ? Math.round(Math.sin(e.anim / 6)) + 2 : 1;
      c.drawImage(img, ex - (img.width >> 1), ey - img.height + yOff);
      // the monster is a mutated word: its whole body is Naskah, and the page tears around it
      const white = e.type === 'crawler' ? (() => { const f = sp.crawler[(e.anim / 8) & 1]; return right ? f.wr : f.w; })()
        : e.type === 'flyer' ? this.props.moth[(e.anim / 5) & 1][right ? 'wr' : 'wl']
        : e.type === 'spitter' ? this.props.spit[e.wind > 0 && (e.wind >> 2) & 1 ? 1 : 0][right ? 'wr' : 'wl']
        : this.props.boss[e.state === 'charge' || e.state === 'leap' ? (e.anim / 4) & 1 : 0][right ? 'wr' : 'wl'];
      m.drawImage(white, ex - (img.width >> 1), ey - img.height + yOff);
      const rad = e.type === 'boss' ? 30 : 12;
      for (let k = 0; k < (e.type === 'boss' ? 40 : 14); k++) {
        const a = Math.random() * 6.28, r = Math.random() * rad;
        m.fillRect(ex + Math.round(Math.cos(a) * r), ey - (img.height >> 1) + Math.round(Math.sin(a) * r * 0.8), 1, 1);
      }
      const eye = { crawler: [7, -5, 12, C.crawlerEye], flyer: [0, -6, 14, '#ff7be0'], spitter: [0, -9, 18, '#c9f27a'], boss: [17, -13, 30, C.crawlerEye] }[e.type];
      lights.push([ex + (right ? eye[0] : -eye[0]), ey + eye[1], eye[2] * K, e.type === 'boss' ? 0.9 : 0.55, eye[3]]);
    }

    // projectiles
    for (const sh of s.shots) {
      const x = X(lerp(sh.ox, sh.x, alpha) + sh.w / 2), y = Y(lerp(sh.oy, sh.y, alpha) + sh.h / 2);
      const col = sh.friendly ? '#cfe9ff' : sh.kind === 'wave' ? '#ffb36b' : sh.kind === 'seed' ? '#ffd76b' : '#c9f27a';
      c.fillStyle = col;
      if (sh.kind === 'wave') { for (let k = -4; k <= 4; k++) c.fillRect(x + k, y + 3 - Math.round(Math.abs(Math.sin(time * 20 + k)) * (5 - Math.abs(k) / 2)), 1, 4); }
      else { c.fillRect(x - 2, y - 1, 4, 3); c.fillRect(x - 1, y - 2, 2, 5); c.fillStyle = '#fff'; c.fillRect(x - 1, y - 1, 2, 2); }
      m.fillRect(x - 5, y - 4, 10, 8);
      lights.push([x, y, 18 * K, 0.8, col]);
    }

    // player
    const p = s.player, px = lerp(p.ox, p.x, alpha), py = lerp(p.oy, p.y, alpha);
    const pose = this.pose(p), side = p.facing < 0 ? 'l' : 'r';
    for (const t of ART ? [] : p.trail || []) {
      if (t.life < 5) continue;
      const g = sp.ghost[t.pose || 'dash'][t.facing < 0 ? 'l' : 'r'];
      const w = g.width * SPR_P, h = g.height * SPR_P;
      c.globalAlpha = t.life / 14; c.drawImage(g, X(t.x + p.w / 2) - w / 2, Y(t.y + p.h) - h, w, h); c.globalAlpha = 1;
    }
    this.pdraw = { x: px + p.w / 2, y: py + p.h };
    if (!ART && !(p.inv > 0 && (p.inv >> 2) & 1)) {
      const img = (p.knockT ? sp.red : sp.player)[pose][side];
      const sq = p.squash || 0, w = Math.round(img.width * SPR_P * (1 + sq * 0.5)), h = Math.round(img.height * SPR_P * (1 - sq));
      c.drawImage(img, X(px + p.w / 2) - (w >> 1), Y(py + p.h) - h, w, h);
      this.rangka(c, X(px + p.w / 2) - p.facing * 6, Y(py + p.h) - h + 4, p.facing, syllables(s.save).length);
    }
    const pcx = X(px + p.w / 2), pcy = Y(py + p.h / 2);
    if (!p.knockT) lights.push([pcx + EYE.x * p.facing, Y(py + p.h) + EYE.y, 9, 0.9, p.riposte > 0 ? '#ffb36b' : C.eye]);
    if (p.parryT > 0) {
      // a bright crescent in front while the parry window is open
      c.fillStyle = (p.parryT >> 1) & 1 ? '#ffffff' : '#cfe9ff';
      for (let a = -1.1; a <= (ART ? -9 : 1.1); a += 0.06) { // the codex build draws a ward at the hand instead
        const r = 11 * K;
        c.fillRect(Math.round(pcx + p.facing * Math.cos(a) * r * 0.6), Math.round(pcy + Math.sin(a) * r), 2, 1);
      }
      lights.push([pcx + p.facing * 6 * K, pcy, 30 * K, 0.9, '#cfe9ff']);
    }
    if (p.riposte > 0 && (p.anim >> 2) & 1) { c.fillStyle = '#ffb36b'; c.fillRect(pcx + p.facing * 6, pcy - 4 + ((p.anim >> 1) % 6), 1, 1); }
    if (p.plunge === 2) {
      c.fillStyle = '#cfe9ff';
      for (let k = 0; k < 10; k++) c.fillRect(pcx - 4 + ((k * 7) % 9), Y(py) - 4 - ((k * 13 + p.anim * 5) % 26), 1, 3);
      lights.push([pcx, Y(py + p.h), 30 * K, 0.8, '#cfe9ff']);
    }
    lights.unshift([pcx, pcy - 3, 95 * K, 0.95, C.lantern]);

    // sword arc
    if (p.atkT) {
      const t = P.attackTicks - p.atkT;
      if (t <= P.attackTo + 3) {
        const base = p.atkDir === 'up' ? -Math.PI / 2 : p.atkDir === 'down' ? Math.PI / 2 : p.facing > 0 ? 0 : Math.PI;
        const sweep = Math.min(1, (t + 1) / (P.attackTo - P.attackFrom + 1));
        c.fillStyle = t <= P.attackTo ? C.slash : C.slashGlow;
        for (let a = -1.25; !ART && a <= -1.25 + 2.5 * sweep; a += 0.03) { // the codex sprite has its own arc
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
      const qx = X(lerp(q.ox, q.x, alpha)), qy = Y(lerp(q.oy, q.y, alpha));
      c.fillRect(qx, qy, q.naskah ? 3 : 2, q.naskah ? 3 : 2);
      if (q.naskah) m.fillRect(qx, qy, 3, 3);
    }
    c.globalAlpha = 1;
    if (fx.flash) { c.globalAlpha = fx.flash / 14; c.fillStyle = fx.flashColor; c.fillRect(0, 0, COLS, ROWS); c.globalAlpha = 1; }

    // glow bulbs in view
    const ox = Math.round(camX * RES), oy = Math.round(camY * RES);
    for (const [bx, by] of this.bulbs) {
      const x = bx - ox, y = by - oy;
      if (x > -50 && x < COLS + 50 && y > -50 && y < ROWS + 50) lights.push([x, y, 30 * K, 0.6 + 0.1 * Math.sin(time * 2 + bx), C.bulb]);
    }
    this.flush(lights, time);
    this.hud(s);
  }

  // Edwan's Ink-Wraith, drawn crisp on the HUD layer at screen resolution (too detailed for the
  // 240 x 135 pixel scene). The sheet has idle and slash frames only, so the rest of the motion is
  // procedural and eased every rendered frame: a turn dissolves the body into ink and re-forms it
  // facing the other way (a cross-fade under a spray of glyphs, so the mirror is never seen), the
  // body leans into a run and bobs with each stride, stretches on a jump, squashes on landing,
  // breathes when still, and lunges with a slash. Parry: the slash wind-up pose (free hand out),
  // thrust forward, with a ward of glyphs at the open hand.
  drawWraith(s, c) {
    const p = s.player, A = this.art, F = A.meta.frames;
    if (!A.wraith.complete || !this.pdraw) return;
    const idle = F.filter((f) => f.name === 'idle'), slash = F.filter((f) => f.name === 'attack');
    const k = (2.6 * this.cell) / A.meta.bodyH;
    const now = performance.now() / 1000;
    const w = (this.wa ||= { face: p.facing, lean: 0, phase: 0, bob: 0, sx: 1, sy: 1, push: 0, last: now, turn: 0, from: p.facing, inks: [] });
    const dt = Math.min(0.05, now - w.last); w.last = now;
    const ease = (cur, target, rate) => cur + (target - cur) * Math.min(1, dt * rate);

    const running = p.grounded && Math.abs(p.vx) > 0.5;
    const parrying = p.parryT > 0 || p.parryLag > 0;
    // facing: dissolve and re-form through the turn
    const TURN = 0.16;
    if (p.facing !== w.face) {
      w.from = w.face; w.face = p.facing; w.turn = TURN;
      const cx = this.pdraw.x, cy = this.pdraw.y - 1.1;
      for (let i = 0; i < 26; i++) {
        const a = Math.random() * 6.28, sp = 1.5 + Math.random() * 3.5;
        w.inks.push({ x: cx + (Math.random() - 0.5) * 0.8, y: cy + (Math.random() - 0.5) * 2.0, vx: Math.cos(a) * sp - w.from * 2, vy: Math.sin(a) * sp - 1,
          life: 0.35 + Math.random() * 0.3, ch: '#%@&{}[]?;:'[(Math.random() * 11) | 0], col: Math.random() < 0.7 ? '#e0403a' : '#6fe0a0' });
      }
    }
    w.turn = Math.max(0, w.turn - dt);
    // lean: into the run, with the air drift, back when hit
    let lean = running ? (p.vx / P.runSpeed) * 0.11 : p.grounded ? 0 : (p.vx / P.runSpeed) * 0.06 + Math.max(-0.05, Math.min(0.08, p.vy * 0.004)) * p.facing;
    if (p.knockT) lean = -p.facing * 0.22;
    if (parrying) lean = -p.facing * 0.06;
    w.lean = ease(w.lean, lean, 12);
    // stride bob and breathing
    if (running) w.phase += Math.abs(p.vx) * dt * 0.95;
    const bob = running ? Math.abs(Math.sin(w.phase * Math.PI)) : 0;
    w.bob = ease(w.bob, bob, 20);
    let sx = 1, sy = 1;
    if (!p.grounded) { sy = p.vy < 0 ? 1.05 : 1.0; sx = p.vy < 0 ? 0.96 : 1.0; }
    else if (running) { sy = 1 + 0.025 * Math.cos(w.phase * Math.PI * 2); sx = 2 - sy; }
    else sy = 1 + 0.012 * Math.sin(now * 2.3);
    const sq = p.squash || 0; // set on jump (negative) and landing (positive) by the game
    w.sx = ease(w.sx, sx, 16); w.sy = ease(w.sy, sy, 16);
    // parry thrust and slash lunge
    let push = 0;
    if (parrying) {
      const t = P.parryTicks - p.parryT; // 0..parryTicks while the window is open
      push = p.parryT > 0 ? 1 - Math.pow(1 - Math.min(1, t / 4), 3) : p.parryLag / P.parryRecover;
    } else if (p.atkT > 0) push = 0.5 * Math.sin(Math.PI * (1 - p.atkT / P.attackTicks));
    w.push = ease(w.push, push, 30);

    const pingpong = [1, 2, 3, 2];
    let f;
    if (parrying) f = slash[0];
    else if (p.atkT > 0) f = slash[Math.min(3, Math.floor(((P.attackTicks - p.atkT) / P.attackTicks) * 4))];
    else if (p.plunge) f = slash[2];
    else f = idle[pingpong[Math.floor(now * (running ? 8 : 5)) % 4]];

    const put = (fr, x, y, opt) => {
      const hx = (x - this.camX) * this.cell, hy = (y - this.camY) * this.cell;
      const fx = opt.face;
      c.save();
      c.globalAlpha = opt.alpha;
      c.translate(hx, hy);
      c.rotate(opt.lean || 0);
      c.scale(fx * (opt.sx || 1), opt.sy || 1);
      c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
      c.drawImage(A.wraith, fr.x, fr.y, fr.w, fr.h, -fr.ax * k, -fr.ay * k, fr.w * k, fr.h * k);
      c.restore();
    };
    for (const t of p.trail || []) if (t.life >= 5) put(idle[1], t.x + p.w / 2, t.y + p.h, { face: t.facing, alpha: (t.life / 14) * 0.35, lean: t.facing * 0.12 });
    if (p.inv > 0 && (p.inv >> 2) & 1 && !p.riposte) return;
    const x = this.pdraw.x + w.push * 0.28 * p.facing, y = this.pdraw.y - w.bob * 0.07;
    c.save();
    if (p.knockT) c.filter = 'sepia(1) saturate(4) hue-rotate(-40deg)';
    const body = { lean: w.lean, sx: w.sx * (1 + sq * 0.5), sy: w.sy * (1 - sq) };
    if (w.turn > 0) {
      // cross-fade the two facings while both thin a little into ink
      const u = 1 - w.turn / TURN, thin = 1 - 0.12 * Math.sin(u * Math.PI);
      c.filter = 'brightness(0.55) saturate(1.4)';
      put(f, x, y, { ...body, face: w.from, alpha: (1 - u) * 0.9, sx: body.sx * thin });
      c.filter = 'none';
      put(f, x, y, { ...body, face: w.face, alpha: Math.min(1, u * 1.4), sx: body.sx * thin });
    } else put(f, x, y, { ...body, face: w.face, alpha: 1 });
    c.restore();
    this.drawInks(c, w, dt);
    if (parrying) this.drawWard(c, p, x, y, k, w, now);
  }

  // glyphs shed by the body when it turns
  drawInks(c, w, dt) {
    if (!w.inks.length) return;
    c.save();
    c.font = `bold ${Math.round(this.cell * 0.24)}px ${FONT}`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const q of w.inks) {
      q.life -= dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.9; q.vy = q.vy * 0.9 + 4 * dt;
      if (q.life <= 0) continue;
      c.globalAlpha = Math.min(1, q.life * 3);
      c.fillStyle = q.col;
      c.fillText(q.ch, (q.x - this.camX) * this.cell, (q.y - this.camY) * this.cell);
    }
    c.restore();
    w.inks = w.inks.filter((q) => q.life > 0);
  }

  // the ward at the open hand while parrying: a half ring of glyphs and a red palm glow
  drawWard(c, p, x, y, k, w, now) {
    const open = p.parryT > 0 ? 1 : p.parryLag / P.parryRecover;
    const hx = (x - this.camX) * this.cell + p.facing * (39 + 10) * k, hy = (y - this.camY) * this.cell - 102 * k;
    const r = (0.35 + 0.25 * w.push) * this.cell;
    c.save();
    const g = c.createRadialGradient(hx, hy, 0, hx, hy, r * 1.4);
    g.addColorStop(0, `rgba(255,90,70,${0.55 * open})`); g.addColorStop(1, 'rgba(255,40,30,0)');
    c.fillStyle = g; c.fillRect(hx - r * 1.5, hy - r * 1.5, r * 3, r * 3);
    c.font = `bold ${Math.round(this.cell * 0.3)}px ${FONT}`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const glyphs = '{[@#%&}]';
    for (let i = 0; i < 9; i++) {
      const a = -1.2 + (i / 8) * 2.4 + Math.sin(now * 6 + i) * 0.04;
      c.globalAlpha = open * (0.6 + 0.4 * Math.sin(now * 12 + i * 1.7));
      c.fillStyle = i % 3 ? '#ff5a48' : '#6fe0a0';
      c.fillText(glyphs[(i + Math.floor(now * 10)) % glyphs.length], hx + p.facing * Math.cos(a) * r, hy + Math.sin(a) * r);
    }
    c.restore();
  }

  // the title screen (codex build): Edwan's painting, with PRESS ANY KEY breathing
  drawTitle(time) {
    this.sc.clearRect(0, 0, COLS, ROWS);
    this.mk.fillStyle = '#000'; this.mk.fillRect(0, 0, COLS, ROWS);
    this.flush([], time);
    const c = this.ctx, W = this.hudCv.width, H = this.hudCv.height;
    c.clearRect(0, 0, W, H);
    c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
    if (this.art.title.complete) c.drawImage(this.art.title, 0, 0, W, H);
    c.globalAlpha = 0.35 + 0.35 * Math.sin(time * 3);
    c.fillStyle = '#000'; c.fillRect(W * 0.44, H * 0.965, W * 0.12, H * 0.03);
    c.globalAlpha = 1;
  }

  // the lead type frame on the inquisitor's back: a wooden rack with one block per syllable
  rangka(c, x, top, facing, n) {
    const x0 = x - 2;
    c.fillStyle = '#6b4526'; c.fillRect(x0, top, 5, 11);
    c.fillStyle = '#2a1d14'; c.fillRect(x0 + 1, top + 1, 3, 9);
    for (let i = 0; i < 4; i++) {
      if (i >= n) continue;
      c.fillStyle = '#c3cad6'; c.fillRect(x0 + 1, top + 8 - i * 2.5 | 0, 3, 2);
      c.fillStyle = '#7d8596'; c.fillRect(x0 + 1, (top + 9 - i * 2.5) | 0, 3, 1);
    }
    c.fillStyle = '#8a6038'; c.fillRect(x0 - 1, top - 1, 7, 1); c.fillRect(x0 + 2 + facing, top + 11, 1, 2);
  }

  // the prologue has no world: black page, everything on the HUD
  drawPrologue(pro) {
    this.sc.fillStyle = '#000'; this.sc.fillRect(0, 0, COLS, ROWS);
    this.mk.fillStyle = '#000'; this.mk.fillRect(0, 0, COLS, ROWS);
    this.flush([], pro.time);
    const c = this.ctx;
    c.clearRect(0, 0, this.hudCv.width, this.hudCv.height);
    drawPrologue(pro, c, this.hudCv.width, this.hudCv.height, this.cell * 0.6, FONT);
  }

  flush(lights, time = 0) {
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
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, this.maskTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.mask);
    gl.uniform1f(this.u.uTime, time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  pose(p) {
    if (p.knockT) return 'hurt';
    if (p.plunge) return 'plunge';
    if (p.parryT || p.parryLag > 8) return 'parry';
    if (p.landLag) return 'down';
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
    if (this.art) this.drawWraith(s, c);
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
    // the frame on your back: one lead block per syllable
    const syl = syllables(s.save);
    this.font(c, n * 0.36);
    KITAB.forEach((k, i) => {
      const x = (1.0 + i * 1.25) * n, y = 2.35 * n, has = syl.includes(k.syl);
      c.fillStyle = has ? '#6b4526' : 'rgba(60,45,30,0.5)'; c.fillRect(x - 0.55 * n, y - 0.3 * n, 1.1 * n, 0.6 * n);
      c.fillStyle = has ? '#c3cad6' : 'rgba(30,24,20,0.6)'; c.fillRect(x - 0.48 * n, y - 0.24 * n, 0.96 * n, 0.48 * n);
      if (has) { c.fillStyle = '#1a1d24'; c.fillText(k.syl, x, y + 0.02 * n); }
    });
    this.worldText(s, c, n);
    // a margin note: a whisper in a small hand at the bottom of the page
    if (s.whisper && s.whisper.t > 0) {
      c.globalAlpha = Math.min(1, s.whisper.t / 40);
      c.font = `italic ${Math.round(n * 0.55)}px Georgia, "Times New Roman", serif`;
      const lines = wrap(c, s.whisper.text, W * 0.62);
      const y0 = H - (s.hintT > 0 ? 2.4 : 1.2) * n - (lines.length - 1) * 0.7 * n;
      c.fillStyle = 'rgba(8,8,12,0.55)'; c.fillRect(W * 0.17, y0 - 0.6 * n, W * 0.66, lines.length * 0.7 * n + 0.5 * n);
      c.fillStyle = '#b0362c'; c.fillRect(W * 0.17, y0 - 0.6 * n, 2, lines.length * 0.7 * n + 0.5 * n);
      c.fillStyle = '#e6dab8';
      lines.forEach((l, i) => c.fillText(l, W / 2, y0 + i * 0.7 * n - 0.1 * n));
      c.globalAlpha = 1;
    }
    // room name (bigger and red for the boss)
    if (s.title && s.title.t > 0) {
      const T = s.title, total = T.boss ? 200 : T.t0 || (T.t0 = T.t);
      c.globalAlpha = Math.max(0, Math.min(1, T.t / 50, (total - T.t) / 30));
      this.font(c, n * (T.boss ? 1.3 : 0.9)); c.fillStyle = T.boss ? '#ffb36b' : C.hud;
      c.shadowColor = T.boss ? '#ff6a3d' : C.hudGlow; c.shadowBlur = n * 0.7;
      c.fillText(T.text.toUpperCase().split('').join(' '), W / 2, H * 0.22);
      c.shadowBlur = 0;
      this.font(c, n * 0.5); c.fillStyle = C.hudSub;
      c.fillText(T.boss ? TEXT.bossSub : '~ ~ ~', W / 2, H * 0.22 + 1 * n);
      c.globalAlpha = 1;
    }
    // boss health
    const boss = s.boss;
    if (boss && boss.state !== 'sleep' && !boss.dead) {
      const bw = W * 0.5, bx = (W - bw) / 2, by = H - 1.6 * n, k = boss.hp / 24;
      c.fillStyle = 'rgba(8,10,16,0.8)'; c.fillRect(bx - 4, by - 4, bw + 8, n * 0.42 + 8);
      c.fillStyle = '#5e2c16'; c.fillRect(bx, by, bw, n * 0.42);
      c.fillStyle = '#ff8a4b'; c.fillRect(bx, by, bw * k, n * 0.42);
      this.font(c, n * 0.4); c.fillStyle = C.hud; c.fillText(TEXT.boss.toUpperCase(), W / 2, by - 0.4 * n);
    }
    // bench prompt
    if (s.prompt) {
      this.font(c, n * 0.45); c.fillStyle = C.hud;
      c.fillText(s.prompt.text, (s.prompt.x - this.camX) * this.cell, (s.prompt.y - this.camY) * this.cell);
    }
    if (s.ending > 0 && s.ending < 300) {
      c.globalAlpha = Math.min(1, (300 - s.ending) / 60, s.ending / 40);
      this.font(c, n * 0.7); c.fillStyle = C.hud;
      c.fillText(TEXT.ending[0], W / 2, H * 0.4);
      this.font(c, n * 0.45); c.fillStyle = C.hudSub;
      c.fillText(TEXT.ending[1], W / 2, H * 0.4 + n);
      c.globalAlpha = 1;
    }
    if (s.msg && s.msg.t > 0) {
      c.globalAlpha = Math.min(1, s.msg.t / 30);
      this.font(c, n * 0.8); c.fillStyle = C.hud;
      c.fillText(s.msg.text, W / 2, H * 0.36);
      c.globalAlpha = 1;
    }
    if (s.hintT > 0) {
      const a = Math.min(1, s.hintT / 60);
      const text = s.touch ? UI.hintTouch : UI.hintKeys;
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
        `ground ${p.grounded ? 1 : 0}  air ${Math.min(p.airT, 99)}t  buffer ${p.buffer}  dashCd ${p.dashCd}  parry ${p.parryT}/${p.parryCd}  riposte ${p.riposte}  plunge ${p.plunge}`,
        `${UI.debugLast}: ${j.height.toFixed(2)} tile, ${j.apexTime.toFixed(2)} s`,
        UI.debugReset,
      ].forEach((t, i) => c.fillText(t, 0.7 * n, (2.7 + i * 0.58) * n));
    }
    if (s.map) this.drawMap(s, W, H, n);
  }

  // words that belong to the world: the doctrine on the mural, half-read words on monsters
  worldText(s, c, n) {
    const cell = this.cell, WX = (x) => (x - this.camX) * cell, WY = (y) => (y - this.camY) * cell;
    for (const t of s.things) {
      if (t.kind === 'mural') {
        const cx = WX(t.x), y1 = WY(t.y - 7.35), y2 = WY(t.y - 6.15);
        c.font = `bold ${Math.round(n * 0.7)}px Georgia, "Times New Roman", serif`;
        c.fillStyle = '#f0d27a'; c.shadowColor = '#a8843a'; c.shadowBlur = n * 0.25;
        c.fillText(DOCTRINE[0], cx, y1);
        // second line letter by letter, so the H of DIHAPUS can melt away
        const line = DOCTRINE[1], w = c.measureText(line).width;
        let x = cx - w / 2;
        const hi = line.indexOf(MELT_LETTER);
        for (let i = 0; i < line.length; i++) {
          const cw = c.measureText(line[i]).width;
          if (i === hi && t.melt != null) {
            if (t.melt < 0.35) { c.globalAlpha = 1 - t.melt / 0.35; c.fillStyle = '#6fe0a0'; c.fillText(line[i], x + cw / 2, y2 + t.melt * n * 2); c.globalAlpha = 1; c.fillStyle = '#f0d27a'; }
          } else c.fillText(line[i], x + cw / 2, y2);
          x += cw;
        }
        c.shadowBlur = 0;
      }
    }
    c.font = `italic bold ${Math.round(n * 0.34)}px Georgia, "Times New Roman", serif`;
    for (const e of s.enemies) {
      if (e.dead || !e.frag || e.type === 'boss') continue;
      c.globalAlpha = 0.75; c.fillStyle = '#ff8f7a';
      c.fillText(e.frag, WX(e.x + e.w / 2), WY(e.y) - 0.25 * n);
    }
    c.globalAlpha = 1;
  }

  // the world map: every room you have visited, the benches, and where you are
  drawMap(s, W, H, n) {
    const c = this.ctx, rooms = s.rooms.filter((r) => s.save.visited[r.id]);
    c.fillStyle = 'rgba(6,8,14,0.88)'; c.fillRect(0, 0, W, H);
    const all = s.rooms.map((r) => { const l = mapSize(r); return [r.x, r.y, r.x + l[0], r.y + l[1]]; });
    const minX = Math.min(...all.map((a) => a[0])), minY = Math.min(...all.map((a) => a[1]));
    const maxX = Math.max(...all.map((a) => a[2])), maxY = Math.max(...all.map((a) => a[3]));
    const k = Math.min((W * 0.8) / (maxX - minX), (H * 0.7) / (maxY - minY));
    const ox = (W - (maxX - minX) * k) / 2 - minX * k, oy = (H - (maxY - minY) * k) / 2 - minY * k;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const r of rooms) {
      const [w, h] = mapSize(r), here = r === s.room;
      c.fillStyle = here ? 'rgba(127,232,214,0.18)' : 'rgba(154,164,184,0.1)';
      c.fillRect(ox + r.x * k, oy + r.y * k, w * k, h * k);
      c.strokeStyle = here ? '#7fe8d6' : '#6d7688'; c.lineWidth = 2;
      c.strokeRect(ox + r.x * k, oy + r.y * k, w * k, h * k);
      this.font(c, n * 0.36); c.fillStyle = C.hudSub;
      c.fillText(r.name, ox + (r.x + w / 2) * k, oy + (r.y + h / 2) * k);
      r.map.replace(/^\n+|\s+$/g, '').split('\n').forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          if (row[x] === 'S') { this.font(c, n * 0.5); c.fillStyle = '#9ff5e2'; c.fillText('S', ox + (r.x + x + 0.5) * k, oy + (r.y + y - 1) * k); }
          if (row[x] === 'B' && !s.save.bossDead) { this.font(c, n * 0.5); c.fillStyle = '#ff8a4b'; c.fillText('!', ox + (r.x + x + 0.5) * k, oy + (r.y + y - 1) * k); }
        }
      });
    }
    const p = s.player;
    c.fillStyle = '#ffb877';
    c.beginPath(); c.arc(ox + (s.room.x + p.x + p.w / 2) * k, oy + (s.room.y + p.y + p.h / 2) * k, n * 0.18, 0, 7); c.fill();
    this.font(c, n * 0.7); c.fillStyle = C.hud; c.fillText(UI.map, W / 2, n * 1.2);
    this.font(c, n * 0.4); c.fillStyle = C.hudSub;
    c.fillText(UI.mapFoot(s.touch), W / 2, H - n);
    // the Book: each syllable you carry has crossed out one of its lines
    const syl = syllables(s.save);
    c.textAlign = 'left';
    const bx = W * 0.04, by = H * 0.62;
    c.font = `${Math.round(n * 0.36)}px ${FONT}`; c.fillStyle = '#a8843a';
    c.fillText(UI.book + (s.save.name ? '  ·  ' + UI.copyOf + ' ' + s.save.name : ''), bx, by);
    c.font = `italic ${Math.round(n * 0.42)}px Georgia, "Times New Roman", serif`;
    KITAB.forEach((k, i) => {
      const y = by + (0.75 + i * 0.6) * n, gone = syl.includes(k.syl);
      c.fillStyle = gone ? '#6d6656' : '#e6dab8';
      c.fillText(k.line, bx, y);
      if (gone) { const w = c.measureText(k.line).width; c.fillStyle = '#b0362c'; c.fillRect(bx - 2, y, w + 4, 2); c.fillStyle = '#6fe0a0'; c.fillText(k.syl, bx + w + 0.3 * n, y); }
    });
    c.textAlign = 'center';
  }
}

function wrap(c, text, max) {
  const out = [];
  let line = '';
  for (const w of text.split(' ')) {
    const t = line ? line + ' ' + w : w;
    if (c.measureText(t).width > max && line) { out.push(line); line = w; } else line = t;
  }
  if (line) out.push(line);
  return out;
}

const sizes = new Map();
function mapSize(r) {
  if (!sizes.has(r.id)) { const rows = r.map.replace(/^\n+|\s+$/g, '').split('\n'); sizes.set(r.id, [Math.max(...rows.map((l) => l.length)), rows.length]); }
  return sizes.get(r.id);
}

function tileDepth(lv, x, y) {
  for (let d = 1; d <= 4; d++)
    for (let dy = -d; dy <= d; dy++)
      for (let dx = -d; dx <= d; dx++)
        if ((Math.abs(dx) === d || Math.abs(dy) === d) && !lv.solid(x + dx, y + dy)) return d;
  return 5;
}
