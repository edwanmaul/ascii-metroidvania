import { resetInput, setHeld, tap } from './input.js';
import { keys, original } from './prologue.js';

const css = `
body.mobile {
  user-select:none; -webkit-user-select:none; -webkit-touch-callout:none;
  -webkit-tap-highlight-color:transparent;
  position:fixed; inset:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);
  height:auto; display:grid; grid-template: "stage" 100% / 100%;
  background:radial-gradient(ellipse at bottom,#291628,#0b0919 74%);
}
#stage { grid-area:stage; width:100%; height:100%; display:grid; place-items:center; position:relative; }
#stage canvas { grid-area:1 / 1; }
#touch, #reader { grid-area:stage; position:relative; z-index:5; pointer-events:none; }
#touch { width:100%; height:100%; --u:clamp(3px,1vmin,5.6px); }
#reader, #masthead, body.reading #touch { display:none; }
.mobile button {
  margin:0; padding:0; box-sizing:border-box; touch-action:none; pointer-events:auto;
  font:bold max(10px,calc(2.8 * var(--u))) monospace; color:#ffeac2;
  border:1.5px solid #dea56a; background:#100d20cf; box-shadow:inset 0 0 0 3px #25192d;
}
#touch button { position:absolute; border-radius:50%; width:calc(16 * var(--u)); height:calc(16 * var(--u)); }
.mobile button.on, .mobile button:active { color:#fff; background:#215347; border-color:#86f2b7; }
#touch #b-jump { width:calc(19 * var(--u)); height:calc(19 * var(--u)); right:4%; bottom:6%; }
#b-atk { right:calc(4% + 22 * var(--u)); bottom:5%; }
#b-dash { right:calc(4% + 3 * var(--u)); bottom:calc(6% + 22 * var(--u)); }
#touch #b-parry { right:calc(4% + 22 * var(--u)); bottom:calc(5% + 19 * var(--u)); font-size:max(10px,calc(2.6 * var(--u))); }
#tools { display:flex; position:absolute; top:3%; right:3%; gap:8px; }
#tools button { position:static; border-radius:7px; width:max(44px,calc(11 * var(--u))); height:max(40px,calc(10 * var(--u))); }
#tools #b-full { font-size:21px; }
#stick { position:absolute; left:0; bottom:0; width:47%; height:73%; pointer-events:auto; touch-action:none; }
#knob {
  position:absolute; left:calc(4vw + 15 * var(--u)); bottom:calc(5% + 4 * var(--u));
  width:calc(28 * var(--u)); aspect-ratio:1; border-radius:50%; border:2px solid #cc985d;
  background:radial-gradient(circle,#211a32aa,#0e0b1dbb); color:#ecc590; font:bold calc(4 * var(--u)) monospace;
  pointer-events:none; display:grid; place-items:center;
}
#knob span { position:absolute; }
#knob span:nth-child(1) { top:1%; }
#knob span:nth-child(2) { right:5%; }
#knob span:nth-child(3) { bottom:1%; }
#knob span:nth-child(4) { left:5%; }
#knob i { width:42%; aspect-ratio:1; border-radius:50%; background:#744354; border:2px solid #ffd295; box-shadow:inset 0 0 0 4px #43253e; }
#knob.active i { background:#418573; border-color:#acffda; }
@media (orientation:portrait) {
  body.mobile { grid-template:"heading" min(10vh,82px) "stage" 56.25vw "pad" 1fr / 100%; }
  #masthead { grid-area:heading; display:grid; place-items:center; color:#efbf83; font:bold min(4vw,20px) Georgia,serif; letter-spacing:.12em; }
  #touch, #reader { grid-area:pad; border-top:1px solid #a77853; box-sizing:border-box; min-height:0; }
  #touch { --u:min(1.09vw, .93vh, 6px); }
  #touch #tools { top:6%; right:5%; left:5%; justify-content:center; gap:5vw; }
  #touch #tools button { width:21vw; }
  #stick { height:76%; }
  #knob { left:7vw; bottom:24%; }
  #touch #b-jump { bottom:15%; }
  #touch #b-atk { bottom:13%; }
  #touch #b-dash { bottom:calc(15% + 22 * var(--u)); }
  #touch #b-parry { bottom:calc(13% + 19 * var(--u)); }
  body.reading #reader {
    display:flex; flex-direction:column; align-items:center; justify-content:center; gap:min(1.5vh,13px);
    padding:2% 6%; font:bold clamp(13px,3.8vw,19px) monospace; color:#ffeac2; text-align:center;
  }
  #reader button { flex:0 1 54px; min-height:32px; width:min(82%,340px); border-radius:4px; font:inherit; }
  #reader button:first-of-type { background:#712338; }
  #reader .letters { display:grid; grid-template-columns:repeat(4,1fr); gap:8px; width:min(100%,400px); }
  #reader .letters button { width:100%; height:min(8vh,65px); background:#191427; }
  #reader .letters button.next { color:#86f2b7; background:#164038; border-color:#86f2b7; }
  #reader .line { color:#86f2b7; letter-spacing:.15em; }
}
`;

