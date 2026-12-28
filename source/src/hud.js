import { gold, mint, ivory, ink, frame, text } from './ornaments.js';
import { manuscriptMap, notes } from './manuscript.js';
import { prisonMap } from './prologue.js';
import { P } from './config.js';
import { duelHP, moveNames } from './erratum.js';
import { KINDS } from './enemy.js';

function panel(c,x,y,w,h) {
  c.fillStyle='#0e0c1df5';
  c.fillRect(x,y,w,h);
  frame(c,x,y,w,h);
}

export function status(c,s) {
  c.save();
  c.scale(c.canvas.width/960,c.canvas.height/540);
  panel(c,19,17,162,40);
  for(let i=0;i<P.maxHp;i++){
    const x=40+i*30, full=i<s.player.hp;
    for(let row=0;row<12;row++){
      const w=[1,2,2,3,4,5,5,6,6,5,4,2][row];
      c.fillStyle=full?gold:'#70617e';
      c.fillRect(x-w*2,24+2*row,w*4,2);
      if(w>1&&row!==11){
        c.fillStyle=full?(row<8?'#ef3852':'#a11941'):'#291b36';
        c.fillRect(x-w*2+2,24+2*row,w*4-4,2);
      }
    }
    if(full){c.fillStyle='#fff2cf';c.fillRect(x-4,34,3,5);}
  }
  // A temporary refill gauge leaves the playfield clear while the ability is ready.
  const gauges = [
    ['TANGKIS', s.player.parryCd, P.parryCooldown, mint],
    ['DASH', s.player.dashCd, P.dashCooldown, gold],
  ];
  panel(c,19,61,162,26);
  text(c,'[FRG]',60,75,16,mint);
  text(c,s.save.dash?'[CUR]':'[···]',140,75,16,s.save.dash?gold:'#978097');
  if(s.unsaved) text(c,'Gagal menyimpan',100,161,15,'#ff7686');
  if(s.whisper && !(s.msg?.t > 0) && !s.cellLocked){
    const {line,t}=s.whisper;
    c.save();
    c.globalAlpha=Math.min(1,t/42,(300-t)/12);
    panel(c,192,86,576,44);
    text(c,line.slice(0,Math.floor((300-t)*.8)),480,109,18,ivory);
    c.restore();
  }
  let y = 103;
  for (const [label, remaining, total, color] of gauges) {
    if (!remaining) continue;
    c.fillStyle = ink;
    c.fillRect(19, y - 11, 162, 22);
    text(c, label, 57, y, 13, color);
    c.fillStyle = '#46304a';
    c.fillRect(94, y - 3, 79, 6);
    c.fillStyle = color;
    c.fillRect(94, y - 3, 79 * (1 - remaining / total), 6);
    y += 24;
  }
  if(!s.touch){
    panel(c,791,17,87,40);text(c,'M PETA',835,38,15,gold);
    panel(c,888,17,53,40);text(c,'II',915,38,20,ivory);
  }
  if(s.rival){
    panel(c,313,18,334,50);
    text(c,'◆  THE ERRATUM  ◆',480,35,18,'#ff8590',true);
    if(s.rival.memory.length){
      const queue=s.rival.memory.map(m=>moveNames[m]).join(' › ');
      panel(c,313,71,334,25);
      text(c,'SALINAN  '+queue,480,84,14,gold);
    }
    for(let i=0;i<duelHP;i++){
      c.fillStyle=i<s.rival.hp?'#ef4356':'#502039';
      c.fillRect(330+i*30,51,27,8);
    }
  }
  const boss=s.boss;
  if(boss && boss.state!=='sleep' && !boss.dead){
    const w=s.touch?310:436;
    panel(c,480-w/2,478,w,45);
    text(c,'◇  PENJAGA GEMA  ◇',480,493,15,gold);
    const step=(w-24)/KINDS.boss.hp;
    for(let i=0;i<KINDS.boss.hp;i++){
      c.fillStyle=i<boss.hp?'#ef4856':'#422339';
      c.fillRect(492-w/2+i*step,506,step-1,8);
    }
  }
  c.restore();
}

