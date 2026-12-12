// Prologue, "Salinan Pertama": the player copies one line of the Book letter by letter. On the
// last letter the pen writes the wrong one. No comment; straight to the verdict, which the player
// signs with their name. The typo is the player's own action, the seed of the mid-game reveal.
import { COPY_LINE, TYPO, TEXT } from './story.js';

export function createPrologue(touch) {
  return { step: 'whisper', t: 0, time: 0, typed: '', name: '', done: false, touch, shake: 0, input: null };
}

const next = (pro) => {
  // spaces are written by themselves
  while (COPY_LINE[pro.typed.length] === ' ') pro.typed += ' ';
  return COPY_LINE[pro.typed.length];
};

// a key press (letter as an upper-case string) or a tap (null)
export function prologueKey(pro, key) {
  if (pro.step === 'whisper') { if (pro.t > 1.2) { pro.step = 'copy'; pro.t = 0; next(pro); } return; }
  if (pro.step !== 'copy') return;
  const want = next(pro);
  if (!want) return;
  if (key !== null && key !== want) { pro.shake = 0.25; return; }
  if (pro.typed.length === COPY_LINE.length - 1) { pro.typed += TYPO; pro.step = 'typo'; pro.t = 0; return; }
  pro.typed += want;
  next(pro);
}

export function updatePrologue(pro, dt) {
  pro.time += dt; pro.t += dt;
  if (pro.shake > 0) pro.shake -= dt;
  if (pro.step === 'typo' && pro.t > 1.1) { pro.step = 'verdict'; pro.t = 0; }
  if (pro.step === 'verdict' && pro.t > 3.2 && !pro.input) openNameInput(pro);
  if (pro.step === 'out' && pro.t > 1.6) pro.done = true;
}

function openNameInput(pro) {
  const el = document.createElement('input');
  el.maxLength = 14; el.autocomplete = 'off'; el.spellcheck = false;
  el.placeholder = '...';
  el.style.cssText = `position:fixed;left:50%;top:64%;transform:translate(-50%,-50%);width:min(60vw,22em);z-index:10;
    background:transparent;border:0;border-bottom:2px solid #b0362c;color:#f1ead8;text-align:center;outline:none;
    font:italic 4vmin Georgia,"Times New Roman",serif;padding:.2em;text-transform:uppercase;`;
  document.body.append(el);
  setTimeout(() => el.focus(), 50);
  el.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key !== 'Enter') return;
    pro.name = el.value.trim().toUpperCase().replace(/[^A-Z0-9 '-]/g, '') || TEXT.noName;
    el.remove(); pro.input = 'done';
    pro.step = 'out'; pro.t = 0;
  });
  pro.input = el;
}

const SERIF = 'Georgia, "Times New Roman", serif';

export function drawPrologue(pro, c, W, H, n, MONO) {
  c.textAlign = 'center'; c.textBaseline = 'middle';
  const fade = (a, b) => Math.max(0, Math.min(1, (pro.t - a) / b));
  if (pro.step === 'whisper') {
    c.globalAlpha = fade(0.3, 1.5);
    c.font = `italic ${Math.round(n * 0.85)}px ${SERIF}`; c.fillStyle = '#d8cba8';
    c.fillText(TEXT.firstWhisper, W / 2, H * 0.47);
    c.globalAlpha = fade(2.2, 1) * (0.5 + 0.3 * Math.sin(pro.time * 3));
    c.font = `${Math.round(n * 0.42)}px ${MONO}`; c.fillStyle = '#8a8270';
    c.fillText(pro.touch ? 'ketuk layar' : 'tekan tombol apa saja', W / 2, H * 0.62);
    c.globalAlpha = 1;
    return;
  }
  if (pro.step === 'copy' || pro.step === 'typo') {
    const dx = pro.shake > 0 ? Math.sin(pro.time * 90) * n * 0.08 : 0;
    c.font = `${Math.round(n * 0.4)}px ${MONO}`; c.fillStyle = '#7d7564';
    c.fillText('KITAB SANG PENYALIN  ·  HALAMAN TERAKHIR', W / 2, H * 0.2);
    // the source line, illuminated: gold capitals, a red initial
    const step = n * 1.15, x0 = W / 2 - ((COPY_LINE.length - 1) * step) / 2;
    c.font = `bold ${Math.round(n * 1.1)}px ${SERIF}`;
    [...COPY_LINE].forEach((ch, i) => {
      c.fillStyle = i === 0 ? '#d2453a' : '#e2c46a';
      c.shadowColor = '#a8843a'; c.shadowBlur = n * 0.3;
      c.fillText(ch, x0 + i * step, H * 0.38);
    });
    c.shadowBlur = 0;
    // the copy, in the player's hand
    c.font = `italic ${Math.round(n * 1.05)}px ${SERIF}`;
    [...pro.typed].forEach((ch, i) => { c.fillStyle = '#e9e1cc'; c.fillText(ch, x0 + i * step + dx, H * 0.56); });
    c.fillStyle = '#4a4538';
    for (let i = 0; i < COPY_LINE.length; i++) if (COPY_LINE[i] !== ' ') c.fillRect(x0 + i * step - n * 0.35, H * 0.56 + n * 0.62, n * 0.7, 2);
    if (pro.step === 'copy' && (pro.time * 2.5) % 2 < 1.4) {
      c.fillStyle = '#e9e1cc'; c.fillRect(x0 + pro.typed.length * step - 1 + dx, H * 0.56 - n * 0.5, 2, n);
    }
    if (pro.step === 'copy') {
      c.font = `${Math.round(n * 0.42)}px ${MONO}`; c.fillStyle = '#8a8270';
      c.fillText(pro.touch ? 'ketuk layar untuk menyalin huruf berikutnya' : 'salin baris ini, huruf demi huruf (ketik hurufnya)', W / 2, H * 0.78);
    }
    return;
  }
  if (pro.step === 'verdict' || pro.step === 'out') {
    const out = pro.step === 'out' ? 1 - fade(0, 1.4) : 1;
    c.globalAlpha = out;
    c.font = `bold ${Math.round(n * 0.95)}px ${SERIF}`; c.fillStyle = '#d2453a';
    c.shadowColor = '#7a1a14'; c.shadowBlur = n * 0.5;
    c.fillText('V O N I S', W / 2, H * 0.2);
    c.shadowBlur = 0;
    c.font = `bold ${Math.round(n * 0.6)}px ${SERIF}`; c.fillStyle = '#e9e1cc';
    TEXT.verdict.forEach((line, i) => {
      c.globalAlpha = out * (pro.step === 'out' ? 1 : fade(0.4 + i * 0.8, 0.5));
      c.fillText(line, W / 2, H * (0.33 + i * 0.08));
    });
    c.globalAlpha = out * (pro.step === 'out' ? 1 : fade(3.0, 0.6));
    c.font = `italic ${Math.round(n * 0.5)}px ${SERIF}`; c.fillStyle = '#a89c80';
    c.fillText(TEXT.sign + (pro.step === 'out' ? '' : '  (Enter)'), W / 2, H * 0.57);
    if (pro.step === 'out') {
      c.font = `italic ${Math.round(n * 0.85)}px ${SERIF}`; c.fillStyle = '#f1ead8';
      c.fillText(pro.name, W / 2, H * 0.64);
    }
    c.globalAlpha = 1;
  }
}
