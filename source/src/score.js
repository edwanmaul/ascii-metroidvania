// Each phrase is four bars. Notes are semitone offsets from the tonic.
// A second pass answers the opening motif in a higher register.
export const scores = {
  arsip: {
    bpm: 56, tonic: 38, voice: 'bell', bass: [0,-5,-4,-2],
    tune: [[0,19],[2,12],[4,15],[7,14],[8,10],[10,7],[12,12],[15,19]],
  },
  masuk: {
    bpm: 64, tonic: 38, voice: 'pluck', bass: [0, -2, -4, -5],
    tune: [[0,12],[1.5,19],[2,20],[4,19],[6,15],[7,14],[8,12],[10,8],[12,7],[14,10],[15,14]],
  },
  lumut: {
    bpm: 84, tonic: 40, voice: 'harp', bass: [0, 3, -2, -5],
    tune: [[0,12],[.5,19],[1,24],[2,26],[2.5,24],[3.5,19],[4,15],[5,22],[5.5,27],[7,26],
      [8,22],[8.5,17],[9,14],[10,17],[11,19],[12,15],[13.5,12],[14,10],[15,7]],
  },
  sumur: {
    bpm: 52, tonic: 36, voice: 'bell', bass: [0, -5, -2, 0],
    tune: [[0,19],[2.5,20],[4,15],[6,12],[8,10],[11,17],[12,12],[15,7]],
  },
  kuil: {
    bpm: 70, tonic: 41, voice: 'organ', bass: [0, -5, -3, -7],
    tune: [[0,16],[1,19],[2,24],[4,26],[6,24],[7,19],[8,21],[9.5,19],[10,16],[12,14],[14,19]],
  },
  jurang: {
    bpm: 76, tonic: 39, voice: 'reverse', bass: [0, -4, 3, -2],
    tune: [[0,24],[1,19],[2.5,20],[4,15],[5,19],[6,22],[8,27],[9.5,26],[10,22],[12,17],[13,14],[15,10]],
  },
  erratum: {
    bpm: 108, tonic: 38, voice: 'brass', bass: [0,-1,-5,-1],
    tune: [[0,12],[1,19],[1.5,20],[3,19],[4,12],[5,19],[5.5,20],[7,18],
      [8,24],[9,23],[10,19],[11.5,15],[12,24],[13,23],[14,19],[15.5,13]],
  },
  arena: {
    bpm: 114, tonic: 38, voice: 'brass', bass: [0, 1, -4, -5],
    tune: [[0,12],[.5,12],[1.5,19],[2,20],[3,19],[4,13],[5,20],[6,25],[7,20],
      [8,24],[8.5,19],[9.5,15],[10,20],[11,19],[12,14],[13.5,10],[14,7],[15,13]],
  },
};

const hz = note => 440 * 2 ** ((note - 69) / 12);

// A short attack and an explicit release keep even the percussive voices click-free.
function envelope(bus, start, length, volume, attack) {
  const amp = bus.context.createGain();
  amp.gain.setValueAtTime(0, start);
  amp.gain.linearRampToValueAtTime(volume, start + attack);
  amp.gain.exponentialRampToValueAtTime(.0001, start + length);
  amp.connect(bus);
  return amp;
}

function tone(bus, t, from, length, volume, wave = 'sine', attack = .006, to = from) {
  const osc = bus.context.createOscillator();
  osc.type = wave;
  osc.frequency.setValueAtTime(from, t);
  if (from !== to) osc.frequency.exponentialRampToValueAtTime(to, t + length);
  osc.connect(envelope(bus, t, length, volume, attack));
  osc.start(t);
  osc.stop(t + length);
}

const buffers = new WeakMap();
function wind(bus, t, from, to, duration, volume, attack = .005) {
  const ctx = bus.context;
  if (!buffers.has(ctx)) {
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    buffers.set(ctx, noise);
  }
  const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
  source.buffer = buffers.get(ctx);
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(from, t);
  filter.frequency.exponentialRampToValueAtTime(to, t + duration);
  source.connect(filter).connect(envelope(bus, t, duration, volume, attack));
  source.start(t, Math.random() * (1 - duration), duration);
}

