// The mural is to the right of the bench, on the route from the well.
export const muralX = 34;
export const meltTime = 1.85;

export function canRead(room, p) {
  return room === 'kuil' && p.grounded && Math.abs(p.x+p.w/2-muralX)<1.45 &&
    Math.abs(p.y+p.h-12)<.5;
}

export function meltProgress(age, index) {
  return Math.max(0, Math.min(1, (age - .18*index)/.86));
}

export function testimony(save) {
  return [
    ['DINDING KATEDRAL', 'KITAB TAK PERNAH SALAH'],
    ['SUARA KITAB', 'Kau menulis DOS@. Lalu kau menyebutnya kesalahan.'],
    ['SUARA KITAB', save.dash
      ? 'Kau membawa CUR. Bahkan langkahmu kini mengubah ayat.'
      : 'Carilah CUR di altar. Biarkan kakimu mencoret satu hukum.'],
  ];
}
