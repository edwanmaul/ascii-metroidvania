import url from '../../assets/erratum/inkwraith.png';
import atlas from '../../assets/erratum/inkwraith.json' with { type:'json' };
import { moveNames, rivalStrike } from './erratum.js';
import { text, frame, mint, gold, ivory, ink } from './ornaments.js';
import { sound } from './audio.js';
import { drawPlayer } from './inquisitor.js';

const red='#ff5062';
const sheet=new Image();
sheet.src=url;
export const wraithReady=sheet.decode();

function sprite(c,index,x,y,height,face,opacity=1) {
  const f=atlas.frames[index];
  const k=height/atlas.bodyH;
  c.save();
  c.globalAlpha=opacity;
  c.translate(x,y);
  c.scale(face,1);
  c.imageSmoothingEnabled=true;
  c.imageSmoothingQuality='high';
  c.drawImage(sheet,f.x,f.y,f.w,f.h,-f.ax*k,-f.ay*k,f.w*k,f.h*k);
  c.restore();
}

function halo(c,x,y,r){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,'#fc354da8'); g.addColorStop(1,'#73193600');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}

function mark(c,x,y,label,unit,color){
  const width=(label.length*.3+.58)*unit;
  c.fillStyle=ink;
  c.fillRect(x-width/2,y-unit*.36,width,unit*.72);
  text(c,label,x,y,unit*.48,color);
}

export function drawWraith(c,s,unit,cx,cy) {
  const r=s.rival;
  const ghost=s.apparition;
  const waiting=s.room.id==='jurang' && !s.save.erratumDefeated;
  if(!r && !ghost && !waiting) return;
  const x=((r?r.x+r.w/2:ghost?.x??38.5)-cx)*unit;
  const y=((r?r.y+r.h:ghost?.floor??15)-cy)*unit;
  const phase=r?.phase, age=r?.age??s.time*60, dir=r?.dir??-1;
  const fade=phase==='fade';
  const opacity=fade ? r.ticks/26 : ghost ? Math.min(.82,ghost.t/34) : r?.flash%4>1 ? .38 : 1;
  c.save();
  halo(c,x,y-unit*1.3,unit*2);
  let pose=Math.floor(age/10)%4;
  if(ghost?.echo>0 && ghost.echo<=20) pose=4+Math.floor((20-ghost.echo)/5);
  if(phase==='warn') pose=4;
  if(phase==='attack') pose=4+Math.min(3,Math.floor(4*(1-r.ticks/r.duration)));
  if(phase==='guard') pose=1;
  if(phase==='stun') pose=7;
  if(phase==='attack' && r.move==='dash'){
    for(let i=3;i>0;i--) sprite(c,pose,x-i*unit*.55*dir,y,unit*2.7,dir,.34/i);
  }
  sprite(c,pose,x,y+Math.sin(age*.1)*unit*.045,unit*2.7,dir,opacity);
  for(let i=0;i<12;i++){
    const t=(age/66+i*.39)%1;
    c.globalAlpha=(1-t)*opacity;
    text(c,'@/;#'[i%4],x+unit*(Math.sin(i*5+t)*.86-dir*t),y-unit*t*2.7,unit*.32,red);
  }
  c.globalAlpha=1;
  if(fade){
    const u=(r.destination-cx)*unit;
    text(c,'⟨ @ ⟩',u,y-unit*.36,unit*.66,red);
    halo(c,u,y-unit*.4,unit);
  }
  if(phase==='warn' || phase==='guard'){
    const guard=r.move==='parry';
    const color=guard?mint:red;
    mark(c,x,y-3.25*unit,moveNames[r.move],unit,color);
    const progress=1-r.ticks/r.duration;
    c.fillStyle=color;
    c.fillRect(x-unit,y-2.87*unit,unit*2*progress,unit*.07);
    if(guard){
      for(let i=0;i<14;i++){
        const a=i*Math.PI/7+age*.06;
        text(c,'{@}'[i%3],x+unit*(dir*.68+Math.cos(a)),y+unit*(Math.sin(a)-1.32),unit*.38,mint);
      }
    } else {
      const ground=(15-cy)*unit;
      const length=r.move==='dash'?6.2:r.move==='swing'?3:2.6;
      c.fillStyle='#ff405c8a';
      c.fillRect(x,ground-unit*.12,dir*length*unit,unit*.1);
      if(r.move==='plungeStart') c.fillRect(x,ground-unit*.12,-dir*length*unit,unit*.1);
    }
  }
  if(phase==='stun') mark(c,x,y-3.25*unit,'RETAK',unit,gold);
  if(!r && waiting && !s.prompt) mark(c,x,y-3.22*unit,'↑ DUEL',unit,gold);
  if(phase==='attack'){
    const hit=rivalStrike(r);
    if(hit){
      const u=(hit.x-cx)*unit,v=(hit.y-cy)*unit;
      for(let i=0;i<46;i++){
        const t=i/45;
        const dx=u+hit.w*unit*(dir===1?t:1-t);
        const dy=v+hit.h*unit*(.07+.88*t*t);
        const size=unit*(.05+.21*Math.sin(t*Math.PI));
        c.fillStyle='#a4193d';
        c.fillRect(dx-size/2,dy,size,size);
        c.fillStyle=ivory;
        c.fillRect(dx,dy,size*.6,size*.35);
        if(i%6===0) text(c,'DOS@'[i/6%4],dx,dy-unit*.26,unit*.34,red);
      }
    }
  }
  c.restore();
}

