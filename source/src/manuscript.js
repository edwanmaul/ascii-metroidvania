import { original, corruption } from './prologue.js';

// Break a whole seal at once so the shaft is always wide enough for the return jump.
export const seals = [
  { id:'well', room:'masuk', x:25, y:15, w:4, h:3, direction:'down' },
  { id:'vault', room:'arsip', x:12, y:2, w:1, h:12, direction:'side' },
];

export const notes = [
  { id:'floor', room:'masuk', x:22, y:15, line:'Di lantai hijau, tahan ↓ dan tekan Serang.' },
  { id:'wall', room:'arsip', x:16, y:14, line:'Tebas dinding huruf. Ada namaku di baliknya.' },
  { id:'name', room:'arsip', x:6, y:14, line:'Namaku tinggal satu tanda. Kau menulisnya lagi. @' },
  { id:'ink', room:'lumut', x:5, y:15, line:'Huruf yang kau hapus merayap di antara rak.' },
  { id:'bell', room:'sumur', x:8, y:6, line:'Di bawah lonceng terakhir, beloklah ke kiri.' },
  { id:'step', room:'kuil', x:12, y:12, line:'Kitab menghitung langkahku. Kecepatanku luput.' },
  { id:'gap', room:'jurang', x:10, y:15, line:'Di ujung lompatan, ucapkan CUR. Tekan Dash.' },
];

export function inscription(copy, index) {
  const line = copy || original.slice(0,-1) + corruption;
  const word = line.slice(-4);
  return [word, word.slice(0,3)+'·', '·'+word.slice(1), line.slice(0,3)+'·', word[0]+'··'+word[3]][index % 5];
}

export function intact(room, save) {
  return seals.filter(g => g.room === room && !save.broken[g.id]);
}

// Shared by physics, terrain and the atlas. Persist stable seal IDs, not tile offsets.
export function manuscriptMap(room, save) {
  const rows = room.map.trim().split('\n');
  for (const g of seals) {
    if (g.room !== room.id || !save.broken[g.id]) continue;
    for (let y = g.y; y < g.y + g.h; y++) {
      rows[y] = rows[y].slice(0,g.x) + ' '.repeat(g.w) + rows[y].slice(g.x+g.w);
    }
  }
  return rows.join('\n');
}
