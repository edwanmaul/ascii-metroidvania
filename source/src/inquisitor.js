import url from '../../assets/inquisitor/sheet.png';
import sheet from '../../assets/inquisitor/sheet.json' with { type: 'json' };

const { frameWidth: w, frameHeight: h, pivot: [cx, cy], animations } = sheet;
const atlas = new Image();
atlas.src = url;

// Bake the tinted copies once instead of filtering every dash and damage frame.
function tint(color) {
  const cv = document.createElement('canvas');
  cv.width = atlas.width;
  cv.height = atlas.height;
  const c = cv.getContext('2d');
  c.drawImage(atlas, 0, 0);
  c.globalCompositeOperation = 'source-in';
  c.fillStyle = color;
  c.fillRect(0, 0, cv.width, cv.height);
  return cv;
}

let hurt, ghost;
export const ready = atlas.decode().then(() => {
  hurt = tint('#ff5a48');
  ghost = tint('#58bd98');
});

export function drawPlayer(c, p, x, y, cell, cur = false) {
  // Authored body height is 60 pixels. Anchor every pose at the same foot pivot.
  const scale = cell / 30;
  function draw(image, name, frame, left, dx, dy, alpha) {
    c.save();
    c.imageSmoothingEnabled = false;
    c.globalAlpha = alpha;
    c.translate(Math.round(x + dx * cell), Math.round(y + dy * cell));
    c.scale(left ? -scale : scale, scale);
    c.drawImage(image, frame * w, animations[name].row * h, w, h, -cx - 0.5, -cy, w, h);
    // Counter-mirror only the 11 x 5 FRG inscription on left-facing profiles.
    if (left && image === atlas) {
      const { row, labelXY } = animations[name];
      const [u, v] = labelXY[frame];
      c.scale(-1, 1);
      c.drawImage(atlas, frame * w + u, row * h + v, 11, 5, cx + 0.5 - u - 11, v - cy, 11, 5);
    }
    if (cur && image === atlas && animations[name].labelXY) {
      const [u,v] = animations[name].labelXY[frame];
      const x = left ? cx + .5 - u - 11 : u - cx - .5;
      c.fillStyle = '#28132b';
      c.fillRect(x-1,v-cy+6,13,7);
      c.fillStyle = '#ffd67e';
      // CUR in 3x5 pixels, kept readable after the FRG counter-mirror.
      const rows = ['11101010110','10001010101','10001010110','10001010101','11101110101'];
      rows.forEach((row,j) => {
        for(let i=0;i<11;i++) if(row[i]==='1') c.fillRect(x+i,v-cy+7+j,1,1);
      });
    }
    c.restore();
  }
  for (const t of p.trail || []) {
    if (t.life < 5) continue;
    const dive = t.pose === 'plunge';
    draw(ghost, dive ? 'jump' : 'run', dive ? 5 : 3, t.facing < 0, t.x - p.x, t.y - p.y, t.life / 25);
  }
  if (!p.riposte && p.inv > 0 && (p.inv >> 2) & 1) return;
  const a = p.animation;
  draw(p.knockT ? hurt : atlas, a?.name ?? 'idle', a?.frame ?? 0, a?.left, 0, 0, 1);
}
