import { sound } from './audio.js';
import { drawPlayer } from './inquisitor.js';
import { keys, copyLetter, original } from './prologue.js';
import { text, frame, mint, ivory, gold, ink } from './ornaments.js';

const red = '#ff5362';
const timings = { whisper: 3700, desk: 4400, stain: 1250, sentence: 5200 };
const clamp = x => Math.max(0, Math.min(1, x));
const keyX = i => 480 + (i - (keys.length - 1) / 2) * 83;
const letterX = i => 480 + (i - (original.length - 1) / 2) * 43;

function rect(c, x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), w, h);
}

function candle(c, x, y, t) {
  const aura = c.createRadialGradient(x,y,1,x,y,97);
  aura.addColorStop(0,'#ff9a44aa');
  aura.addColorStop(1,'#c6381300');
  rect(c,x-97,y-97,194,194,aura);
  rect(c,x-13,y+45,26,6,'#9f5336');
  rect(c,x-8,y,16,45,'#bc7451');
  rect(c,x-8,y,9,43,'#ffdb96');
  rect(c,x+2,y,4,18,'#ffdb96');
  const f = Math.round(3*Math.sin(t/95+x));
  rect(c,x-6,y-19,12,15,'#ff9138');
  rect(c,x-3+f,y-27+f,7,11,'#ffbd4e');
  rect(c,x-3,y-16,6,12,'#fff8b4');
}

// A gilded manuscript. The leaves rise out of the spine in stepped pixel columns.
function book(c, t) {
  const spread = .09 + .91*clamp(t/1150);
  for (const side of [-1,1]) {
    c.save();
    c.translate(480,260);
    c.scale(side,1);
    const width = Math.round(97*spread);
    for (let j=0;j<width;j++) {
      const u=j/width;
      const top=4*Math.round((-42-64*Math.sin(u*2.36)-(1-spread)*114*u)/4);
      const x=j*4;
      rect(c,x,top+12,4,189,'#70203a');
      rect(c,x,top+9,4,182,'#e3a24d');
      rect(c,x,top,4,183,'#99513b');
      rect(c,x,top,4,174,j<3?'#462433':j<8?'#7b4140':'#d59b61');
      rect(c,x,top,4,165,j<4?'#8a473e':j<10?'#cb8251':'#efc684');
      if (j>10 && j<width-6) {
        rect(c,x,top+13,4,3,'#aa5237');
        rect(c,x,top+151,4,3,'#aa5237');
        for(let row=0;row<9;row++) {
          if ((j+row*5)%13>1) rect(c,x,top+37+row*12,4,4,'#ab684a');
        }
      }
    }
    c.restore();
  }
  rect(c,471,290,18,121,'#931e39');
  rect(c,475,290,3,121,gold);
}

function desk(c,t) {
  rect(c,0,0,960,540,ink);
  for(let y=107;y<426;y+=19) {
    rect(c,0,y,960,17,'#271426');
    for(let x=(y*91)%65;x<960;x+=79)rect(c,x,y+6,42,2,'#381c2b');
  }
  for(const x of [79,881])candle(c,x,146,t);
  book(c,t);
  for(let i=0;i<50;i++){
    const y=400-(t/14+i*41)%340;
    text(c,'+#%&'[i%4],480+Math.sin(i*6.78)*Math.min(320,t*.12),y,14,i%3?gold:mint);
  }
  const line='Sang Penyalin Agung berhenti di tengah kalimat.';
  text(c,line.slice(0,Math.floor(t/46)),480,465,22,ivory,true);
}

function manuscript(c, line, t, stain, error) {
  rect(c,0,0,960,540,ink);
  frame(c,22,22,916,496);
  text(c,'◆   S A L I N A N   P E R T A M A   ◆',480,68,19,gold);
  for(const x of [67,893])candle(c,x,184,t);
  rect(c,117,115,726,215,'#71304a');
  rect(c,112,105,736,214,'#bd734b');
  rect(c,117,110,726,201,'#f1ca8b');
  frame(c,128,120,704,179);
  for(let i=0;i<190;i++)rect(c,138+i*277%680,126+i*49%165,2+i%4,2,'#a14d3022');
  for(const x of [151,809])text(c,'❖',x,209,24,'#8f3636');
  for(let i=0;i<original.length;i++) {
    if(original[i]===' ')continue;
    const x=letterX(i), active=i===line.length;
    text(c,original[i],x,164,37,active?'#b01730':'#38202c',true);
    rect(c,x-16,266,32,active?5:2,active?'#ac1d32':'#be865c');
    if(i<line.length)text(c,line[i],x,236,37,stain&&i===line.length-1?'#ae0928':'#251b31');
    if(active && t%850<570)rect(c,x-3,218,5,35,'#8e2630');
  }
  if(stain) {
    const x=letterX(original.length-1);
    for(let i=0;i<21;i++) {
      const h=Math.round(clamp((t-150-i*19)/750)*(42+(i*37)%163));
      rect(c,x+(i-10)*4,263,4,h,i%3?'#480f27':'#8c1d36');
      if(h>20)text(c,'@#%&'[i%4],x+(i-10)*4,266+h,15,red);
    }
    return;
  }
  text(c,'Salin baris Kitab. Ketik atau ketuk huruf yang menyala.',480,363,19,ivory);
  keys.forEach((letter,i)=>{
    const x=keyX(i), active=letter===original[line.length];
    rect(c,x-34,402,68,68,active?'#164038':'#271b31');
    frame(c,x-34,402,68,68);
    text(c,letter,x,437,32,active?mint:gold);
    if(active)rect(c,x-30,463,60,4,error?red:mint);
  });
}

