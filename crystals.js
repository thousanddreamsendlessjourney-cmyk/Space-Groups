/* Crystallographic data sources and settings are listed in README.md.
   Each site is [element, x, y, z] in fractional coordinates. Lengths and
   neighbour cutoffs are in Å. Radii and mineral palettes are illustrative. */
(() => {
'use strict';
const u=.4697;
const catalog={
 amethyst:{
  label:'Amethyst',formula:'SiO₂',group:154,cell:[4.9137,4.9137,5.4047],
  // Shift Kihara's Si at z=0 to the International Tables origin for P 32 2 1.
  sites:[['Si',u,0,2/3],['O',.4133,.2672,.1188+2/3]],
  colors:{Si:'#a969ff',O:'#efd5ff'},stick:'#c68cf9',links:{SiO:1.75},
  centers:[[u,0,2/3],[0,u-1,1/3],[1-u,-u,0]],
  tilt:[.12,2.96],hint:'Three linked SiO₄ tetrahedra in α-quartz.'
 },
 topaz:{
  label:'Topaz',formula:'Al₂SiO₄F₂',group:62,cell:[8.8260,8.3778,4.6601],
  // Pbnm -> Pnma: (b,c,a). Idealize the mixed F/OH site as fluorine.
  sites:[['Al',.13131,.0816,.9053],['Si',.94088,.25,.39976],
         ['O',.0311,.25,.7064],['O',.7564,.25,.4516],
         ['O',.98979,.09284,.2114],['F',.25263,.05988,.5928]],
  colors:{Al:'#49bdff',Si:'#ffb143',O:'#e2f6ff',F:'#48f5cc'},
  stick:'#81cbef',links:{AlO:2.08,AlF:2.08,SiO:1.76},
  centers:[[-.05912,.25,.39976],[.13131,.0816,.9053],[.13131,.4184,.9053]],
  tilt:[-.48,.68],hint:'A silicate tetrahedron meets two aluminum octahedra. F replaces mixed F/OH sites.'
 },
 rutile:{
  label:'Rutile',formula:'TiO₂',group:136,cell:[4.593,4.593,2.959],
  sites:[['Ti',0,0,0],['O',.3051,.3051,0]],
  colors:{Ti:'#ff653d',O:'#ffc382'},stick:'#ee805b',links:{TiO:2.1},
  centers:[[0,0,0],[0,0,1]],tilt:[1.38,1.58],hint:'A shared edge joins two TiO₆ octahedra.'
 },
 graphite:{
  label:'Graphite',formula:'C',group:194,cell:[2.464,2.464,6.711],
  sites:[['C',0,0,.25],['C',1/3,2/3,.25]],
  colors:{C:'#9eadc5'},stick:'#d2e8ff',links:{CC:1.55},
  rings:[[2/3,1/3,.25],[-1/3,1/3,.25],[-1/3,-2/3,.25]],
  tilt:[-.51,.28],hint:'Fused carbon rings from one sheet. Separate sheets stack in the lattice.'
 },
 pyrite:{
  label:'Pyrite',formula:'FeS₂',group:205,cell:[5.4281,5.4281,5.4281],
  sites:[['Fe',0,0,0],['S',.38504,.38504,.38504]],
  colors:{Fe:'#bb7731',S:'#ffda53'},stick:'#ffb659',links:{FeS:2.4,SS:2.25},
  centers:[[0,0,0]],dimers:true,tilt:[-.78,2.9],hint:'Six sulfur pairs surround an iron atom.'
 },
 fluorite:{
  label:'Fluorite',formula:'CaF₂',group:225,cell:[5.4631,5.4631,5.4631],
  sites:[['Ca',0,0,0],['F',.25,.25,.25]],
  colors:{Ca:'#9374ff',F:'#51f3bf'},stick:'#8cdce2',links:{CaF:2.5},
  centers:[[0,0,0]],tilt:[.18,.5],hint:'Eight fluorine neighbors form a cube around calcium.'
 },
 halite:{
  label:'Halite',formula:'NaCl',group:225,cell:[5.64,5.64,5.64],
  sites:[['Na',0,0,0],['Cl',.5,.5,.5]],
  colors:{Na:'#ff8b86',Cl:'#fff2e3'},stick:'#ffbda6',links:{NaCl:2.95},
  cube:true,tilt:[-.42,-.59],hint:'Sodium and chloride alternate along all three cube edges.'
 }
};
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const plus=(a,b)=>a.map((v,i)=>v+b[i]), minus=(a,b)=>a.map((v,i)=>v-b[i]);
const times=(a,k)=>a.map(v=>v*k), unit=a=>times(a,1/Math.hypot(...a));
const distance=(a,b)=>Math.hypot(...minus(a,b));
const key=p=>p.map(v=>Math.round(v*1e6)).join(',');
function expand(def,group){
 const [a,b,c]=def.cell, hex=group.system==='hexagonal'||group.system==='trigonal';
 const basis=[a,hex?-b*.5:0,0, 0,hex?Math.sqrt(.75)*b:b,0, 0,0,c];
 const cart=([x,y,z])=>[a*x+basis[1]*y,basis[4]*y,c*z];
 const sites=new Map();
 for(const [element,...p] of def.sites)for(const {r,t} of group.ops){
  const f=t.map((v,i)=>{
   const x=dot(r.slice(i*3,i*3+3),p)+v;
   return x-Math.floor(x+1e-8);
  });
  // Stabilizers of a special position must not multiply the same atom.
  sites.set(key(f),{element,f});
 }
 const atoms=[],span=def.rings?2:1;
 for(let x=-span;x<=span;x++)for(let y=-span;y<=span;y++)for(let z=-1;z<=1;z++){
  let id=0;
  for(const site of sites.values()){
   const f=plus(site.f,[x,y,z]);
   atoms.push({id:id++,element:site.element,f,p:cart(f),home:!x&&!y&&!z});
  }
 }
 const cell=atoms.filter(v=>v.home);
 const linked=(m,n)=>{
  const limit=def.links[m.element+n.element]||def.links[n.element+m.element];
  return m!==n && limit && distance(m.p,n.p)<limit;
 };
 // Assign each complete bond to the endpoint with the lower site index.
 // None of these structures have links to an image of the very same site.
 const bonds=[];
 for(const m of cell)for(const n of atoms)if(m.id<n.id&&linked(m,n))bonds.push([m,n]);
 let fragment;
 if(def.rings){
  const centers=def.rings.map(cart);
  fragment=atoms.filter(v=>centers.some(p=>distance(v.p,p)<1.5));
 }else if(def.cube){
  fragment=atoms.filter(v=>v.f.every(x=>x>=0&&x<=.5));
 }else{
  const centers=def.centers.map(f=>atoms.find(v=>key(v.f)===key(f)));
  fragment=atoms.filter(v=>centers.some(m=>m===v||linked(m,v)));
  if(def.dimers)fragment=atoms.filter(v=>fragment.includes(v)||
   (v.element==='S'&&fragment.some(n=>n.element==='S'&&linked(v,n))));
 }
 const edges=[];
 fragment.forEach((m,i)=>{
  for(const n of fragment.slice(i+1))if(linked(m,n))edges.push([m,n]);
 });
 return {basis,cell,bonds,fragment,edges};
}

// A smooth icosphere with shared vertices (42 per atom).
function sphere(){
 const t=(1+Math.sqrt(5))/2, points=[],faces=[];
 for(const a of [-1,1])for(const b of [-t,t])
  points.push(unit([0,a,b]),unit([b,0,a]),unit([a,b,0]));
 const midpoints=new Map();
 function middle(a,b){
  const id=Math.min(a,b)*12+Math.max(a,b);
  if(!midpoints.has(id))midpoints.set(id,points.push(unit(plus(points[a],points[b])))-1);
  return midpoints.get(id);
 }
 for(let i=0;i<12;i++)for(let j=i+1;j<12;j++)for(let k=j+1;k<12;k++){
  if(dot(points[i],points[j])<0||dot(points[i],points[k])<0||dot(points[j],points[k])<0)continue;
  const [a,b,c]=dot(cross(points[i],points[j]),points[k])>0?[i,j,k]:[i,k,j];
  const ab=middle(a,b),bc=middle(b,c),ca=middle(c,a);
  faces.push(a,ab,ca, b,bc,ab, c,ca,bc, ab,bc,ca);
 }
 return {points,faces};
}
const ball=sphere();
function geometry(def,structure,lattice){
 const {cell,bonds,fragment,edges,basis}=structure;
 const atoms=lattice?cell:fragment, links=lattice?bonds:edges;
 const colors=Object.keys(def.colors),v=[],indices=[],neighbors=[];
 const radius=atom=>colors.indexOf(atom.element)===0 ? .256 : .196;
 const length=Math.min(...links.map(([m,n])=>distance(m.p,n.p)));
 const center=lattice?times([basis[0]+basis[1],basis[4],basis[8]],.5)
   :times(atoms.reduce((q,n)=>plus(q,n.p),[0,0,0]),1/atoms.length);
 const size=lattice?1/basis[0]:.5/Math.max(...atoms.map(n=>distance(center,n.p)+radius(n)*length));
 const [x,y]=lattice?[0,0]:def.tilt;
 function position(atom){
  const [a,b,c]=times(minus(atom.p,center),size);
  const z=c*Math.cos(y)-a*Math.sin(y);
  return [a*Math.cos(y)+c*Math.sin(y),b*Math.cos(x)-z*Math.sin(x),b*Math.sin(x)+z*Math.cos(x)];
 }
 function vertex(p,n,index,delta=[0,0,0],end=0){
  v.push(...p,...n,(index+.5)/(colors.length+1),.5);
  if(lattice)neighbors.push(...delta,end);
 }
 for(const atom of atoms){
  const first=v.length/8,p=position(atom),r=length*size*radius(atom);
  for(const n of ball.points)vertex(plus(p,times(n,r)),n,colors.indexOf(atom.element));
  for(const i of ball.faces)indices.push(first+i);
 }
 for(const [m,n] of links){
  const a=position(m),b=position(n),axis=unit(minus(b,a));
  const shift=lattice?minus(b,position(cell[n.id])):undefined;
  const right=unit(cross(axis,Math.abs(axis[1])<.9?[0,1,0]:[1,0,0])),up=cross(axis,right);
  const start=v.length/8;
  for(let i=0;i<6;i++){
   const angle=i*Math.PI/3,normal=plus(times(right,Math.cos(angle)),times(up,Math.sin(angle)));
   const delta=times(normal,length*size*.066);
   vertex(plus(a,delta),normal,colors.length,shift,0);
   vertex(plus(b,delta),normal,colors.length,shift,1);
   const j=start+2*i,k=start+2*((i+1)%6);
   indices.push(j,k,j+1,j+1,k,k+1);
  }
 }
 return {v:new Float32Array(v),i:new Uint16Array(indices),
         neighbors:lattice?new Float32Array(neighbors):null};
}
window.ATLAS_CRYSTALS={catalog,expand,geometry};
})();
