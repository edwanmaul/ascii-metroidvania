export const gold = '#f1bd73', ivory = '#ffeac2', mint = '#86f2b7', ink = '#100d20';
export function text(c,str,x,y,size,color=ivory,serif=false) {
  c.fillStyle = color;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = serif ? 'bold '+size+'px Georgia, serif' : 'bold '+size+'px monospace';
  c.fillText(str,x,y);
}
export function frame(c,x,y,w,h) {
  c.strokeStyle='#9e684a';
  c.lineWidth=1;
  c.strokeRect(x+.5,y+.5,w,h);
  for(const dx of [0,w]) for(const dy of [0,h]){
    const u=x+dx,v=y+dy;
    c.fillStyle=gold;
    c.fillRect(u-3,v-3,7,7);
    c.fillRect(u,v,dx?-22:22,2);
    c.fillRect(u,v,2,dy?-22:22);
    c.fillStyle='#a63045';c.fillRect(u-1,v-1,3,3);
  }
}
