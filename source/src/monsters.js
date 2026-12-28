import url from '../../assets/monsters/sheet.png';

const atlas = new Image();
atlas.src = url;
const rows = { crawler: 0, flyer: 1, spitter: 2, boss: 3 };
const bossPoses = { teleCharge: 4, teleLeap: 7, leap: 8, teleSpit: 9, stun: 10, sleep: 11 };

export function monsterFrame(e) {
  const t = e.anim;
  switch (e.type) {
    case 'crawler': return (t >> 2) % 8;
    case 'flyer': return Math.floor(t / 3) % 8;
    case 'spitter': return e.wind ? 4 + ((t >> 2) % 4) : (t >> 3) % 4;
    case 'boss':
      if (e.state === 'charge') return 5 + ((t >> 2) % 2);
      return bossPoses[e.state] ?? (t >> 3) % 4;
  }
}

// Keep the warning pose visible under its pulsing tint.
function tint(color) {
  const canvas = document.createElement('canvas');
  canvas.width = atlas.width;
  canvas.height = atlas.height;
  const c = canvas.getContext('2d');
  c.drawImage(atlas, 0, 0);
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = color;
  c.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

let flash, warning;
export const monstersReady = atlas.decode().then(() => {
  flash = tint('#fff');
  warning = tint('#ff612f99');
});

export function drawMonsters(c, enemies, cell, camX, camY, alpha) {
  c.save();
  c.imageSmoothingEnabled = false;
  for (const e of enemies) {
    if (e.dead) continue;
    const x = e.ox + (e.x - e.ox) * alpha + e.w / 2 - camX;
    const y = e.oy + (e.y - e.oy) * alpha + e.h - camY;
    const windup = e.type === 'boss' && e.state.startsWith('tele') && (e.anim >> 2) & 1;
    const image = e.flash ? flash : windup ? warning : atlas;
    // 20 pixels per tile, feet at (48, 66) in each 96 x 80 frame.
    c.save();
    c.translate(Math.round(x * cell), Math.round(y * cell));
    c.scale(e.dir * cell / 20, cell / 20);
    c.drawImage(image, monsterFrame(e) * 96, rows[e.type] * 80, 96, 80, -48, -66, 96, 80);
    if (e.inscription && !e.flash) {
      c.scale(e.dir, 1);
      c.fillStyle = '#24132b';
      c.fillRect(-11, -16, 22, 8);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = 'bold 8px monospace';
      c.fillStyle = '#aaffae';
      c.fillText(e.inscription, 0, -12);
    }
    c.restore();
  }
  c.restore();
}
