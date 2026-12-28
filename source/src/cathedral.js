import cathedral from '../../assets/cathedral/cathedral.jpg';
import entity from '../../assets/cathedral/title.jpg';
import { frame, text, gold, ivory, mint, ink } from './ornaments.js';
import { muralX, meltProgress, testimony } from './doctrine.js';
import { sound } from './audio.js';

const crimson = '#ff5566';
const glass = new Image(), angel = new Image();
glass.src = cathedral;
angel.src = entity;

// Cache only the nave above the painted ledges. Solid platforms come from the level.
export function paintNave(c, w, h) {
  if (!glass.naturalWidth) return;
  c.save();
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.drawImage(glass,0,0,w,h);
  c.fillStyle = '#42143642';
  c.fillRect(0,0,w,h);
  c.restore();
}

// Exclude the source title and menu. Keep an illuminated pixel miniature
// underneath a sparse screen of actual characters sampled from its highlights.
let plate;
export const cathedralReady = Promise.all([glass.decode(),angel.decode()]).then(()=>{
  const small = document.createElement('canvas');
  small.width=400; small.height=128;
  const sc=small.getContext('2d');
  sc.imageSmoothingQuality='high';
  sc.drawImage(angel,0,0,400,128);
  const pixels=sc.getImageData(0,0,400,128).data;
  plate=document.createElement('canvas');
  plate.width=960; plate.height=320;
  const c=plate.getContext('2d');
  c.imageSmoothingEnabled=false;
  c.drawImage(small,0,0,960,320);
  c.font='bold 8px monospace';
  for(let y=0;y<128;y+=3) for(let x=0;x<400;x+=3){
    const i=(y*400+x)*4;
    if(pixels[i]<65 || (x*7+y*13)%11>4) continue;
    c.fillStyle=pixels[i+1]>105?'#ffe9bd99':'#ff423d9a';
    c.fillText('@%#/:+'[(x/3+2*y/3)%6],x*2.4,y*2.5);
  }
}).catch(()=>{ /* Original procedural windows and lettering remain playable. */ });

function doctrine(c,age) {
  // Only TAK runs off the stone. Close the gap as the new sentence settles.
  const close=meltProgress(age-.58,2);
  text(c,'KITAB',-110+26*close,0,21,gold);
  text(c,'PERNAH SALAH',64-26*close,0,21,gold);
  for(let i=0;i<3;i++){
    const t=meltProgress(age,i),x=-60+i*14;
    if(t===1) continue;
    c.save();
    c.globalAlpha=1-t**4;
    const y=66*t*t;
    c.fillStyle='#a5163c';
    c.fillRect(x-2,0,4,y);
    c.fillRect(x+4,y*.45,2,y*.38);
    text(c,t>.68?'@':'TAK'[i],x,y,22,t?crimson:ivory);
    c.restore();
  }
}

export function drawDoctrine(c,s,unit,cx,cy){
  c.save();
  c.translate((muralX-cx)*unit,(7.55-cy)*unit);
  c.scale(unit/40,unit/40);
  c.fillStyle='#140e21f5'; c.fillRect(-157,-43,314,86);
  frame(c,-157,-43,314,86);
  text(c,'◆   H U K U M   I V   ◆',0,-21,13,crimson);
  c.translate(0,10);
  doctrine(c,s.doctrineAge);
  c.restore();
}

export function createVision(save,finish) {
  const lines=testimony(save);
  let page=0, start=null;
  sound('page');
  function next(){
    if(page+1===lines.length) return finish();
    page++;
    start=null;
    sound(page===1?'stain':'whisper');
  }
  function draw(c,now) {
    start ??= now;
    const t=(now-start)/1000;
    c.fillStyle=ink; c.fillRect(0,0,960,540);
    c.save();
    c.beginPath(); c.rect(28,72,904,310); c.clip();
    c.imageSmoothingEnabled=false;
    if(plate) c.drawImage(plate,0,68);
    c.fillStyle=page?'#170a2040':'#170a2099';
    c.fillRect(0,68,960,320);
    for(let i=0;i<92;i++){
      const x=35+(i*317)%887;
      const y=70+((i*67+t*(14+i%24))%320);
      c.globalAlpha=.28+.22*Math.sin(t*3+i);
      text(c,'@/+#%:'[i%6],x,y,10+i%7,i%3?crimson:gold);
    }
    c.restore();
    frame(c,28,72,904,310);
    text(c,'◆   K A T E D R A L   ·   I V   ◆',480,42,17,gold);
    text(c,lines[page][0],480,406,16,mint);
    if(page===0) {
      c.save(); c.translate(480,446); c.scale(1.35,1.35);
      doctrine(c,Math.max(0,t-.65)); c.restore();
    } else text(c,lines[page][1],480,447,23,ivory,true);
    if(page<2) text(c,'Lewati',93,506,18,gold);
    text(c,['◆ ◇ ◇','◇ ◆ ◇','◇ ◇ ◆'][page],480,506,16,crimson);
    text(c,page===2?'Kembali  ↵':'Lanjut  ↵',846,506,18,gold);
  }
  return {
    draw, next, skip:finish,
    get line(){ return lines[page][1]; },
    get last(){ return page===lines.length-1; },
  };
}
