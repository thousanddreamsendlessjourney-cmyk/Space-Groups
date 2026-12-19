/* Periodic teaching solids. Each sampler returns a packed RGBA texel.
   Coordinates run along the three fractional axes, independent of the
   camera. All tables are small and are created only on material changes. */
(() => {
'use strict';
const tau=2*Math.PI, fract=x=>x-Math.floor(x), wrap=x=>fract(x+.5)-.5;
const rgb=hex=>[hex>>16,(hex>>8)&255,hex&255];
function ramp(stops){
 const bytes=new Uint8Array(1024*4);
 let j=1;
 for(let i=0;i<1024;i++){
  const x=i/1023;
  while(stops[j][0]<x)j++;
  const [lo,a]=stops[j-1],[hi,b]=stops[j],t=(x-lo)/(hi-lo);
  const from=rgb(a),to=rgb(b);
  for(let k=0;k<3;k++)bytes[4*i+k]=Math.round(from[k]+(to[k]-from[k])*t);
  bytes[4*i+3]=255;
 }
 const colors=new Uint32Array(bytes.buffer);
 return x=>colors[Math.min(1023,Math.max(0,Math.round(x*1023)))];
}
const patterns={
 lamina:{
  label:'Laminar rock',detail:'Tilted beds',hint:'Follow the thin cream seam. Iron red lies on one side and dark shale on the other.',
  make(n){
   const strata=ramp([[0,0x503744],[.14,0x74404a],[.16,0xc25637],[.43,0xee8950],
    [.45,0xffdf9c],[.50,0xffefc0],[.52,0x393442],[.60,0x493949],
    [.62,0xae6850],[.79,0xb16e51],[.81,0xf5af69],[.92,0xe99555],[.94,0x503744],[1,0x503744]]);
   const table=Array.from({length:n},(_,i)=>strata(i/n));
   return (x,y,z)=>table[(2*y-x+z+n)%n];
  }
 },
 waves:{
  label:'Ocean swell',detail:'Traveling crests',hint:'Find the white waterline. Two crests pass per cell, with a steeper face on one side.',
  make(n){
   const sea=ramp([[0,0x19335d],[.13,0x216598],[.27,0x1facae],[.31,0x60e0c8],
    [.325,0xd4fff3],[.355,0xfff9df],[.37,0x9ddbe8],[.65,0x4989be],[.84,0x294e85],[1,0x19335d]]);
   const height=Array.from({length:n},(_,i)=>.115*Math.sin(tau*i/n)+.031*Math.sin(tau*2*i/n));
   return (x,y,z)=>sea(fract(y/n-height[(2*x-z+n)%n]+.045));
  }
 },
 beacons:{
  label:'Beacon rings',detail:'Offset cores',hint:'Track the gold center and its smaller red neighbor. The ring axis bends with depth.',
  make(n){
   const rings=ramp([[0,0xffda75],[.048,0xffaf44],[.061,0x224067],[.111,0x235481],
    [.124,0x5fc1d1],[.156,0x82dde1],[.17,0x295082],[.221,0x294375],
    [.235,0xdaf6e9],[.251,0xddffed],[.265,0x243660],[.4,0x142747],[1,0x142747]]);
   const dx=Array.from({length:n},(_,i)=>.24+.105*Math.sin(tau*i/n));
   const dy=Array.from({length:n},(_,i)=>.275+.105*Math.cos(tau*i/n));
   const dot=ramp([[0,0xffc787],[.05,0xf76759],[.061,0x142747],[1,0x142747]]);
   return (x,y,z)=>{
    const a=wrap(x/n-dx[z]),b=wrap(y/n-dy[z]),r=a*a+b*b;
    const d=(a-.316)**2+(b+.16)**2;
    return d<.004?dot(Math.sqrt(d)):rings(Math.sqrt(r));
   };
  }
 },
 helix:{
  label:'Double helix',detail:'Unequal strands',hint:'The thick coral strand and fine gold strand wind around the same vertical axis. Mirrors reverse their twist.',
  make(n){
   const coral=ramp([[0,0xffddbc],[.064,0xff745d],[.099,0xbf3c62],[.112,0x24254c],[1,0x24254c]]);
   const gold=ramp([[0,0xfff1ad],[.055,0xffb34f],[.075,0x24254c],[1,0x24254c]]);
   const core=ramp([[0,0x9691ef],[.041,0x7767bf],[.05,0x3a3164],[.225,0x24254c],[1,0x24254c]]);
   const s=Array.from({length:n},(_,i)=>.17*Math.sin(tau*(i/n+.115)));
   const c=Array.from({length:n},(_,i)=>.17*Math.cos(tau*(i/n+.115)));
   return (x,y,z)=>{
    const a=wrap(x/n-.31),b=.5*wrap(2*(z/n-.2));
    const r=(a-c[y])**2+(b-s[y])**2,t=(a+c[y])**2+(b+s[y])**2;
    return r<.013?coral(Math.sqrt(r)):t<.006?gold(Math.sqrt(t)):core(Math.sqrt(a*a+b*b));
   };
  }
 },
 chevrons:{
  label:'Folded ribbons',detail:'Offset chevrons',hint:'Follow the narrow yellow edge of each fold. The two slopes differ so a reflection is easy to spot.',
  make(n){
   const paper=ramp([[0,0x203859],[.12,0x203859],[.14,0xffca5b],[.21,0xffca5b],
    [.23,0x203859],[.31,0x203859],[.33,0xcb4272],[.64,0xfa7890],
    [.66,0xffcfb0],[.72,0xffcfb0],[.74,0x326586],[.98,0x285879],[1,0x203859]]);
   const fold=Array.from({length:n},(_,i)=>.67*Math.min(i/n/.34,(1-i/n)/.66));
   return (x,y,z)=>paper(fract(2*x/n-fold[(2*y+z)%n]+z/n));
  }
 },
 rails:{
  label:'Crossed rails',detail:'Three axes',hint:'Coral runs along a, jade along b and gold along c. A pale stripe marks one edge of each rail.',
  make(n){
   const bar=(base,edge)=>ramp([[0,base],[.65,base],[.67,edge],[.8,edge],[.82,base],[1,base]]);
   const a=bar(0xda5356,0xffc7a6),b=bar(0x23998d,0x97f6cb),c=bar(0xeaa23a,0xffea97);
   const bg=ramp([[0,0x142842],[1,0x2c4767]]);
   return (x,y,z)=>{
    const i=x/n,j=y/n,k=z/n;
    if(Math.abs(i-.38)<.09&&Math.abs(j-.39)<.09)return c((j-.30)/.18);
    if(Math.abs(wrap(k-.89))<.25&&Math.abs(i-.16)<.076)return b((i-.084)/.152);
    if(Math.abs(j-.14)<.075&&Math.abs(wrap(k-.91))<.32)return a((j-.065)/.15);
    return bg(.5-Math.abs(k-.5));
   };
  }
 }
};
// Traverse in linear index order. The first unseen voxel is the smallest
// index in its orbit. Visit the full group once there, skipping all its
// copies afterward. The Atlas stores translations in units of 1/24.
function mapOrbits(operations,n,output){
 if(operations.length===1){
  for(let i=0;i<output.length;i++)output[i]=i;
  return output;
 }
 const unseen=0xffffffff;
 output.fill(unseen);
 // Each row has three entries in {-1,0,1}. Adding three periods makes
 // the remainder nonnegative even at the most negative transformed point.
 const ops=operations.map(({r,t})=>Int32Array.from(r.concat(t.map(x=>3*n+Math.round(x*n)))));
 let i=0;
 for(let z=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++,i++){
  if(output[i]!==unseen)continue;
  for(let j=0;j<ops.length;j++){
   const o=ops[j];
   const X=(o[0]*x+o[1]*y+o[2]*z+o[9])%n;
   const Y=(o[3]*x+o[4]*y+o[5]*z+o[10])%n;
   const Z=(o[6]*x+o[7]*y+o[8]*z+o[11])%n;
   output[X+n*(Y+n*Z)]=i;
  }
 }
 return output;
}
window.ATLAS_VOLUMES={patterns,mapOrbits};
})();
