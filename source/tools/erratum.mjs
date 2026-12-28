// Pixel grid in profile. The origin is at the crown, feet stay on row 64.
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';

const out = fileURLToPath(new URL('../../assets/erratum/erratum.png',import.meta.url));
const w=128,h=96,ax=56,ay=84,cols=4;
const palette = {
  ink:'100e20', night:'211933', coat:'383052', fold:'584670', rim:'89749d',
  wine:'621739', red:'b71d42', fire:'ff3651', peach:'ff9275', light:'fff2be',
  bronze:'a36250', gold:'edb568', ivory:'fff5d8', ash:'b0a4c3', grey:'73688d', white:'fffaff'
};
const colors=Object.fromEntries(Object.entries(palette).map(([k,v])=>[k,parseInt(v+'ff',16)]));
const data=Buffer.alloc(w*h*12*4);

function paint(frame) {
  const image=new Uint32Array(w*h);
  function dot(c,x,y) {
    const i=Math.round(x)+ax,j=Math.round(y)+ay-64;
    if(i<1||i>=w-1||j<1||j>=h-1)throw Error('clipped pose '+frame+' '+x+','+y);
    image[j*w+i]=colors[c];
  }
  function poly(c,...points){
    const xs=points.filter((_,i)=>i%2===0),ys=points.filter((_,i)=>i%2);
    for(let y=Math.ceil(Math.min(...ys));y<Math.max(...ys);y++){
      const cuts=[];
      for(let i=0,j=xs.length-1;i<xs.length;j=i++){
        if((ys[i]>y)!==(ys[j]>y)) cuts.push(xs[i]+(xs[j]-xs[i])*(y-ys[i])/(ys[j]-ys[i]));
      }
      cuts.sort((a,b)=>a-b);
      for(let i=0;i<cuts.length;i+=2)
        for(let x=Math.round(cuts[i]);x<Math.round(cuts[i+1]);x++) dot(c,x,y);
    }
  }
  function line(c,...p){
    for(let i=2;i<p.length;i+=2){
      const x=p[i-2],y=p[i-1],dx=p[i]-x,dy=p[i+1]-y;
      const n=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))));
      for(let j=0;j<=n;j++) dot(c,x+j*dx/n,y+j*dy/n);
    }
  }
  // Head offset, crouch, elbow, sword hand, blade angle, back and front boot, cape lift.
  const poses=[
    [0,1,-6,31,6,39,33,-9,6,0],
    [0,0,-6,30,6,38,30,-9,6,2],
    [0,0,-6,30,6,38,28,-9,6,4],
    [0,1,-6,31,6,39,31,-9,6,2],
    [-4,4,-16,31,-19,23,202,-15,10,3],
    [3,2,-5,24,15,16,-55,-16,11,8],
    [11,8,12,32,27,29,-8,-21,15,15],
    [7,7,5,37,19,41,29,-19,14,9],
    [1,3,-5,32,13,32,-72,-13,8,3],
    [13,9,0,35,-10,39,172,-22,11,17],
    [5,5,0,26,14,29,86,-9,7,19],
    [8,13,1,41,10,48,18,-15,11,-1],
  ];
  const [dx,b,ex,ey,hx,hy,angle,back,front,lift]=poses[frame];
  const waist=Math.floor(dx*.32),belt=34+Math.round(b*.63);
  const local=(x,y)=>(c,...p)=>poly(c,...p.map((n,i)=>n+(i%2?y:x)));
  const body=local(dx,b);
  // Red satin lining between split tails.
  poly('wine',waist-8,belt,waist+5,belt,15,55-lift/2,1,50,-20,58-lift);
  poly('red',waist-5,belt,0,48,-18,56-lift);
  function boot(x,near) {
    const y=frame===10?(near?56:52):64;
    const k=x+(near?3:4);
    poly('ink',waist-6,belt,waist+6,belt,k+4,y-16,x+2,y-5,x+7,y-2,x+7,y,x-4,y,x-3,y-7,k-5,y-16);
    poly(near?'coat':'night',waist-3,belt,waist+4,belt,k+3,y-17,k-2,y-13);
    poly('fold',k-4,y-15,k+3,y-18,k,y-8,x-2,y-5);
    line(near?'gold':'bronze',k-4,y-14,k+2,y-16);
    line('grey',x-1,y-4,x+1,y-4,x+5,y-2);
  }
  boot(back,false);boot(front,true);
  // Outer coat, with two gold stitches following the hem.
  poly('night',waist-7,belt-3,waist+5,belt,waist-3,54,-15,57-lift*.6,-11,51-lift*.6,-29,58-lift,-23,49-lift);
  poly('coat',waist-7,belt-3,waist+1,belt,-12,49-lift*.6,-26,55-lift);
  poly('fold',waist-8,belt,-9,42-lift*.35,-23,51-lift);
  line('gold',waist-7,belt,-14,44-lift*.45,-26,55-lift);
  line('bronze',waist+1,belt+1,-5,49-lift*.35,-13,55-lift*.6);
  poly('coat',waist+2,belt,waist+6,belt,front+8,51,front,47);
  line('gold',waist+6,belt,front+7,50);
  // Far sleeve and open hand.
  body('night',4,19,10,20,16,31,14,37,11,35,10,31,4,27);
  body('fold',8,20,12,22,15,29,11,27);
  body('gold',11,29,16,28,16,30,11,31);
  body('ash',12,35,15,34,16,37,13,40);
  // Fitted breastplate.
  poly('ink',dx-10,b+17,dx+8,b+17,dx+10,b+23,waist+5,belt+2,waist-8,belt+2);
  poly('coat',dx-7,b+18,dx+6,b+19,dx+8,b+23,waist+4,belt,waist-4,belt);
  poly('fold',dx+1,b+20,dx+9,b+21,dx+5,b+26,dx+2,b+26);
  line('gold',dx-5,b+19,dx+2,b+28,waist+4,belt);
  line('bronze',dx+8,b+21,dx+3,b+28);
  poly('bronze',waist-8,belt-1,waist+6,belt-2,waist+6,belt+1,waist-8,belt+2);
  poly('gold',waist,belt,waist+3,belt-3,waist+6,belt,waist+3,belt+2);
  // Wind-tossed scarf.
  body('wine',1,16,-10,16,-23,23-lift*.5,-39,21-lift,-26,27-lift*.8,-32,30-lift,-16,27-lift*.5);
  body('red',-6,17,-22,22-lift*.5,-37,21-lift,-23,26-lift*.7,-16,24-lift*.5);
  body('fire',-6,16,-22,22-lift*.5,-37,21-lift,-23,24-lift*.6);
  // Pearl hair swept behind the bone mask.
  body('grey',10,6,3,0,-6,2,-16,8,-29,6-lift*.3,-19,13,-26,15,-12,16,-3,13,2,19);
  body('ash',8,4,1,0,-7,2,-15,7,-28,6-lift*.3,-19,11,-10,11,-18,15,-6,13);
  body('white',10,5,4,0,-4,0,-15,6,-25,7-lift*.3,-15,9,-5,5,-9,9,0,6);
  body('white',-8,10,-16,14,-11,13);
  body('ink',-1,5,8,3,11,6,10,14,7,18,0,14);
  body('ivory',1,6,8,4,10,6,10,12,7,17,3,14);
  body('ash',1,6,4,8,6,15,2,13);
  body('ink',2,7,8,9,11,7,10,11,6,12);
  body('fire',6,9,10,9,9,11,7,11);
  body('white',1,5,6,3,1,11,-2,14);
  body('gold',-4,10,-1,8,0,12,-3,14);
  body('red',-9,13,1,16,10,16,7,21,2,22,-6,19);
  body('fire',-8,13,1,16,10,16,5,19,-3,17);
  // Sword arm with a rounded pauldron.
  function sleeve(x,y,X,Y,r,col) {
    const a=Math.atan2(Y-y,X-x),u=Math.sin(a)*r,v=-Math.cos(a)*r;
    poly(col,x+u,y+v,X+u,Y+v,X-u,Y-v,x-u,y-v);
  }
  sleeve(dx-6,b+22,ex,ey,4,'ink');
  sleeve(dx-6,b+22,ex,ey,3,'coat');
  sleeve(ex,ey,hx,hy,4,'ink');
  sleeve(ex,ey,hx,hy,3,'fold');
  sleeve(ex,ey,(ex+hx)/2,(ey+hy)/2,3,'night');
  body('night',-12,24,-8,19,-2,19,1,24,-3,28,-10,27);
  body('fold',-11,24,-7,19,-3,19,0,23,-5,22);
  body('gold',-12,24,-6,22,0,23,0,25,-6,24,-11,26);
  // Fountain-pen nib blade with a split tip and glowing red edge.
  const a=angle*Math.PI/180, u=Math.cos(a),v=Math.sin(a);
  const blade=(col,...p)=>poly(col,...p.map((n,i)=>i%2?hy+p[i-1]*v+n*u:hx+n*u-p[i+1]*v));
  blade('bronze',-8,-1,7,-1,7,2,-8,2);
  blade('gold',-9,0,-7,-2,-5,0,-7,2);
  blade('wine',3,0,10,-6,25,-3,35,0,21,5,9,5);
  blade('red',5,0,11,-5,24,-2,35,0,16,4);
  blade('fire',5,1,11,-3,35,0,13,4);
  blade('light',11,3,34,0,21,3);
  blade('ink',9,0,14,-2,17,0,14,2);
  blade('wine',15,-1,32,0,15,1);
  blade('gold',1,-7,6,-4,5,3,0,7,3,1);
  blade('ink',-4,-3,1,-3,2,2,-2,4,-5,2);
  blade('ash',-4,-2,0,-2,0,1,-4,1);
  // Outline the combined silhouette once, including the insides of negative spaces.
  for(let i=0;i<image.length;i++){
    const x=i%w+(frame%cols)*w,y=Math.floor(i/w)+Math.floor(frame/cols)*h;
    const edge=image[i-1]||image[i+1]||image[i-w]||image[i+w];
    data.writeUInt32BE(image[i]||(edge?colors.ink:0),4*(y*w*cols+x));
  }
}
for(let i=0;i<12;i++) paint(i);
await sharp(data,{raw:{width:w*cols,height:h*3,channels:4}}).png({palette:true}).toFile(out);
