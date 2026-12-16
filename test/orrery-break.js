// No renderer is needed: verify actual ORRERY mesh poses, hot particle
// budgets and repeatable world-space trajectories with the live Three.js rig.
const fs=require('node:fs'),vm=require('node:vm'),T=require('three'),assert=require('node:assert/strict');
const src=['geometry','gait','eclipse','wreck','orrery-break','orrery-view'].map(s=>fs.readFileSync('src/'+s+'.js','utf8')).join('\n');
const cockpit={motion:true,trail:true},uniforms={burstLight:{value:new T.Vector4()}};
const api=vm.runInNewContext(src+'\n;({buildOrrery,orreryClouds,orreryFlash,orreryFX,arcSupport})',{T,cockpit,uniforms});
const parent=new T.Group(),rig=api.buildOrrery(parent,s=>new T.ShaderMaterial({fragmentShader:s}));
const loose=rig.frame.getObjectByName('ORRERY / fall');
function pilot(yaw=.41,y=17,fracture=true){
 return {x:0,z:107,arena:{units:[{dead:true},{dead:true},{dead:true}]},mission:{},duel:{pilots:[]},
  titan:{x:21,y,z:43,finish:19.34166666666621,fracture,yaw,lean:.44,opened:10.84,broken:2,waves:[],rays:[],
   fallen:[{x:-30,z:4,y:9,birth:5.4,air:.89,yaw:.2,id:0},{x:12,z:8,y:11,birth:10.84,air:1.08,yaw:.6,id:1}]}};
}
let peakPlumes=0,peakRibbons=0;
function sample(p,a){
 p.time=p.titan.finish+a;rig.sync(p);const h=p.titan;
 if(!h.fracture){assert(!loose.visible);return}
 assert.equal(h.fragments.length,137);
 let count=0;
 const add=(a,b,r,k,c,i)=>{
  assert([a.x,a.y,a.z,b.x,b.y,b.z,r,i].every(Number.isFinite));
  if(i>=.001&&r>=.001)count++;
 };
 api.orreryFX(p,add,cockpit.motion);
 api.orreryFlash(p,add,cockpit.motion,new T.Vector4());
 peakRibbons=Math.max(peakRibbons,count);
 count=0;
 api.orreryClouds(h,a,(...q)=>{assert(q.every(Number.isFinite));if(q[7]>.002)count++},cockpit.motion,cockpit.trail);
 peakPlumes=Math.max(peakPlumes,count);
 assert.equal(h.fragments.filter(d=>!!d.node).length,21);
 for(const d of h.fragments){
  if(d.obj)assert(d.node.visible!==d.obj.visible);
  if(a<d.at||!d.node&&!cockpit.motion)continue;
  assert(d.point.y>=api.arcSupport(d,d.face)-1e-6);
  assert(Math.abs(d.face.lengthSq()-1)<1e-6);
  if(a-d.at>d.hit+d.span)assert(Math.abs(d.point.y-api.arcSupport(d,d.face))<1e-6);
 }
 return JSON.stringify(h.fragments.filter(d=>a>=d.at).map(d=>[d.point,d.face]));
}
const p=pilot(),start=sample(p,2.15);
for(let i=0;i<=470;i++)sample(p,i/120);
assert.equal(start,sample(pilot(),2.15));
sample(pilot(.3,18,false),1.43);
assert.equal(start,sample(pilot(),2.15));
for(const y of [12,24]){
 const p=pilot(-.84,y);
 for(let i=0;i<=235;i++)sample(p,i/60);
}
cockpit.motion=false;const calm=pilot();sample(calm,2.11);
assert.equal(loose.children.filter(n=>n.name==='ORRERY / spall').reduce((sum,n)=>sum+n.count,0),0);
console.log('21 actual assemblies + 116 secondary fragments; replay seek, height, bounce, toggles OK.',{peakPlumes,peakRibbons});
assert(peakRibbons<1792&&peakPlumes<=96);
rig.sync({});assert(!rig.frame.visible);
