export const original = 'HAPUSLAH DOSA';
export const corruption = '@';
export const keys = [...new Set(original.replace(' ', ''))].sort();

export function copyLetter(line, key) {
  if (key.length !== 1 || key.toUpperCase() !== original[line.length]) return line;
  if (line.length === original.length - 1) return line + corruption;
  const next = line + original[line.length];
  return original[next.length] === ' ' ? next + ' ' : next;
}

export const wall = { x: 8, y: 4, w: 1, h: 11 };

// Use a temporary map so collision, lighting and the terrain cache agree.
export function prisonMap(map) {
  return map.trim().split('\n').map((row, y) =>
    y >= wall.y && y < wall.y + wall.h
      ? row.slice(0, wall.x) + '#' + row.slice(wall.x + 1)
      : row
  ).join('\n');
}
