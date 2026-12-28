// Particles, screen shake, hit-stop and a full-screen flash, all in tile units.
export const fx = { parts: [], shake: 0, hitstop: 0, flash: 0, flashColor: '#fff' };

export function burst(x, y, n, { chars = '*+.', color = '#fff', speed = 8, up = 0, grav = 30, life = 30, kind, size } = {}) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = speed * (0.3 + Math.random() * 0.7);
    fx.parts.push({
      x, y, ox: x, oy: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - up, grav,
      life: life * (0.6 + Math.random() * 0.4), max: life,
      kind, size, ch: chars[(Math.random() * chars.length) | 0], color,
    });
  }
}

export function dust(x, y, dir) {
  for (let i = 0; i < 4; i++)
    fx.parts.push({ x, y, ox: x, oy: y, vx: -dir * (1 + Math.random() * 3), vy: -Math.random() * 2, grav: 4,
      life: 18, max: 18, ch: '.,`'[i % 3], color: '#6d7688' });
}

export function shake(amount) { fx.shake = Math.max(fx.shake, amount); }

export function updateFx(dt, level) {
  for (const q of fx.parts) {
    q.ox = q.x; q.oy = q.y;
    q.vy += q.grav * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.life--;
    // Reuse the droplet instead of spawning another particle on every impact.
    if (level && q.kind==='drop' && q.vy>0 && Math.floor(q.oy)<Math.floor(q.y)
        && level.solid(Math.floor(q.x),Math.floor(q.y))) {
      q.y=Math.floor(q.y);
      q.kind='pool';
      q.vx=q.vy=q.grav=0;
      q.life=q.max=35;
    }
  }
  fx.parts = fx.parts.filter((q) => q.life > 0);
  fx.shake *= 0.85; if (fx.shake < 0.02) fx.shake = 0;
  if (fx.flash > 0) fx.flash--;
}