export function effect(bus, name, variant) {
  const t = bus.context.currentTime;
  switch (name) {
    case 'page':
      wind(bus, t, 420, 2900, .75, .27, .23);
      tone(bus, t, 147, 2.6, .1, 'triangle', .29);
      break;
    case 'whisper':
      wind(bus,t,900,3100,.62,.16,.19);
      wind(bus,t+.25,3000,650,.72,.13,.09);
      break;
    case 'quill':
      wind(bus, t, 3600, 900, .1, .24);
      tone(bus, t, 660, .08, .07, 'triangle', .005, 240);
      break;
    case 'stain':
      tone(bus, t, 255, 1.2, .25, 'triangle', .03, 40);
      wind(bus, t, 1600, 180, .65, .45);
      break;
    case 'sentence':
      for (const f of [98, 147, 196, 406]) tone(bus, t, f, 4.3, .105, 'sine', .012);
      wind(bus, t + .48, 540, 85, .48, .72);
      break;
    case 'swing': {
      const pitch = { up: 1.24, down: .78, side: 1 }[variant] ?? 1;
      wind(bus, t, 4300, 280, .23, .76, .036);
      tone(bus, t, 510 * pitch, .16, .22, 'triangle', .018, 72);
      tone(bus, t + .045, 1370 * pitch, .12, .08, 'sine', .003, 550);
      break;
    }
    case 'parry':
      wind(bus, t, 800, 4600, .15, .34);
      tone(bus, t, 485, .18, .14, 'triangle', .012, 970);
      break;
    case 'deflect':
      wind(bus, t, 6500, 900, .12, .6);
      for (const [i, f] of [880, 1320, 1760, 2350].entries())
        tone(bus, t + i * .018, f, .88 - i * .1, .22 / (1 + i));
      tone(bus, t, 178, .2, .22, 'sine', .003, 68);
      break;
    case 'dash':
      wind(bus, t, 190, 3200, .35, .75, .076);
      tone(bus, t, 105, .25, .23, 'triangle', .014, 540);
      for (let i = 0; i < 5; i++) tone(bus, t + .04 * i, 1320 / (i + 1), .07, .053, 'triangle');
      break;
    case 'death': {
      const boss = variant === 'boss';
      const root = { crawler: 150, flyer: 315, spitter: 205, boss: 97 }[variant] ?? 180;
      wind(bus, t, 2400, 160, boss ? .9 : .35, .81);
      tone(bus, t, root, boss ? 1.3 : .41, .33, 'triangle', .01, 40);
      for (let i = 0; i < (boss ? 16 : 7); i++) {
        const f = root * [5, 8, 3, 6, 4, 2, 1][i % 7];
        tone(bus, t + i * .037, f, .14, .115, 'sine', .004, f * .42);
      }
      if (boss) for (const n of [38, 45, 50, 53]) tone(bus, t + .3, hz(n), 3, .14, 'triangle', .17);
      break;
    }
  }
}

export function scoreBar(bus, score, bar, t) {
  const { bpm, tonic, voice, bass, tune } = score;
  const beat = 60 / bpm, index = bar % 4, answer = bar % 8 >= 4;
  const base = hz(tonic + bass[index]);
  const organ = voice === 'organ', battle = voice === 'brass';
  // Staggered open fifths underneath the manuscript melody.
  for (const [i, ratio] of [1, 1.5, 2.003].entries()) {
    tone(bus, t + i * .045, base * ratio, beat * 6, .14 / (1 + i * .5),
      organ || battle ? 'triangle' : 'sine', beat * .64);
  }
  if (voice === 'harp' || battle) {
    for (const n of battle ? [0, .75, 1.5, 2, 2.75, 3.5] : [0, 1.5, 3]) {
      const at = t + n * beat;
      tone(bus, at, battle ? 145 : 320, .28, battle ? .24 : .082, 'sine', .004, battle ? 48 : 110);
      wind(bus, at, 2300, 460, .15, .12);
    }
  }
  for (const [pos, interval] of tune) {
    if (Math.floor(pos / 4) !== index) continue;
    const at = t + (pos % 4) * beat;
    const f = hz(tonic + interval + 12);
    const sustain = organ || voice === 'reverse';
    const attack = voice === 'reverse' ? .72 * beat : organ ? .24 : .009;
    const length = voice === 'bell' ? 4 : sustain ? 2.7 * beat : battle ? .54 : 1.18;
    tone(bus, at, f, length, .15, voice === 'bell' || sustain ? 'sine' : 'triangle', attack);
    tone(bus, at, f * (voice === 'bell' ? 2.71 : 2.002), length * .65, .037, 'sine', attack);
    if (answer || organ) tone(bus, at + beat * .5, f * .5, length, .067, 'triangle', .05);
    if (answer && pos % 2 === 0) tone(bus, at + beat * .75, f * 1.5, .81, .042);
  }
}
