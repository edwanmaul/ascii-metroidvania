import { drawWraith } from './wraith.js';
import { drawDoctrine } from './cathedral.js';
import { drawMural } from './opening.js';
import { wall } from './prologue.js';
import { drawInk } from './ink.js';
import { atlas, status } from './hud.js';
import { illuminate, palettes } from './illumination.js';
import { drawMonsters } from './monsters.js';
// Dense coloured ASCII renderer.
//  1. The world is painted as small coloured pixels into a scene canvas (RES pixels per tile,
//     one pixel per character cell): baked rock, moss, roots and parallax layers, pixel-art sprites.
//  2. A WebGL2 shader lights every cell (warm lantern on the player, teal glow bulbs, sword flashes),
//     picks a glyph by brightness from a glyph atlas and tints it with the cell's colour, so every
//     cell on screen is a character (the image-to-ASCII "look" idea from ascii-magic-art).
//  3. The HUD is drawn crisp on a 2D overlay canvas.
import { VIEW_W, VIEW_H, RES, COLORS as C, P } from './config.js';
import { SOLID, ONEWAY, SPIKE, GATE } from './level.js';
import { fx } from './fx.js';
import { drawPlayer } from './inquisitor.js';
import { buildProps, EYE } from './sprites.js';

export const FONT = 'Menlo, Consolas, "DejaVu Sans Mono", "Liberation Mono", monospace';
const RAMP = " .'`:-~=+*ixoO#%@";
const COLS = VIEW_W * RES, ROWS = Math.round(VIEW_H * RES);
const MAX_LIGHTS = 24;
const K = RES / 6; // sizes below were tuned at 6 cells per tile
const lerp = (a, b, t) => a + (b - a) * t;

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
  o = vec4(tc * (0.46 + 0.72 * m), 1.0);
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
    this.hudCv.style.cssText = 'pointer-events:none';
    canvas.after(this.hudCv);
    this.ctx = this.hudCv.getContext('2d');
    this.props = buildProps();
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
    // phones get a lower pixel ratio to keep the frame rate up
    const coarse = matchMedia('(pointer: coarse)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
    const { clientWidth: width, clientHeight: height } = this.cv.parentElement;
    const px = Math.max(3, Math.floor(Math.min((width * dpr) / COLS, (height * dpr) / ROWS)));
    this.px = px; this.cell = px * RES; // HUD works in tile-sized units
    // fill the window (keeping 16:9) even when the whole-pixel size leaves a gap
    const cssW = Math.min(width, (height * COLS) / ROWS), cssH = (cssW * ROWS) / COLS;
    for (const cv of [this.cv, this.hudCv]) {
      cv.width = COLS * px; cv.height = ROWS * px;
      cv.style.width = cssW + 'px'; cv.style.height = cssH + 'px';
    }
    this.gl.viewport(0, 0, this.cv.width, this.cv.height);
    this.gl.uniform2f(this.u.uRes, this.cv.width, this.cv.height);
    this.bakeGlyphs(px);
    if (this.level !== level) this.setLevel(level);
  }

  setLevel(level) { this.level = level; this.bakeWorld(level); }

  bakeWorld(lv) {
    this.bulbs = [];
    this.palette = palettes[lv.room.id];
    this.terrain = this.bakeTerrain(lv);
    this.far = illuminate(lv, 0.25, false);
    this.mid = illuminate(lv, 0.62, true);
  }

  bakeTerrain(lv) {
    const W = lv.w * RES, H = lv.h * RES;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d'), img = c.createImageData(W, H), d = img.data;
    const set = (x, y, col, a = 255) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 4; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = a; };
    const depth = new Uint8Array(lv.w * lv.h);
    for (let y = 0; y < lv.h; y++) for (let x = 0; x < lv.w; x++) depth[y * lv.w + x] = lv.solid(x, y) ? tileDepth(lv, x, y) : 0;
    const [ink, shadow, stone, glow, gold, edge] = this.palette.map(rgb);
    const paper = rgb('#ffeac2'), spike = rgb('#ff435c'), root = stone, bulb = edge;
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
          if (airAbove) {
            if (ly === 0) col = edge;
            else if (ly === 1) col = gold;
            else if (ly === 2) col = shadow;
            else if (ly < 6) col = lx === 0 || lx === 9 ? shadow : mul(glow, ly === 3 ? 0.78 : 0.5);
            if (lx === 4 && ly === 4) col = gold;
          }
          if (airBelow && ly === RES - 1) col = ink;
          if ((lx === 0 && !lv.solid(tx-1,ty)) || (lx === RES-1 && !lv.solid(tx+1,ty))) col = ly ? glow : edge;
          set(px, py, col);
        } else if (t === ONEWAY) {
          if (ly < 3) set(px, py, [paper, gold, shadow][ly]);
          else if (ly < 6 && (lx === 1 || lx === 8)) set(px, py, gold);
        } else if (t === SPIKE) {
          const u = (lx % (RES / 2)) / (RES / 2) + 0.1;
          if (Math.abs(u - 0.5) * 2 < (ly + 1) / RES || ly === RES - 1) set(px, py, ly < 3 ? [255, 219, 206] : mul(spike, lx % 5 < 3 ? 1 : .58));
        }
      }
    }
    // grass blades above floors, roots and bulbs under ceilings
    for (let tx = 0; tx < lv.w; tx++) {
      for (let ty = 0; ty < lv.h; ty++) {
        if (lv.get(tx, ty) !== 0) continue;
        if (lv.solid(tx, ty + 1) && lv.room.id === 'lumut') {
          for (let lx = 0; lx < RES; lx++) {
            const px = tx * RES + lx, h = (hash(px, ty) * 7) | 0;
            for (let i = 0; i < h; i++) set(px, ty * RES + RES - 1 - i, mul(i ? glow : edge, 0.6 + i * 0.08));
          }
        }
        if (lv.solid(tx, ty - 1)) {
          for (let lx = 0; lx < RES; lx += 3) {
            const px = tx * RES + lx;
            if (hash(px, ty + 5) > 0.09) continue;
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

  draw(s, alpha) {
    const c = this.sc;
    const sh = fx.shake;
    const camX = lerp(s.cam.ox, s.cam.x, alpha) + (sh ? (Math.random() - 0.5) * sh : 0);
    const camY = lerp(s.cam.oy, s.cam.y, alpha) + (sh ? (Math.random() - 0.5) * sh : 0);
    const X = (x) => Math.round((x - camX) * RES), Y = (y) => Math.round((y - camY) * RES);
    this.camX = camX; this.camY = camY;
    const time = s.time || 0;
    const lights = [];

    // background: a faint stone haze everywhere so every cell gets a character
    c.fillStyle = C.bg; c.fillRect(0, 0, COLS, ROWS);
    for (const L of [this.far, this.mid]) c.drawImage(L.cv, -Math.round(camX * L.par * RES), -Math.round(camY * L.par * RES));
    const offsetX = Math.round(camX * this.mid.par * RES);
    const offsetY = Math.round(camY * this.mid.par * RES);
    for (const rune of this.mid.runes) {
      const pulse = Math.sin(time*2.2 - rune.y*.12 + rune.x*.2);
      c.fillStyle = pulse > .85 ? '#70f29b' : '#26745a';
      c.fillRect(rune.x-offsetX, rune.y-offsetY, 1, 1);
    }
    c.drawImage(this.terrain, -Math.round(camX * RES), -Math.round(camY * RES));

    // spores
    c.fillStyle = this.palette[5];
    for (const q of this.spores) {
      const x = ((((q.x - camX * RES * q.s + Math.sin(time * 0.6 + q.ph) * 6) % COLS) + COLS) % COLS) | 0;
      const y = ((((q.y - camY * RES * q.s - time * q.s * (s.room.id === 'jurang' ? -7 : 5)) % ROWS) + ROWS) % ROWS) | 0;
      if (Math.sin(time * 2 + q.ph) > -0.3) c.fillRect(x, y, 1, 1);
    }

    // benches and the dash shrine
    for (const t of s.things) {
      if (t.kind === 'bench') {
        const img = this.props.bench;
        c.drawImage(img, X(t.x) - (img.width >> 1), Y(t.y) - img.height + 1);
        lights.push([X(t.x), Y(t.y) - 8, 30 * K, 0.6, C.bulb]);
      } else if (t.kind === 'shrine') {
        const cx = X(t.x), cy = Y(t.y - 0.6) + Math.round(Math.sin(time * 2) * 2);
        for (let a = 0; a < 6.28; a += 0.2) {
          const r = 5 + Math.sin(time * 3 + a * 3) * 0.8;
          c.fillStyle = '#9ff5e2'; c.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1);
        }
        c.fillStyle = '#ffffff'; c.fillRect(cx - 2, cy - 2, 4, 4);
        lights.push([cx, cy, 55 * K, 0.9 + 0.2 * Math.sin(time * 3), C.bulb]);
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
      const ex = X(x + e.w / 2), ey = Y(y + e.h);
      const eye = { crawler: [7, -5, 12, C.crawlerEye], flyer: [0, -6, 14, '#ff7be0'], spitter: [0, -9, 18, '#c9f27a'], boss: [11, -13, 30, C.crawlerEye] }[e.type];
      lights.push([ex + (right ? eye[0] : -eye[0]), ey + eye[1], eye[2] * K, e.type === 'boss' ? 0.9 : 0.55, eye[3]]);
    }

    // projectiles
    for (const sh of s.shots) {
      const x = X(lerp(sh.ox, sh.x, alpha) + sh.w / 2), y = Y(lerp(sh.oy, sh.y, alpha) + sh.h / 2);
      const col = sh.friendly ? '#cfe9ff' : sh.kind === 'wave' ? '#ffb36b' : sh.kind === 'seed' ? '#ffd76b' : '#c9f27a';
      c.fillStyle = col;
      if (sh.kind === 'wave') { for (let k = -4; k <= 4; k++) c.fillRect(x + k, y + 3 - Math.round(Math.abs(Math.sin(time * 20 + k)) * (5 - Math.abs(k) / 2)), 1, 4); }
      else { c.fillRect(x - 2, y - 1, 4, 3); c.fillRect(x - 1, y - 2, 2, 5); c.fillStyle = '#fff'; c.fillRect(x - 1, y - 1, 2, 2); }
      lights.push([x, y, 18 * K, 0.8, col]);
    }

    // player
    const p = s.player, px = lerp(p.ox, p.x, alpha), py = lerp(p.oy, p.y, alpha);
    const pcx = X(px + p.w / 2), pcy = Y(py + p.h / 2);
    if (!p.knockT) lights.push([pcx + EYE.x * p.facing, Y(py + p.h) + EYE.y, 9, 0.9, p.riposte > 0 ? '#ffb36b' : C.eye]);
    if (p.parryT > 0) {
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
        const ax = pcx + Math.cos(base) * 10 * K, ay = pcy + Math.sin(base) * 9 * K;
        lights.push([ax, ay, 26 * K, 1.0, C.slashGlow]);
      }
    }

    // particles
    for (const q of fx.parts) {
      if (q.kind) continue;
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
    this.hud(s, alpha, (px + p.w / 2 - camX) * this.cell, (py + p.h - camY) * this.cell);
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
    gl.uniform1f(this.u.uAmbient, 0.72);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.scene);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }


  font(c, size) {
    const f = `bold ${Math.round(size)}px ${FONT}`;
    if (c.font !== f) c.font = f;
  }

  drawMap(s) { atlas(this.ctx, s); }

  hud(s, alpha, feetX, feetY) {
    const c = this.ctx, n = this.cell * 0.6, p = s.player, W = this.hudCv.width, H = this.hudCv.height;
    c.clearRect(0, 0, this.hudCv.width, this.hudCv.height);
    // Only expose the large glyphs through empty cells of the foreground.
    this.font(c, this.px*2);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#64df9c';
    const ox = Math.round(this.camX * this.mid.par * RES);
    const oy = Math.round(this.camY * this.mid.par * RES);
    for (const rune of this.mid.runes) {
      const x = rune.x-ox, y = rune.y-oy;
      if (x<0 || x>=COLS || y<0 || y>=ROWS) continue;
      if (this.level.get(Math.floor(this.camX+x/RES), Math.floor(this.camY+y/RES)) !== 0) continue;
      c.globalAlpha = .43 + .28*Math.sin(s.time*2.2-rune.y*.12+rune.x*.2);
      c.fillText(rune.ch, (x+.5)*this.px, (y+.5)*this.px);
    }
    c.globalAlpha = 1;
    if (s.room.id === 'masuk' && s.save.freed) drawMural(c, this.cell, this.camX, this.camY, s.muralAge);
    if (s.room.id==='kuil') drawDoctrine(c,s,this.cell,this.camX,this.camY);
    if (s.cellLocked) {
      const x = (wall.x + .5 - this.camX) * this.cell;
      const y = (wall.y + wall.h - this.camY) * this.cell;
      this.font(c, n * .57);
      for (let i = 1; i < wall.h * 3; i++) {
        c.fillStyle = Math.sin(i + s.time * 4) > 0 ? '#96ffba' : '#298f64';
        c.fillText('#%&@'[i % 4], x + Math.sin(i) * n * .4, y - i * this.cell / 3);
      }
      c.fillStyle = '#0e0b20';
      c.fillRect(x - n * 1.3, y - n * 3, n * 2.6, n);
      this.font(c, n * .85);
      c.fillStyle = '#98ffba';
      c.fillText('FRG', x, y - n * 2.5);
      this.font(c, n * .65);
      c.fillStyle = '#0e0b20';
      c.fillRect(x - n * 3.4, y - n * 5, n * 6.8, n);
      c.fillStyle = '#ffe5a9';
      c.fillText(s.touch ? 'Ketuk SERANG' : '[S] Tebas segel', x, y - n * 4.5);
    }
    for (const seal of s.seals) {
      const u = (seal.x-this.camX)*this.cell, v = (seal.y-this.camY)*this.cell;
      const size = this.cell;
      c.fillStyle = '#0b212bea';
      c.fillRect(u,v,seal.w*size,seal.h*size);
      this.font(c,size*.56);
      for(let i=0;i<seal.w*seal.h;i++){
        const x=u+(i%seal.w+.5)*size, y=v+(Math.floor(i/seal.w)+.5)*size;
        c.fillStyle = Math.sin(i+s.time*3)>.3 ? '#acffcc' : '#54b99b';
        c.fillText('FRG#'[i%4],x,y);
      }
      c.fillStyle='#a2ffcd';
      if(seal.direction==='down') c.fillRect(u,v,seal.w*size,size*.08);
      else c.fillRect(u+size*.92,v,size*.08,seal.h*size);
    }
    for (const note of s.margins) {
      const x=(note.x-this.camX)*this.cell,y=(note.y-this.camY-.85)*this.cell;
      c.fillStyle='#150d23';
      c.fillRect(x-n*.63,y-n*.75,n*1.26,n*1.5);
      this.font(c,n*1.2);
      c.fillStyle=s.save.notes[note.id]?'#ac8a97':'#ffd58b';
      c.fillText('§',x,y+Math.sin(s.time*3)*n*.09);
    }
    drawMonsters(c, s.enemies, this.cell, this.camX, this.camY, alpha);
    drawWraith(c,s,this.cell,this.camX,this.camY);
    drawPlayer(c, p, feetX, feetY, this.cell, s.save.dash);
    c.textAlign = 'center'; c.textBaseline = 'middle';
    drawInk(c, p, this.cell, this.camX, this.camY, alpha, feetX, feetY);
    status(c,s);
    // room name (bigger and red for the boss)
    if (s.title && s.title.t > 0 && !s.whisper && !s.prompt) {
      const T = s.title, total = T.boss ? 200 : T.t0 || (T.t0 = T.t);
      c.globalAlpha = Math.max(0, Math.min(1, T.t / 50, (total - T.t) / 30));
      this.font(c, n * (T.boss ? 1.3 : 0.9)); c.fillStyle = T.boss ? '#ffb36b' : C.hud;
      c.shadowColor = T.boss ? '#ff6a3d' : C.hudGlow; c.shadowBlur = n * 0.7;
      c.fillText(T.text.toUpperCase().split('').join(' '), W / 2, H * 0.22, W * .9);
      c.shadowBlur = 0;
      this.font(c, n * 0.5); c.fillStyle = C.hudSub;
      c.fillText(T.boss ? '~ penjaga kitab ~' : '~ ~ ~', W / 2, H * 0.22 + 1 * n);
      c.globalAlpha = 1;
    }
    // bench prompt
    if (s.prompt) {
      this.font(c, n * (s.prompt.mural ? .8 : .45)); c.fillStyle = C.hud;
      c.fillText(s.prompt.text, (s.prompt.x - this.camX) * this.cell, (s.prompt.y - this.camY) * this.cell);
    }
    if (s.ending > 0 && s.ending < 300) {
      c.globalAlpha = Math.min(1, (300 - s.ending) / 60, s.ending / 40);
      this.font(c, n * 0.7); c.fillStyle = C.hud;
      c.fillText('irisan selesai. terima kasih sudah bermain!', W / 2, H * 0.4);
      c.globalAlpha = 1;
    }
    if (s.msg && s.msg.t > 0) {
      c.globalAlpha = Math.min(1, s.msg.t / 30);
      this.font(c, n * 0.8); c.fillStyle = C.hud;
      c.fillText(s.msg.text, W / 2, H * 0.36, W * .94);
      c.globalAlpha = 1;
    }
    if (s.hintT > 0 && !s.boss && !s.touch) {
      const a = Math.min(1, s.hintT / 60);
      const text = 'A D  Gerak    W  Lompat    S  Serang    E  Tangkis    Shift  Dash    M  Peta    Esc  Jeda';
      this.font(c, n * 0.54);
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
        `lompatan terakhir: tinggi ${j.height.toFixed(2)} tile, ke puncak ${j.apexTime.toFixed(2)} s`,
        `saat debug: R = mulai baru (hapus progres)`,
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
