// BRITTLE: a wall of loose type that the FRG syllable breaks. INK: bare Naskah showing through a
// crack in the painted page (decoration only, you can walk through it).
export const EMPTY = 0, SOLID = 1, ONEWAY = 2, SPIKE = 3, GATE = 4, BRITTLE = 5, INK = 6;
const CODES = { '#': SOLID, '=': ONEWAY, '^': SPIKE, L: GATE, X: BRITTLE, '%': INK };
const THINGS = { c: 'crawler', f: 'flyer', s: 'spitter', B: 'boss', S: 'bench', D: 'shrine', n: 'note', M: 'mural' };

// One room: a text map, one character per tile. Outside the map repeats the nearest edge tile,
// so an opening in the wall leads out of the room and a wall stays a wall.
export class Level {
  constructor(src, room = {}) {
    const lines = src.replace(/^\n+|\s+$/g, '').split('\n');
    this.room = room;
    this.h = lines.length;
    this.w = Math.max(...lines.map((l) => l.length));
    this.t = new Uint8Array(this.w * this.h);
    this.spawn = { x: 2.5, y: 2 };
    this.things = [];
    this.locked = false;
    lines.forEach((line, y) => {
      for (let x = 0; x < line.length; x++) {
        const ch = line[x];
        if (CODES[ch]) this.t[y * this.w + x] = CODES[ch];
        else if (ch === 'P') this.spawn = { x: x + 0.5, y: y + 1 };
        else if (THINGS[ch]) this.things.push({ type: THINGS[ch], x: x + 0.5, y: y + 1 });
      }
    });
  }
  // the 'enemies' list kept for older code and tests
  get enemies() { return this.things.filter((t) => t.type === 'crawler'); }
  get(x, y) {
    x = x < 0 ? 0 : x >= this.w ? this.w - 1 : x;
    y = y < 0 ? 0 : y >= this.h ? this.h - 1 : y;
    const t = this.t[y * this.w + x];
    if (t === GATE) return this.locked ? SOLID : EMPTY;
    if (t === BRITTLE) return SOLID;
    if (t === INK) return EMPTY;
    return t;
  }
  brittle(x, y) { return this.raw(x, y) === BRITTLE; }
  ink(x, y) { return this.raw(x, y) === INK; }
  smash(x, y) { if (this.brittle(x, y)) { this.t[y * this.w + x] = EMPTY; return true; } return false; }
  raw(x, y) { return x < 0 || y < 0 || x >= this.w || y >= this.h ? SOLID : this.t[y * this.w + x]; }
  solid(x, y) { return this.get(x, y) === SOLID; }
}