export function createErratumScene(won,save,finish) {
  const lines=won?[
    'Tanganmu berhenti. Aku masih bisa bergerak.',
    'Sisakan satu baris kosong untukku, Penyalin.',
    'Di tepi Kitab, tanda @ menulis namanya sendiri.',
  ]:[
    'Kau hendak menulis DOSA. Huruf terakhir itu menjadi aku.',
    save.dash?'Kau mengambil CUR. Aku menghafal langkahmu.':'Aku belajar menebas dari bayangan tanganmu.',
    'Lakukan satu gerakan. Perhatikan apa yang kuulang.',
  ];
  let page=0;
  sound('whisper');
  function next(){
    if(page===lines.length-1) return finish();
    page++; sound('quill');
  }
  function draw(c,now){
    const t=now/1000;
    c.fillStyle='#0c0919'; c.fillRect(0,0,960,540);
    frame(c,24,22,912,496);
    text(c,'◆   S A N G   K E S A L A H A N   ◆',480,61,16,gold);
    halo(c,570,233,245);
    for(let i=0;i<120;i++){
      const x=56+i*181%848,y=89+(i*71+t*(13+i%40))%246;
      text(c,'DOS@;:#'[i%7],x,y,12+i%7,i%3?'#572035':'#a42a3b');
    }
    c.fillStyle='#b6444c'; c.fillRect(96,337,768,2);
    drawPlayer(c,{animation:{name:'idle',frame:Math.floor(t*7)%8}},306,337,84,save.dash);
    sprite(c,won?7:Math.floor(t*6)%4,632,337,232,-1,won ? .74 : 1);
    text(c,won && page===2?'CATATAN PINGGIR':'THE ERRATUM',480,375,27,red,true);
    text(c,lines[page],480,421,23,ivory,true);
    if(page<2) text(c,'Lewati',100,486,17,gold);
    text(c,['◆ ◇ ◇','◇ ◆ ◇','◇ ◇ ◆'][page],480,486,16,red);
    text(c,page<2?'Lanjut  ↵':won?'Kembali  ↵':'Duel  ↵',837,486,18,gold);
  }
  return { draw,next,skip:finish,get line(){return lines[page];},get last(){return page===2;},finalLabel:won?'Kembali':'Duel' };
}
