// Coordinates in Halaman Terbalik. Gate tiles occupy columns 22 and 43.
export const duelHP = 10;
export const altar = 35;
export const sightings = {
  lumut: { from:7, to:10, x:13.5, floor:12, line:'Aku mengenal tebasan itu. Coba sekali lagi.' },
  kuil: { from:14, to:20, x:19, floor:12, line:'CUR. Sekarang aku pun tahu cara melangkah.' },
};
export const moveNames = { swing:'TEBAS', dash:'CUR', parry:'TANGKIS', plungeStart:'HUJAM' };
const clamp = x => Math.max(23.8,Math.min(42.2,x));
const center = p => p.x + p.w/2;

export function challenge(s) {
  return s.room.id==='jurang' && !s.save.erratumDefeated && !s.rival &&
    s.player.grounded && Math.abs(center(s.player)-altar)<1.6;
}

export function createRival() {
  return { type:'erratum', inscription:'DOS@', x:38.4,y:12.6,w:1.2,h:2.4,
    hp:duelHP, dir:-1, phase:'watch', ticks:50, age:0, flash:0,
    memory:[], move:null, turns:0, spent:false, destination:39 };
}

// Only emitted actions (not button presses rejected by cooldowns) enter the queue.
export function remember(r,action,hasCur) {
  if (!r || !Object.prototype.hasOwnProperty.call(moveNames,action) || (action==='dash' && !hasCur)) return;
  if (r.memory[r.memory.length-1]!==action) r.memory.push(action);
  if (r.memory.length>3) r.memory.shift();
}

function start(r,phase,ticks) {
  r.phase=phase;
  r.duration=r.ticks=ticks;
}

export function stunRival(r) {
  r.y=12.6;
  start(r,'stun',60);
}

export function hitRival(r,damage) {
  if (r.phase==='fade' || r.flash || !r.hp) return 'miss';
  if (r.phase==='guard') {
    r.move='swing';
    start(r,'warn',23);
    return 'blocked';
  }
  r.hp=Math.max(0,r.hp-damage);
  r.flash=10;
  return r.hp?'hit':'defeated';
}

export function stepRival(r,p,hasCur,signal) {
  const dx=center(p)-center(r);
  r.age++;
  if(r.flash) r.flash--;
  r.ticks--;
  switch(r.phase){
    case 'watch':
      r.dir=Math.sign(dx)||r.dir;
      if(Math.abs(dx)>2.3) r.x+=r.dir*.074;
      if(r.ticks>0) break;
      r.turns++;
      r.move=r.memory.shift() || (hasCur && Math.abs(dx)>4?'dash':'swing');
      // Mark the destination before dissolving. The player can leave that spot.
      if(Math.abs(dx)>5 || r.turns%(r.hp<=duelHP/2?2:3)===0 || r.move==='plungeStart'){
        const rear=center(p)-p.facing*2.15;
        r.destination=clamp(r.move==='plungeStart'?center(p):
          Math.abs(clamp(rear)-center(p))<1.4?center(p)+p.facing*2.15:rear);
        start(r,'fade',26);
        signal('vanish');
      } else start(r,'warn',35);
      break;
    case 'fade':
      if(r.ticks>0) break;
      r.x=r.destination-r.w/2;
      r.dir=Math.sign(center(p)-center(r))||r.dir;
      if(r.move==='plungeStart') r.y-=4;
      start(r,'warn',34);
      signal('appear');
      break;
    case 'warn':
      if(r.ticks>0) break;
      r.spent=false;
      if(r.move==='parry') start(r,'guard',34);
      else start(r,'attack',r.move==='swing'?10:14);
      signal(r.move);
      break;
    case 'attack':
      if(r.move==='dash') r.x=clamp(center(r)+r.dir*.41)-r.w/2;
      if(r.move==='plungeStart') r.y=Math.min(12.6,r.y+.5);
      if(r.ticks<=0) start(r,'recover',32);
      break;
    case 'guard':
    case 'recover':
    case 'stun':
      if(r.ticks<=0) start(r,'watch',r.hp<=duelHP/2?16:26);
      break;
  }
}

// Contact alone is safe. One parry or hit consumes the entire copied attack.
export function rivalStrike(r) {
  if(r.phase!=='attack' || r.spent) return null;
  const x=center(r);
  if(r.move==='dash') return {x:x-.9,y:13.3,w:1.8,h:1.7};
  if(r.move==='plungeStart') return r.y<12.6? r : {x:x-2.6,y:14.15,w:5.2,h:.85};
  return {x:x+(r.dir<0?-3:0),y:12.8,w:3,h:2.2};
}
