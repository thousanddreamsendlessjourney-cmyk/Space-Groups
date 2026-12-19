// Standalone checks for the browser's crystal and solid generators (Node 18+).
'use strict';
const assert=require('node:assert/strict');
global.window=global;
require('../spacegroups-data.js');
require('../crystals.js');
require('../section-patterns.js');
const groups=SPACEGROUP_ALL.map(g=>({...g,ops:g.ops.map(row=>({
 r:row.slice(0,9),t:row.slice(9).map(x=>x/24)
}))}));
const {catalog,expand,geometry}=ATLAS_CRYSTALS;
// Expected conventional-cell contents, first-neighbour counts by species,
// and minimum / maximum link lengths in Å (including ionic contacts).
const cases={
 amethyst:[{Si:3,O:6},{Si:4,O:2},1.59,1.63],
 topaz:[{Si:4,Al:8,O:16,F:8},{Si:4,Al:6,O:3,F:2},1.58,2.02],
 rutile:[{Ti:2,O:4},{Ti:6,O:3},1.93,2.00],
 graphite:[{C:4},{C:3},1.41,1.43],
 pyrite:[{Fe:4,S:8},{Fe:6,S:4},2.14,2.31],
 fluorite:[{Ca:4,F:8},{Ca:8,F:4},2.35,2.38],
 halite:[{Na:4,Cl:4},{Na:6,Cl:6},2.81,2.83]
};
assert.deepEqual(Object.keys(catalog).sort(),Object.keys(cases).sort());
for(const [id,def] of Object.entries(catalog)){
 const [counts,coordination,min,max]=cases[id];
 const s=expand(def,groups[def.group-1]);
 const observed={},degree=new Array(s.cell.length).fill(0);
 for(const atom of s.cell)observed[atom.element]=(observed[atom.element]||0)+1;
 assert.deepEqual(observed,counts,id);
 for(const [a,b] of [...s.bonds,...s.edges]){
  const length=Math.hypot(...a.p.map((x,i)=>x-b.p[i]));
  assert(length>min&&length<max,id+' link '+length);
 }
 const unique=new Set();
 for(const [a,b] of s.bonds){
  assert(a.id<b.id);
  const shift=b.f.map((x,i)=>Math.round(x-s.cell[b.id].f[i]));
  unique.add([a.id,b.id,...shift].join());
  degree[a.id]++;degree[b.id]++;
 }
 assert.equal(unique.size,s.bonds.length);
 for(const atom of s.cell)assert.equal(degree[atom.id],coordination[atom.element],id);
 const connected=new Set([s.fragment[0]]);
 for(const atom of connected)for(const [a,b] of s.edges){
  if(a===atom)connected.add(b);
  if(b===atom)connected.add(a);
 }
 assert.deepEqual(connected,new Set(s.fragment),id+' fragment');
 for(const lattice of [false,true]){
  const {v,i,neighbors}=geometry(def,s,lattice);
  assert(v.every(Number.isFinite)&&v.length%8===0);
  assert(i.every(idx=>idx<v.length/8)&&i.length%3===0);
  for(let j=0;j<v.length;j+=8){
   if(!lattice)assert(Math.hypot(...v.subarray(j,j+3))<=.500001);
   assert(Math.abs(Math.hypot(...v.subarray(j+3,j+6))-1)<1e-5);
  }
  if(lattice){
   assert.equal(neighbors.length,v.length/2);
   assert(neighbors.every(Number.isFinite));
   assert(neighbors.some((x,j)=>j%4!==3&&x!==0));
  }
 }
}
console.log('Validated cell composition, coordination, contact distances, fragment connectivity and meshes for all 7 minerals.');

const {patterns,mapOrbits}=ATLAS_VOLUMES;
const N=144;
assert.equal(Object.keys(patterns).length,6);
for(const [name,def] of Object.entries(patterns)){
 const sample=def.make(N),colors=new Set(),axes=[false,false,false];
 for(let z=0;z<N;z+=3)for(let y=0;y<N;y+=3)for(let x=0;x<N;x+=3){
  const value=sample(x,y,z);
  assert(Number.isInteger(value),name);
  colors.add(value);
  if(sample(x+1,y,z)!==value)axes[0]=true;
  if(sample(x,y+1,z)!==value)axes[1]=true;
  if(sample(x,y,z+1)!==value)axes[2]=true;
 }
 assert(colors.size>=8&&axes.every(Boolean),name+' must vary along all axes');
}
// A smaller complete grid keeps every 1/24 translation integral. Compare
// the optimized lookup against an independent search of every orbit.
const n=24,map=new Uint32Array(n**3);
for(const g of groups){
 mapOrbits(g.ops,n,map);
 for(let i=0;i<map.length;i++){
  const x=i%n,y=Math.floor(i/n)%n,z=Math.floor(i/(n*n));
  let expected=i;
  for(const row of SPACEGROUP_ALL[g.id-1].ops){
   let candidate=0;
   for(let k=2;k>=0;k--){
    const p=x*row[3*k]+y*row[3*k+1]+z*row[3*k+2]+row[9+k];
    candidate=candidate*n+((p%n)+n)%n;
   }
   expected=Math.min(expected,candidate);
  }
  assert.equal(map[i],expected,'group '+g.id);
 }
}
console.log('Validated all 6 full-resolution samplers and every voxel orbit on a 24-cubed grid for all 230 groups.');
