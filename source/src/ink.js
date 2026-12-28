// Combat ink lives in world coordinates and follows the same clock as hit-stop.
import { P } from './config.js';
import { fx } from './fx.js';

const black = '#100922', mint = '#6affb3', paper = '#ffffd8', gold = '#ffbc4d';
const accents = { erratum: '#ff435a', crawler: '#ff8054', flyer: '#ff8ccc', spitter: '#7bffcb', boss: gold };
const letters = 'FRG#%&@{}';

function mark(kind, x, y, life, color, size, vx = 0, vy = 0, grav = 0, ch = '') {
  fx.parts.push({ kind, x, y, ox: x, oy: y, vx, vy, grav, life, max: life, color, size, ch });
}

// Spread from the actual point of contact, including reflected shots and plunge kills.
export function fracture(e, dir, killed) {
  const x = e.x + e.w / 2, y = e.y + e.h / 2;
  const accent = accents[e.type], boss = killed && e.type === 'boss';
  const size = boss ? 1.8 : killed ? 1 : .45;
  const glyphs = killed && e.inscription || letters;
  const count = boss ? 48 : killed ? 25 : 7;
  mark('blot', x, y, killed ? 18 : 7, accent, size);
  if (killed) mark('ring', x, y, boss ? 30 : 17, accent, size);
  for (let i = 0; i < count; i++) {
    const angle = (i + Math.random() * .7) * Math.PI * 2 / count;
    const ux = Math.cos(angle), uy = Math.sin(angle);
    const speed = (3 + Math.random() * 6) * size;
    const glyph = i % 2 === 0;
    mark(glyph ? 'glyph' : 'drop', x + ux * .42 * size, y + uy * .34 * size,
      (killed ? 25 : 12) + Math.floor(Math.random() * 11), i % 3 ? accent : mint,
      glyph ? (boss ? .52 : .39) : .1 + Math.random() * .14,
      ux * speed + dir * 1.8, uy * speed - 3, glyph ? 14 : 27, glyphs[(i >> 1) % glyphs.length]);
  }
}

export function deflect(x, y, dir) {
  mark('seal', x, y, 18, gold, 1);
  for (let i = 0; i < 14; i++) {
    const a = i * Math.PI / 7;
    mark(i % 2 ? 'glyph' : 'drop', x + .35 * Math.cos(a), y + .35 * Math.sin(a),
      19, i % 3 ? gold : paper, i % 2 ? .38 : .12,
      dir * 2 + 7 * Math.cos(a), 7 * Math.sin(a), 6, '+*%#'[i % 4]);
  }
}

export function dashInk(p) {
  const x = p.x + p.w / 2 - p.facing * .4, y = p.y + p.h / 2;
  for (const side of [-1, 1]) {
    const v = side * (.15 + Math.random() * .6);
    mark('drop', x, y + v, 11, mint, .15, -p.facing * 6, v, 2);
    if (side !== (p.dashT % 2 ? 1 : -1)) continue;
    mark('glyph', x, y + v, 17, side > 0 ? mint : paper, .34,
      -p.facing * 2, v * 2, 0, 'CUR'[p.dashT % 3]);
  }
}

function glyph(c, ch, x, y, size, color) {
  c.font = 'bold ' + Math.max(9, Math.round(size)) + 'px monospace';
  c.lineWidth = Math.max(2, size * .22);
  c.strokeStyle = black;
  c.strokeText(ch, x, y);
  c.fillStyle = color;
  c.fillText(ch, x, y);
}

// Square brush samples keep the ornaments crisp at non-integer display scales.
function dab(c, x, y, width, color) {
  const w = Math.max(1, Math.round(width));
  c.fillStyle = color;
  c.fillRect(Math.round(x - w / 2), Math.round(y - w / 2), w, w);
}

function circle(c, x, y, r, width, color) {
  for (let i = 0; i < 128; i++) {
    if (i % 32 < 3) continue;
    const a = i * Math.PI / 64;
    dab(c, x + r * Math.cos(a), y + r * Math.sin(a), width, color);
  }
}

function slash(c, p, unit) {
  const age = P.attackTicks - p.atkT;
  const end = Math.min(1, (age + 1) / (P.attackTo + 1));
  const start = Math.max(0, (age - P.attackTo) / 6);
  if (start >= end) return;
  c.save();
  c.scale(p.facing, 1);
  if (p.atkDir !== 'side') c.rotate(p.atkDir === 'up' ? -Math.PI / 2 : Math.PI / 2);
  const color = p.inkRiposte ? gold : mint;
  const reach = p.atkDir === 'side' ? 2.65 : 2.95;
  // A tapering pen stroke with a dry, broken inner edge.
  for (const [r, w, col] of [[0, .58, black], [.04, .31, color], [.13, .11, paper], [-.43, .06, color]]) {
    for (let i = 0; i <= 105; i++) {
      const t = i / 105, a = (start + (end - start) * t - .5) * 2.54;
      if (r < 0 && i % 13 < 5) continue;
      const taper = Math.sin(Math.PI * t);
      dab(c, (reach + r) * Math.cos(a) * unit, (1.36 + r) * Math.sin(a) * unit,
        unit * w * taper * (end - start) ** .4, col);
    }
  }
  for (let i = 0; i < 7; i++) {
    const t = (i + .5) / 7;
    if (t < start || t > end) continue;
    const a = (t - .5) * 2.54;
    const drift = (end - t) * .5;
    const x = (reach + drift) * Math.cos(a) * unit, y = (1.6 + drift) * Math.sin(a) * unit;
    c.save();
    c.translate(x, y);
    if (p.atkDir !== 'side') c.rotate(p.atkDir === 'up' ? Math.PI / 2 : -Math.PI / 2);
    c.scale(p.facing, 1);
    glyph(c, '#FRG%&@'[i], 0, 0, unit * .33, i % 2 ? paper : color);
    c.restore();
  }
  c.restore();
}

