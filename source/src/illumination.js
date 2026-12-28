import { paintNave } from './cathedral.js';
import { RES, VIEW_W, VIEW_H } from './config.js';

// Ink, shadow, distance, light, gilding, walkable edge
export const palettes = {
  arsip: ['#060e1a','#142339','#26505b','#389787','#df8960','#a6ffde'],
  masuk: ['#0b0b20','#241d42','#514279','#aa648a','#e08c56','#ffda88'],
  lumut: ['#091722','#133338','#266468','#76b49a','#c08446','#b6f792'],
  sumur: ['#080d23','#122145','#24568a','#45bbd1','#7a97db','#abfaff'],
  kuil: ['#190f29','#472048','#974364','#f48b56','#e9a04a','#fff1a1'],
  jurang: ['#100d27','#272056','#5a4191','#d08ece','#9571ee','#fbd1ff'],
  arena: ['#1e0b1c','#45152b','#882239','#d84639','#e47a37','#ffdc84'],
};

export function illuminate(lv, par, near) {
  const id = lv.room.id;
  const [ink, shade, stone, glow, gold, ivory] = palettes[id];
  const cv = document.createElement('canvas');
  const W = cv.width = Math.ceil((lv.w * par + VIEW_W * (1 - par)) * RES) + 4;
  const H = cv.height = Math.ceil((lv.h * par + VIEW_H * (1 - par)) * RES) + 4;
  const c = cv.getContext('2d');
  let seed = 513;
  const rand = n => (seed = seed * 16807 % 2147483647) % n;
  const rect = (x,y,w,h,color) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x),Math.round(y),w,h);
  };
  function path(color, points, fill = false) {
    c.beginPath();
    for (const [x,y] of points) c.lineTo(x+.5,y+.5);
    c.strokeStyle = c.fillStyle = color;
    if (fill) c.fill(); else c.stroke();
  }
  function disk(x,y,r,color,fill = false) {
    c.beginPath();
    c.arc(x,y,r,0,Math.PI*2);
    c.strokeStyle = c.fillStyle = color;
    if (fill) c.fill(); else c.stroke();
  }
  function halo(x,y,r,color) {
    const g = c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color); g.addColorStop(1,color+'00');
    rect(x-r,y-r,2*r,2*r,g);
  }
  function seal(x,y,r,n) {
    disk(x,y,r,gold); disk(x,y,r-3,stone);
    for (let j=0;j<n;j++) {
      const a = j*2*Math.PI/n, u=Math.cos(a), v=Math.sin(a);
      disk(x+u*r*.53,y+v*r*.53,r*.35,gold);
      path(ivory,[[x+u*(r-2),y+v*(r-2)],[x+u*(r+3),y+v*(r+3)]]);
    }
    disk(x,y,r*.29,shade,true); disk(x,y,r*.29,ivory);
    path(gemColor,[[x,y-6],[x+3,y],[x,y+6],[x-3,y]],true);
  }
  const gemColor = id === 'arena' ? '#fc4a31' : '#83ffb7';
  function arch(x,y,r,color) {
    c.beginPath(); c.moveTo(x-r,H); c.lineTo(x-r,y+r*1.5);
    c.quadraticCurveTo(x-r,y+r*.7,x,y);
    c.quadraticCurveTo(x+r,y+r*.7,x+r,y+r*1.5);
    c.lineTo(x+r,H); c.fillStyle=color; c.fill();
  }
  function chain(x,len) {
    for(let y=0;y<len;y+=5) {
      rect(x-1,y,3,4,ink); rect(x,y+1,1,2,stone); rect(x,y+3,1,3,ink);
    }
  }
  function city(inverted) {
    c.save();
    if(inverted) { c.translate(0,H); c.scale(1,-1); }
    for(let layer=0;layer<2;layer++) {
      const color = layer ? ink : shade;
      for(let x=-4;x<W;x+=6+rand(12)){
        const y=H-24-rand(45)+layer*18, w=4+rand(9);
        rect(x,y,w,H,color); rect(x-1,y, w+2,2,color);
        path(color,[[x,y],[x+w/2,y-8-rand(21)],[x+w,y]],true);
        for(let j=4;j<24;j+=6) if(rand(3)) rect(x+2,y+j,1,3,rand(4)?stone:gold);
      }
    }
    c.restore();
  }
  function page(x,y,w,h) {
    rect(x,y,w,h,stone); rect(x,y,w,1,gold);
    for(let j=3;j<h-2;j+=3) rect(x+2,y+j,w-4-rand(4),1,shade);
  }
  const runes = [];
  if(!near) {
    const sky=c.createLinearGradient(0,0,0,H);
    sky.addColorStop(0,ink); sky.addColorStop(.56,stone); sky.addColorStop(1,shade);
    rect(0,0,W,H,sky);
    const x=W>>1;
    halo(x,65,90,glow);
    for(let j=0;j<230;j++) rect(rand(W),rand(H),1,1,rand(3)?stone:ivory);
    if(id==='jurang'){
      disk(x,75,32,glow,true); disk(x+7,68,29,shade,true);
      disk(x,75,37,gold);
      city(true); city(false);
      for(let j=0;j<18;j++)page(rand(W),55+rand(48),8+rand(6),10);
    } else if(id==='sumur'){
      for(let j=0;j<60;j++)rect(rand(W),rand(H),1,15+rand(76),rand(2)?shade:stone);
      for(let y=34;y<H;y+=78) {
        halo(120,y+20,62,glow);
        for(const x of [37,200])chain(x,y);
        // Suspended bronze bells
        const x=120;
        rect(x-2,y-42,4,45,shade);
        disk(x,y+29,5,gold,true);
        for(let j=0;j<3;j++)path([shade,stone,shade][j],[[x-26+j*3,y+26-j*3],[x-16+j*2,y+16],[x-12+j*2,y-4],[x,y-10],[x+12-j*2,y-4],[x+16-j*2,y+16],[x+26-j*3,y+26-j*3]],true);
        rect(x-26,y+24,52,2,gold); disk(x,y+8,6,gold);
      }
    } else if(id==='lumut'||id==='arsip'){
      for(let y=8;y<H;y+=21) {
        for(let x=0;x<W;x+=5){
          const h=8+rand(11);
          rect(x,y-h,4,h,[shade,stone,ink,'#613342'][rand(4)]);
          rect(x,y-h+2,4,1,gold);
        }
        rect(0,y,W,3,ink);
      }
      for(let x=54;x<W;x+=106){
        arch(x,17,30,ink); arch(x,21,27,glow);
        for(let j=-2;j<=2;j++) rect(x+j*9,45+Math.abs(j)*2,2,100,stone);
        seal(x,54,19,6);
      }
    } else if(id==='masuk'){
      city(false);
      for(let x=47;x<W;x+=94){
        halo(x,62,47,glow);
        arch(x,20,30,ink); arch(x,24,27,stone); arch(x,27,25,shade);
        for(let j=-3;j<=3;j++){
          const y=29+Math.abs(j)*7;
          rect(x+j*7-2,y+4,5,105,glow);
          rect(x+j*7-2,y+4,1,105,gold);
        }
        rect(x-24,72,49,4,ink); rect(x-24,96,49,4,ink);
        seal(x,52,13,4);
      }
    } else if(id==='kuil'){
      for(let j=-2;j<=2;j++){
        const u=x+j*56;
        arch(u,7,29,ink); arch(u,11,26,gold); arch(u,13,24,shade);
        for(let k=-2;k<=2;k++){
          const v=u+k*9,y=25+Math.abs(k)*10;
          rect(v-3,y,7,90,[glow,'#6588a7',gold][Math.abs(k)]);
          for(let l=y;l<112;l+=16)path(shade,[[v-4,l],[v,l+8],[v+4,l],[v,l-8],[v-4,l]]);
        }
      }
      disk(x,55,40,shade,true); seal(x,55,39,12); seal(x,55,23,8);
      paintNave(c,W,H);
    } else if(id==='arena'){
      disk(x,64,44,ink,true); seal(x,64,42,12);
      // Open folio with a torn central binding
      for(const s of [-1,1]){
        c.save();c.translate(x,0);c.scale(s,1);
        for(let j=3;j>=0;j--)path(j%2?gold:stone,[[1,58+j*2],[27,44+j*2],[62,42+j*2],[70,85+j*2],[31,89+j*2],[1,102+j*2]],true);
        for(let j=0;j<10;j++)path(shade,[[6,60+j*4],[30,49+j*4],[54+rand(7),47+j*4]]);
        c.restore();
      }
      path(ink,[[x,68],[x+18,20],[x+28,9],[x+25,32]],true);
      path(gold,[[x,68],[x+28,9]]);
    }
    const shadow=c.createLinearGradient(0,H-74,0,H);
    shadow.addColorStop(0,ink+'00');shadow.addColorStop(1,ink);
    rect(0,H-74,W,74,shadow);
    // Keep the manuscript behind the brighter gameplay silhouettes.
    rect(0,0,W,H,ink+'55');
    const vignette = c.createLinearGradient(0,0,0,H);
    vignette.addColorStop(0,ink+'99');
    vignette.addColorStop(.45,ink+'00');
    vignette.addColorStop(1,ink+'80');
    rect(0,0,W,H,vignette);
  } else {
    const span = id==='sumur'?165: id==='arena'?246:108;
    for(let x=Math.floor(W/2-span*1.5);x<W+span;x+=span) {
      if(id==='jurang') {
        chain(x,41); chain(x+6,33);
        continue;
      }
      rect(x-6,0,13,H,ink); rect(x-3,0,2,H,shade); rect(x+5,0,1,H,stone);
      for(let j=35;j<H;j+=72){
        rect(x-9,j,19,6,ink);rect(x-8,j,17,1,stone); rect(x-6,j+4,13,1,stone);
        if(id==='masuk'||id==='arena'){
          chain(x+13,j+14);
          rect(x+10,j+14,7,11,ink);rect(x+12,j+16,3,6,ivory);
          halo(x+13,j+19,12,gold);
        }
      }
      if(id==='kuil'||id==='arena'){
        const j=x+12;
        path('#651c36',[[j,0],[j+16,0],[j+16,75],[j+8,85],[j,75]],true);
        rect(j+2,0,1,74,gold);rect(j+13,0,1,74,gold);disk(j+8,60,5,gold);
      }
      if(id==='lumut'||id==='arsip'){
        for(let k=0;k<12;k++){
          const u=x+rand(45)-22;
          for(let j=0,n=rand(74)+15;j<n;j++){
            const v=u+3*Math.sin(j*.17+k);
            rect(v,j,1,1,ink);
            if(!rand(6))rect(v-1,j,4,2,rand(2)?stone:shade);
          }
        }
      }
    }
    // Exposed green script beneath a ragged fissure in the illumination.
    for (let x = id === 'kuil' ? 106 : 75; x < W; x += 167) {
      const length = 67 + rand(24);
      for (let y = 0; y < length; y++) {
        const u = x + Math.round(0.14*y + 3*Math.sin(y/8) + 2*Math.sin(y/3));
        const w = Math.floor(9*(1-y/length)) + rand(2);
        rect(u-w, y, w*2+1, 1, ink);
        if (rand(3)) rect(u-w, y, 1, 1, '#277563');
        if (y%3 === 0) {
          for (let k = -w+1; k < w; k += 2) {
            if (rand(3)) runes.push({x:u+k, y, ch:'#%&@+/'[rand(6)]});
          }
        }
      }
    }
  }
  return {cv,par,runes};
}