function verdict(c,t) {
  rect(c,0,0,960,540,'#100818');
  for(let i=0;i<70;i++)
    text(c,'@%#&'[i%4],(i*137)%960,(i*61+t/12)%540,16,'#512034');
  for(let j=0;j<120;j++){
    const a=j*Math.PI/60;
    rect(c,477+Math.cos(a)*111,190+Math.sin(a)*111,5,5,j%5?'#9e343c':gold);
  }
  for(let i=-3;i<=3;i++){
    const y=Math.min(0,t*.7-470-Math.abs(i)*46);
    rect(c,475+i*34,y,10,312,'#321423');
    rect(c,475+i*34,y,2,312,'#9f3c3a');
  }
  drawPlayer(c,{animation:{name:'jump',frame:6}},480,313,82);
  rect(c,250,312,460,3,gold);
  text(c,'V O N I S',480,65,34,gold,true);
  text(c,'“Pikul hurufmu. Jalani hukumanmu di tepi halaman.”',480,370,24,ivory,true);
  if(t>1200)text(c,'[  F R G  ]',480,428,22,mint);
}

export function createOpening(finish, cancel) {
  let phase='whisper', elapsed=0, last=performance.now(), line='', errorUntil=0;
  function advance(){
    if(phase==='sentence') return finish(line);
    if(phase==='copy') return;
    phase={whisper:'desk',desk:'copy',stain:'sentence'}[phase];
    elapsed=0;
    if(phase==='sentence')sound('sentence');
    if(phase==='desk')sound('page');
  }
  function key(value){
    if(value==='Escape')return cancel();
    if(phase!=='copy'){
      if(phase!=='stain' && (value==='Enter'||value===' '))advance();
      return;
    }
    const next=copyLetter(line,value);
    if(next===line){errorUntil=elapsed+230;return;}
    line=next;
    if(line.length===original.length){
      phase='stain'; elapsed=0; sound('stain');
    } else sound('quill');
  }
  function hit(x,y){
    if(x<164 && y>477)return cancel;
    if(phase==='copy'){
      const i=keys.findIndex((_,j)=>Math.abs(x-keyX(j))<=36);
      if(i>=0 && y>=400 && y<=474)return ()=>key(keys[i]);
    } else if(phase!=='stain' && y>465 && x>700)return advance;
  }
  function draw(c,now){
    if(!document.hidden)elapsed+=Math.min(100,Math.max(0,now-last));
    last=now;
    if(elapsed>=timings[phase]){advance();return;}
    if(phase==='whisper'){
      rect(c,0,0,960,540,'#05050c');
      const words='Jangan baca ini keras-keras. Mereka masih mendengar.';
      text(c,words.slice(0,Math.floor(elapsed/38))+(elapsed%800<440?'_':''),480,270,22,mint);
    } else if(phase==='desk')desk(c,elapsed);
    else if(phase==='sentence')verdict(c,elapsed);
    else manuscript(c,line,elapsed,phase==='stain',elapsed<errorUntil);
    text(c,'‹ Menu',91,490,16,'#bea99b');
    if(phase!=='copy' && phase!=='stain')text(c,'Lanjut  ↵',830,490,17,gold);
  }
  return {draw,hit,key,get phase(){return phase;},get line(){return line;}};
}

// Coordinates in tiles. One letter slips from the inscription as the player approaches.
export function drawMural(c, cell, camX, camY, age) {
  const x = (16.5 - camX) * cell, y = (9.1 - camY) * cell;
  c.save();
  c.translate(x, y);
  c.scale(cell / 40, cell / 40);
  rect(c, -148, -37, 296, 74, '#1b1024ee');
  frame(c, -148, -37, 296, 74);
  text(c, 'YANG TERTULIS', 0, -13, 19, gold, true);
  const line = 'TAK DAPAT DIHAPUS.';
  for (let i = 0; i < line.length; i++) {
    const u = (i - 8.5) * 13;
    if (i !== 13 || !age) {
      text(c, line[i], u, 14, 19, gold);
      continue;
    }
    const fall = clamp(age / 1.2);
    const v = 14 + 92 * fall ** 2;
    rect(c, u - 1, v - 36 * fall, 4, Math.ceil(36 * fall), '#a42543');
    text(c, fall > .5 ? '@' : 'A', u, v, 20, red);
    if (fall === 1) rect(c, u - 22, 111, 44, 5, '#5f122e');
  }
  c.restore();
}