// The mint alphabet exists only during the active parry window.
// A successful deflection sends a second, golden alphabet out from the hit.
function ward(c,x,y,cell,progress,facing,success) {
  const r=cell*(success ? .88+progress*1.55 : .83+.25*Math.sin(progress*Math.PI));
  const color=success?gold:mint;
  c.save();
  const glow=c.createRadialGradient(x,y,0,x,y,r);
  glow.addColorStop(0,success?'#ffbf65ba':'#ed243888');
  glow.addColorStop(1,'#42092000');
  c.fillStyle=glow;
  c.fillRect(x-r,y-r,2*r,2*r);
  circle(c,x,y,r,cell*.1,black);
  circle(c,x,y,r,cell*.04,color);
  circle(c,x,y,r*.68,cell*.035,success?paper:'#ff6467');
  const runes='{[FRG]}@#%&+';
  for(let i=0;i<runes.length;i++){
    const a=i*Math.PI/6+progress*facing*(success?-1.35:.75);
    glyph(c,runes[i],x+r*Math.cos(a),y+r*Math.sin(a),cell*.38,i%3?color:paper);
  }
  c.restore();
}

export function drawInk(c, p, cell, camX, camY, alpha, feetX, feetY) {
  c.save();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const cy = feetY - p.h * cell / 2;
  if (p.dashT) {
    const length = Math.min(3.6, (P.dashTicks - p.dashT) * .4);
    for (let j = -2; j <= 2; j++) for (let i = 0; i < 52; i++) {
      const t = i / 52, u = t * length;
      const y = cy + cell * (.23 * j + Math.sin(u * 3 + j + p.dashT*.65) * t * .28);
      const x = feetX - p.facing * (.35 + u) * cell;
      dab(c, x, y, cell * .29 * (1 - t), black);
      if ((i + j) % 9) dab(c, x, y, cell * .07, j === 0 ? paper : mint);
    }
  }
  if (p.atkT) {
    c.save();
    c.translate(feetX, cy);
    slash(c, p, cell);
    c.restore();
  }
  if (p.parryT) {
    ward(c,feetX+p.facing*cell,cy,cell,1-p.parryT/P.parryTicks,p.facing,false);
  }
  for (const q of fx.parts) {
    if (!q.kind) continue;
    const x = (q.ox + (q.x - q.ox) * alpha - camX) * cell;
    const y = (q.oy + (q.y - q.oy) * alpha - camY) * cell;
    const t = 1 - q.life / q.max, size = q.size * cell;
    c.globalAlpha = Math.min(1, (1 - t) * 2);
    if (q.kind === 'glyph') glyph(c, q.ch, x, y, size, q.color);
    if (q.kind === 'drop') {
      for (let j = 0; j < 6; j++) dab(c, x - q.vx * cell * j / 100, y - q.vy * cell * j / 100,
        size * (1 - j / 7), black);
      dab(c, x, y, size * .5, q.color);
    }
    if (q.kind === 'pool') {
      const w=size*(3+6*t);
      c.fillStyle=black;
      c.fillRect(x-w,y-size*.28,w*2,size*.92);
      c.fillStyle=q.color;
      c.fillRect(x-w*.7,y-size*.28,w*1.4,Math.max(1,size*.26));
      for(let i=0;i<3;i++) c.fillRect(x+w*(i-1)*.56,y,Math.max(1,size*.4),size*t*(i===1?5:2));
    }
    if (q.kind === 'blot') {
      for (let i = 0; i < 19; i++) {
        const r = size * (.4 + t) * (.5 + (i % 5) / 5);
        dab(c, x + Math.cos(i * 2.4) * r, y + Math.sin(i * 2.4) * r,
          size * (.52 - .46 * t), black);
      }
      glyph(c, '@', x, y, size * .85, q.color);
    }
    if (q.kind === 'seal' || q.kind === 'ring') {
      circle(c, x, y, size * (.6 + 1.6 * t), cell * .06, q.color);
      if (q.kind === 'seal') {
        ward(c,x,y,cell,t,1,true);
        for (const [color, padding] of [[black, .14], [gold, .07], [paper, 0]]) {
          for (let j = -24; j <= 24; j++) {
            const w = size * (.46 * (1 - Math.abs(j) / 24) ** 4 + padding);
            dab(c, x + j * size / 17, y, w, color);
            dab(c, x, y + j * size / 14, w, color);
          }
        }
      }
    }
  }
  c.restore();
}