// Mirror the small canvas targets with thumb-sized controls below the portrait view.
function readerPanel(panel) {
  let last;
  return (page, options, opening, play, volume) => {
    const state = [page, opening?.phase, opening?.line, volume.music, volume.sfx, options.length].join(':');
    if (last === state) return;
    last = state;
    panel.replaceChildren();
    function add(label, action, parent = panel) {
      const button = document.createElement('button');
      button.textContent = label;
      // A stick release can synthesize a click on the newly visible skip button.
      button.addEventListener(page === 'vision' ? 'pointerdown' : 'click', action);
      parent.append(button);
      return button;
    }
    if (page === 'map' || page === 'book') add('Tutup peta', play);
    if (page === 'vision') {
      const line = document.createElement('p');
      line.textContent = opening.line;
      line.style.lineHeight = '1.6';
      panel.append(line);
    }
    if (page === 'opening') {
      if (opening.phase === 'copy') {
        const line = document.createElement('div');
        line.className = 'line';
        line.textContent = original;
        const letters = document.createElement('div');
        letters.className = 'letters';
        panel.append(line, letters);
        for (const k of keys) {
          const b = add(k, () => opening.key(k), letters);
          b.classList.toggle('next', k === original[opening.line.length]);
        }
      } else if (opening.phase !== 'stain') add('Lanjut', () => opening.key('Enter'));
      add('‹ Menu', () => opening.key('Escape'));
    }
    if (page === 'confirm') panel.append('Mulai lagi? Simpanan diganti setelah prolog.');
    options.forEach(([label, action], i) => {
      if (page === 'vision' && opening.last) {
        if (i === 1) return;
        label = opening.finalLabel || 'Kembali';
      }
      if (page === 'audio' && i < 2) label += ' · ' + (i ? volume.sfx : volume.music) + '%';
      add(label, action);
    });
  };
}

export function initTouch() {
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);
  document.body.classList.add('mobile');
  document.body.insertAdjacentHTML('beforeend', `
    <header id="masthead">◆ INQUISITOR OF THE SYNTAX ◆</header>
    <div id="reader"></div>
    <div id="touch">
      <div id="stick"><div id="knob"><span>▲</span><span>▶</span><span>▼</span><span>◀</span><i></i></div></div>
      <button id="b-jump">LOMPAT</button><button id="b-atk">SERANG</button>
      <button id="b-dash">DASH</button><button id="b-parry">TANGKIS</button>
      <div id="tools"><button id="b-pause" aria-label="Jeda">II</button>
      <button id="b-map">PETA</button><button id="b-full" aria-label="Layar penuh">⛶</button></div>
    </div>`);
  const root = document.querySelector('#touch');
  const stick = root.querySelector('#stick'), knob = root.querySelector('#knob'), dot = knob.querySelector('i');
  const cancel = [];
  function bind(el, down, up, move) {
    let id = null;
    el.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (id !== null) return;
      id = e.pointerId;
      el.setPointerCapture(id);
      down(e);
    });
    if (move) el.addEventListener('pointermove', e => { if (id === e.pointerId) move(e); });
    function clear() {
      if (id === null) return;
      id = null;
      up();
    }
    cancel.push(clear);
    for (const type of ['pointerup','pointercancel','lostpointercapture'])
      el.addEventListener(type, e => { if (id === e.pointerId) clear(); });
  }

  let ox, oy, radius, swipeReady;
  function steer(e) {
    const dx = e.clientX - ox, dy = e.clientY - oy;
    const scale = Math.min(1, radius * .68 / (Math.hypot(dx, dy) || 1));
    dot.style.transform = 'translate(' + dx * scale + 'px,' + dy * scale + 'px)';
    const dead = radius * .22;
    // A deep upward stroke jumps once. A shallow tilt still aims up.
    if (dy > -radius * .4) swipeReady = true;
    if (swipeReady && dy < -radius * .8) {
      swipeReady = false;
      tap('stickJump');
    }
    setHeld('left', dx < -dead);
    setHeld('right', dx > dead);
    setHeld('up', dy < -dead * 1.7);
    setHeld('down', dy > dead * 1.7);
  }
  bind(stick, e => {
    const r = knob.getBoundingClientRect(), zone = stick.getBoundingClientRect();
    radius = r.width / 2;
    ox = r.left + radius;
    oy = r.top + radius;
    if (Math.hypot(e.clientX-ox,e.clientY-oy) > radius * 1.15) {
      ox = e.clientX; oy = e.clientY;
      knob.style.left = ox - zone.left - radius + 'px';
      knob.style.top = oy - zone.top - radius + 'px';
      knob.style.bottom = 'auto';
    }
    swipeReady = true;
    knob.classList.add('active');
    steer(e);
  }, () => {
    knob.classList.remove('active');
    knob.removeAttribute('style');
    dot.style.transform = '';
    for (const a of ['left','right','up','down']) setHeld(a,false);
  }, steer);

  for (const [name, action] of Object.entries({ jump:'jump', atk:'attack', dash:'dash', parry:'parry' })) {
    const el = root.querySelector('#b-' + name);
    bind(el, () => {
      el.classList.add('on');
      if (action === 'jump') tap('touchJump');
      else setHeld(action,true);
    },
      () => { el.classList.remove('on'); setHeld(action,false); });
  }
  for (const name of ['pause','map']) root.querySelector('#b-'+name).onclick = () => tap(name);
  const full = root.querySelector('#b-full');
  full.hidden = !document.fullscreenEnabled;
  full.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen({navigationUI:'hide'});
    } catch { full.hidden = true; }
  };
  function reset() {
    cancel.forEach(fn => fn());
    resetInput();
  }
  addEventListener('blur', reset);
  addEventListener('resize', reset);
  document.addEventListener('contextmenu', e => e.preventDefault());
  return { reset, update: readerPanel(document.querySelector('#reader')) };
}
