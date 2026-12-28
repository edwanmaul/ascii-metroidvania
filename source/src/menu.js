import { volume, adjust, setPlaying } from './audio.js';
import { makeCover } from './cover.js';
import { drawPlayer } from './inquisitor.js';
import { resetInput } from './input.js';

import { createErratumScene } from './wraith.js';
import { createVision } from './cathedral.js';
import { createOpening } from './opening.js';
import { text, frame, gold, ivory, mint, ink } from './ornaments.js';

export function initMenu(s, canvas, newGame, controls) {
  const cover=makeCover();
  let selected=0, options=[], origin='title', started=false;
  let opening, vision;
  const saved=!!(s.save.copy || s.save.freed || Object.keys(s.save.notes).length || s.save.bench || s.save.dash || s.save.bossDead);
  function open(page, scene) {
    controls?.reset();
    resetInput();
    s.menu=page;
    setPlaying(!page || page==='audio', page==='opening');
    s.map=page==='map'||page==='book';
    document.body.classList.toggle('reading',!!page);
    canvas.style.cursor='';
    selected=0;
    options=[];
    if(page==='title'||page==='pause') origin=page;
    if(page==='title'){
      if(saved||started) options.push(['Lanjutkan',play]);
      options.push(['Mulai baru',()=>saved||started?open('confirm'):begin()]);
    }
    if(page==='pause') options.push(['Lanjutkan',play],['Peta Kitab',()=>open('map')]);
    if(page==='pause'||page==='title') options.push(['Panduan',()=>open('help')]);
    if(page==='pause'||page==='title') options.push(['Audio',()=>open('audio')]);
    if(page==='audio') options.push(['Musik',()=>adjust('music')],['Efek',()=>adjust('sfx')],['Kembali',()=>open(origin)]);
    if(page==='pause') options.push(['Menu utama',()=>open('title')]);
    if(page==='vision'){
      vision=scene ? createErratumScene(scene==='victory',s.save,play) : createVision(s.save,play);
      options.push(['Lanjut',vision.next],['Lewati',vision.skip]);
    }
    if(page==='map') options.push(['Buka Kitab',()=>open('book')]);
    if(page==='book') options.push(['Lihat peta',()=>open('map')]);
    if(page==='confirm') options.push(['Batal',()=>open('title')],['Mulai baru',begin]);
    if(page==='help') options.push(['Kembali',()=>open(origin)]);
    controls?.update(page,options,page==='vision'?vision:opening,play,volume);
  }
  function begin(){
    opening=createOpening(line=>{newGame(line);play();},()=>open('title'));
    open('opening');
  }
  function play(){ started=true;open(null); }
  function back(){
    if(s.menu==='title') return;
    if(s.menu==='help'||s.menu==='confirm'||s.menu==='audio') open(origin);
    else if(s.menu) play();
    else open('pause');
  }
  open('title');
  addEventListener('keydown',e=>{
    if(!s.menu && !['Escape','KeyM','Tab'].includes(e.code))return;
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.repeat)return;
    if(s.menu==='opening')return opening.key(e.key);
    if(e.code==='Escape')return back();
    if(s.menu==='vision'){
      if(['Enter','Space'].includes(e.code)) vision.next();
      return;
    }
    if(['Tab','KeyM'].includes(e.code)&&(!s.menu||s.map||s.menu==='pause'))
      return s.map?play():open('map');
    if(s.map){
      if(['Enter','KeyK','Space'].includes(e.code)) options[0][1]();
      return;
    }
    if(s.menu==='audio' && selected<2 && ['ArrowLeft','ArrowRight'].includes(e.code))
      return adjust(selected===0?'music':'sfx',e.code==='ArrowLeft'?-1:1);
    if(['ArrowUp','KeyW'].includes(e.code))selected=(selected+options.length-1)%options.length;
    if(['ArrowDown','KeyS','Tab'].includes(e.code))selected=(selected+1)%options.length;
    if(['Enter','Space'].includes(e.code))options[selected]?.[1]();
  },true);

  function button(i) {
    const title=s.menu==='title';
    const y={title:options.length===4?241:274,pause:188,audio:186,confirm:285,help:429}[s.menu];
    return [title?101:338,y+i*(title && options.length===4?49:55),284,title && options.length===4?41:46];
  }
  function hit(e) {
    const r=canvas.getBoundingClientRect();
    const x=(e.clientX-r.left)*960/r.width,y=(e.clientY-r.top)*540/r.height;
    if(x<0||y<0||x>960||y>540)return;
    if(s.menu==='opening')return opening.hit(x,y);
    if(s.map){
      if(y<30 || y>90)return;
      if(x>=795 && x<=930)return play;
      if(x>=610 && x<795)return options[0][1];
      return;
    }
    if(s.menu==='vision') return y>465 && x<190 ? vision.skip : vision.next;
    if(!s.menu) {
      if (!s.touch && y >= 17 && y <= 57) {
        if (x >= 791 && x <= 878) return () => open('map');
        if (x >= 888 && x <= 941) return () => open('pause');
      }
      return;
    }
    for(let i=0;i<options.length;i++){
      const [u,v,w,h]=button(i);
      if(x>=u&&x<=u+w&&y>=v&&y<=v+h){
        selected=i;
        if(s.menu==='audio' && i<2) return ()=>adjust(i===0?'music':'sfx',x<u+w/2?-1:1);
        return options[i][1];
      }
    }
  }
  canvas.addEventListener('pointermove',e=>{canvas.style.cursor=hit(e)?'pointer':'';});
  canvas.addEventListener('pointerdown',e=>{if(e.button===0)hit(e)?.();});
  return {
    open,
    draw(c,now) {
      const page=s.menu;
      controls?.update(page,options,page==='vision'?vision:opening,play,volume);
      c.save();
      c.scale(c.canvas.width/960,c.canvas.height/540);
      if(page==='vision'){vision.draw(c,now);c.restore();return;}
      if(page==='opening'){opening.draw(c,now);c.restore();return;}
      if(page==='title'){
        c.imageSmoothingEnabled=false;
        c.drawImage(cover,0,0,960,540);
        for(let i=0;i<46;i++){
          const y=445-((now*.022+i*73)%375);
          text(c,'+.%#*'[i%5],480+i*137%439+Math.sin(y/32)*6,y,10,i%4?'#ffda8caa':mint);
        }
        drawPlayer(c,{animation:{name:'idle',frame:Math.floor(now/154)%8,left:true}},690,422,114);
        frame(c,19,19,922,502);
        text(c,'─────  ◆  ─────',243,78,18,gold);
        c.shadowColor='#6c2032'; c.shadowOffsetY=4;
        text(c,'INQUISITOR',243,131,65,ivory,true);
        text(c,'S Y N T A X',243,209,52,gold,true);
        c.shadowOffsetY=0;
        text(c,'—  O F   T H E  —',243,170,14,ivory);
        if (!s.touch) text(c,'↑ ↓  Pilih     Enter  Buka',243,445,14,gold);
        text(c,'Dunia ini ditulis, bukan diciptakan.',243,473,15,'#d2b5ac');
      } else {
        c.fillStyle='#0b0919';c.fillRect(0,0,960,540);
        c.fillStyle=ink;c.fillRect(171,42,618,456);
        frame(c,171,42,618,456);
        const titles={audio:'Audio',help:'Panduan Penyalin',confirm:'Salinan Baru',pause:'Jeda'};
        text(c,titles[page],480,100,39,gold,true);
        if(page==='pause')text(c,s.room.name,480,145,18,mint);
        if(page==='audio'){
          text(c,'Atur volume dengan ← → atau ketuk sisi tombol.',480,390,15,mint);
          text(c,'0% untuk membisukan suara',480,418,14,ivory);
        }
        if(page==='confirm'){
          text(c,'Progres saat ini dan simpanan terakhir',480,183,19);
          text(c,'akan diganti setelah prolog. Mulai lagi?',480,213,19);
        }
        if(page==='help'){
          const keys=s.touch?['Stik','Lompat','Serang','Tangkis','↓ + Lompat','Dash','↑ di bangku','Peta / II']:
            ['A D / ← →','W / Spasi','S + arah','E / Q','↓ + W','Shift / C','↑ di bangku','M / Esc'];
          ['Bergerak',s.touch ? 'Ketuk atau geser stik penuh ↑' : 'Lompat, tahan untuk naik','Tebas ke arah pilihan','Tangkis sebelum terkena','Hujam atau turun','Dash setelah dapat di altar','Pulih dan simpan','Peta dan jeda'].forEach((label,i)=>{
            text(c,keys[i],305,155+32*i,16,mint);
            text(c,label,570,155+32*i,16);
          });
        }
      }
      options.forEach(([label],i)=>{
        const [x,y,w,h]=button(i),active=i===selected;
        c.fillStyle=active?'#712338':'#191427';c.fillRect(x,y,w,h);
        if(active)frame(c,x,y,w,h);
        else {c.strokeStyle='#61404a';c.strokeRect(x+.5,y+.5,w,h);}
        if(page==='audio' && i<2) label += '  '+volume[i===0?'music':'sfx']+'%';
        text(c,label.toUpperCase(),x+w/2,y+h/2+1,18,active?ivory:'#d0b8a6');
        if(page==='audio' && i<2){
          text(c,'−',x+24,y+h/2,21,gold);
          text(c,'+',x+w-24,y+h/2,21,gold);
        } else if(active)for(const side of [-1,1])text(c,'◆',x+w/2+side*116,y+h/2,15,gold);
      });
      c.restore();
    }
  };
}
