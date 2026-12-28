// A low-resolution frontispiece, drawn once and enlarged with nearest-neighbour sampling.
export function makeCover() {
  const cv = document.createElement('canvas');
  cv.width = 480; cv.height = 270;
  const c = cv.getContext('2d');
  let seed = 37;
  const rand = n => (seed = seed * 16807 % 2147483647) % n;
  const rect = (x,y,w,h,color) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x),Math.round(y),w,h);
  };
  const ink = '#0b0919', bronze = '#956143', gold = '#fac681';
  const sky = c.createRadialGradient(345,114,12,345,114,187);
  sky.addColorStop(0,'#ffab67');
  sky.addColorStop(.38,'#bc4456');
  sky.addColorStop(.69,'#422044');
  sky.addColorStop(1,ink);
  rect(0,0,480,270,sky);
  for(let i=0;i<460;i++) rect(rand(480),rand(210),1,1,rand(3)?'#f5997766':gold);
  const cx=345, cy=104;
  for(let j=-56;j<=56;j++){
    const w=Math.round(Math.sqrt(56**2-j*j));
    rect(cx-w,cy+j,w*2,1,j<-18?'#fff2bc':j<19?'#ffdc92':'#ffb674');
  }
  for(let i=0;i<1080;i++){
    const a=i*Math.PI/540;
    for(const r of [61,65,81]){
      if(r===81 && i%12) continue;
      rect(cx+Math.cos(a)*r,cy+Math.sin(a)*r,1,1,gold);
    }
    if(i%30===0) for(let r=69;r<(i%90?75:87);r++)
      rect(cx+Math.cos(a)*r,cy+Math.sin(a)*r,1,1,gold);
  }
  for(let i=0;i<135;i++)rect(210+rand(255),77+rand(108),5+rand(55),1+rand(3),'#8a2c481f');
  function tower(x,y,w,color) {
    rect(x-w,y,w*2,230-y,color);
    for(let j=0;j<w*3;j++){
      const d=Math.floor(j/3);
      rect(x-d,y-w*3+j,2*d+1,1,color);
    }
    rect(x,y-3*w-6,1,10,color);
    rect(x-2,y-3*w-3,5,1,color);
    rect(x-w-1,y,w*2+2,2,color);
    for(let k=0;k<4;k++)for(let u=-w+2;u<w-1;u+=3)
      if(rand(4))rect(x+u,y+5+9*k,1,rand(4)+2,rand(3)?'#b05252':gold);
  }
  for(let j=0;j<3;j++){
    for(let x=173;x<480;x+=7+rand(14))
      tower(x,143+30*j+rand(38),3+rand(7),['#8b3751','#50203e','#251531'][j]);
  }
  for(const s of [-1,1]){
    tower(cx+s*88,110,10,'#29152c');
    tower(cx+s*101,140,7,'#190e23');
    for(let x=0;x<116;x++){
      const top=4+Math.round(95*(1-Math.sqrt(1-(x/116)**2)));
      rect(cx+s*x,0,1,top,ink);
      rect(cx+s*x,top,1,1,bronze);
      if(x%8===0)rect(cx+s*x,top+4,1,2,gold);
    }
    for(let k=0;k<3;k++){
      const x=cx+s*(86+k*13), y=35+rand(60);
      for(let j=0;j<y;j+=4){
        rect(x-1,j,3,4,ink);
        rect(x,j+1,1,2,bronze);
      }
      rect(x-3,y,7,11,ink); rect(x-1,y+2,3,6,gold);
    }
    for(let k=0;k<13;k++)rect(cx+s*(116+k),0,1,240,k%6?ink:'#382034');
  }
  // Gilded steps and votive candles.
  for(let j=0;j<5;j++){
    const w=63+j*11, y=211+j*8;
    rect(cx-w,y,2*w,12,'#191126');
    rect(cx-w,y,2*w,1,j===0?gold:bronze);
    for(let k=0;k<24;k++)rect(cx-w+rand(2*w),y+rand(5),rand(9),1,'#673248');
  }
  for(const x of [286,291,298,393,404,409]){
    const y=211-6-rand(12);
    rect(x,y,3,211-y,'#e69158');rect(x+2,y,1,211-y,'#833d43');
    rect(x+1,y-5,1,5,'#fff3be');rect(x,y-3,3,2,gold);
  }
  rect(0,251,480,19,ink);
  const fade=c.createLinearGradient(140,0,302,0);
  fade.addColorStop(0,ink);fade.addColorStop(.38,'#0b0919ef');fade.addColorStop(1,'#0b091900');
  rect(0,0,480,270,fade);
  return cv;
}
