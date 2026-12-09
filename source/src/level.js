export const EMPTY = 0, SOLID = 1, ONEWAY = 2, SPIKE = 3;
const CODES = { '#': SOLID, '=': ONEWAY, '^': SPIKE };

// A room is a text map: one character per tile. Outside the map counts as rock.
export class Level {
  constructor(src) {
    const lines = src.replace(/^\n+|\s+$/g, '').split('\n');
    this.h = lines.length;
    this.w = Math.max(...lines.map((l) => l.length));
    this.t = new Uint8Array(this.w * this.h);
    this.spawn = { x: 2.5, y: 2 };
    this.enemies = [];
    lines.forEach((line, y) => {
      for (let x = 0; x < line.length; x++) {
        const ch = line[x];
        if (CODES[ch]) this.t[y * this.w + x] = CODES[ch];
        else if (ch === 'P') this.spawn = { x: x + 0.5, y: y + 1 };
        else if (ch === 'c') this.enemies.push({ type: 'crawler', x: x + 0.5, y: y + 1 });
      }
    });
  }
  get(x, y) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return SOLID;
    return this.t[y * this.w + x];
  }
  solid(x, y) { return this.get(x, y) === SOLID; }
}