function journal(c,s) {
  text(c,'Kitab Larangan',320,60,34,gold,true);
  const laws = [
    ['FRG','Apa yang tertulis tak dapat dipatahkan.',s.save.freed || !s.save.copy],
    ['CUR','Setiap langkah harus terukur.',s.save.dash],
    ['GEMA','Tak seorang pun boleh membungkam Penjaga.',s.save.bossDead],
    ['IV',s.save.doctrine?'Kitab tak pernah salah.':'···',s.save.doctrine],
  ];
  laws.forEach(([word,line,broken],i)=>{
    const y=100+i*32;
    text(c,broken?word:'···',111,y,18,broken?mint:gold);
    text(c,line,447,y,19,broken?'#c5ac98':ivory);
    if(broken){
      c.fillStyle='#e04963';
      const width=c.measureText(line).width+14;
      if(i===3) c.fillRect(447-c.measureText(line).width/2+c.measureText('Kitab ').width,y,35,2);
      else c.fillRect(447-width/2,y,width,2);
    }
    text(c,i===3?(broken?'TERUNGKAP':'TERSEGEL'):(broken?'DILANGGAR':'BERLAKU'),815,y,16,broken?mint:gold);
  });
  if(s.save.erratumDefeated) text(c,'@  The Erratum · satu baris untukku',480,497,15,'#ff8590');
  const count=notes.filter(n=>s.save.notes[n.id]).length;
  text(c,'◆   CATATAN PINGGIR   '+count+' / '+notes.length+'   ◆',480,239,19,gold);
  notes.forEach((note,i)=>{
    const y=281+i*32, found=s.save.notes[note.id];
    text(c,'§ '+String(i+1).padStart(2,'0'),102,y,17,found?mint:'#8b7280');
    text(c,found?note.line:'·  ·  ·',498,y,19,found?ivory:'#8b7280');
  });
}

export function atlas(c,s) {
  c.save();
  c.scale(c.canvas.width/960,c.canvas.height/540);
  c.fillStyle='#0b0919';c.fillRect(0,0,960,540);
  frame(c,18,18,924,504);
  const book=s.menu==='book';
  panel(c,630,39,158,40);
  text(c,(book?'PETA':'KITAB')+(s.touch?'':'  [K]'),709,60,17,mint);
  panel(c,808,39,108,40);text(c,'TUTUP ×',862,60,17);
  if(book){journal(c,s); c.restore(); return;}
  text(c,'Peta Kitab',435,60,38,gold,true);
  text(c,s.room.name.toUpperCase(),480,97,16,mint);
  text(c,Object.keys(s.save.visited).length+' / '+s.rooms.length+' AREA',109,60,16,gold);
  for(let x=44;x<925;x+=18)for(let y=123;y<417;y+=18){
    c.fillStyle='#382639';c.fillRect(x,y,2,2);
  }
  const visible=s.rooms.filter(r=>s.save.visited[r.id]);
  const rooms=visible.map(r=>{
    const map=manuscriptMap(r,s.save);
    const lines=(r===s.room && s.cellLocked ? prisonMap(map) : map).split('\n');
    return {...r,lines,w:Math.max(...lines.map(l=>l.length)),h:lines.length};
  });
  const width=Math.max(...rooms.map(r=>r.x+r.w)),height=Math.max(...rooms.map(r=>r.y+r.h));
  const k=Math.min(14,840/width,282/height);
  const ox=480-width*k/2,oy=265-height*k/2;
  for(const r of rooms){
    const x=ox+r.x*k,y=oy+r.y*k,here=r.id===s.room.id;
    const color=here?mint:'#b28a68';
    c.fillStyle=here?'#133333':'#251b30';
    c.fillRect(x,y,r.w*k,r.h*k);
    r.lines.forEach((line,j)=>[...line].forEach((ch,i)=>{
      const u=x+i*k,v=y+j*k;
      if('#=^X'.includes(ch)){
        c.fillStyle=ch==='X'?gold:ch==='^'?'#fa5672':here?'#43867b':'#765065';
        c.fillRect(u,v,k+.3,ch==='='?k*.4:k+.3);
      }
      if(ch==='S'||ch==='B'&&!s.save.bossDead||ch==='D'&&!s.save.dash){
        const a=u+k/2,b=v+k/2;
        c.fillStyle=ink;c.fillRect(a-8,b-9,16,18);
        text(c,ch==='B'?'!':ch,a,b,16,ch==='B'?'#ff6473':gold);
      }
    }));
    c.strokeStyle=color;c.strokeRect(x,y,r.w*k,r.h*k);
    const label=r.name;
    c.font='bold 14px monospace';
    const w=Math.min(r.w*k-4,c.measureText(label).width+12);
    const a=x+r.w*k/2,b=y+Math.min(22,r.h*k*.14);
    c.fillStyle=ink;c.fillRect(a-w/2,b-10,w,20);
    c.fillStyle=color;c.fillText(label,a,b,w-6);
  }
  const p=s.player;
  const x=ox+(s.room.x+p.x+p.w/2)*k,y=oy+(s.room.y+p.y+p.h/2)*k;
  c.shadowColor=ink;c.shadowBlur=5;text(c,'◆',x,y,22,mint);c.shadowBlur=0;
  text(c,'◆ Kamu',157,448,16,mint);
  text(c,'S Bangku',355,448,16,gold);
  text(c,'D Altar CUR',571,448,16,gold);
  text(c,'! Penjaga',784,448,16,'#ff7884');
  text(c,s.save.dash?'CUR · Dash telah diperoleh':'Cari CUR di Katedral Iluminasi',480,489,16,ivory);
  c.restore();
}
