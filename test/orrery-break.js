// No renderer is needed: verify actual ORRERY mesh poses, hot particle
// budgets and repeatable world-space trajectories with the live Three.js rig.
const fs=require('node:fs'),vm=require('node:vm'),T=require('three'),assert=require('node:assert/strict');
const src=['geometry','gait','eclipse','wreck','orrery-break','orrery-view'].map(s=>fs.readFileSync('src/'+s+'.js','utf8')).join('\n');
const cockpit={motion:true,trail:true},uniforms={burstLight:{value:new T.Vector4()}};
const api=vm.runInNewContext(src+'\n;({buildOrrery,orreryClouds,orreryFlash,orreryFX,arcSupport,arcCenter,arcAttitude,orreryAftermath})',{T,cockpit,uniforms});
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

// The sea has no deck contacts. The result screen cannot advance a late
// splash, so even the final high arcs must clear the surface by then.
const keel=rig.frame.getObjectByName('Keel').parent;
const pods=['SOL','LUNA'].map(name=>parent.getObjectByName(name).parent);
const shadows=loose.getObjectByName('ORRERY / contact');
const spall=()=>loose.children.filter(o=>o.name==='ORRERY / spall').reduce((n,o)=>n+o.count,0);
function atSea(hz,y,fx=true){
 cockpit.motion=fx;
 const p=pilot(-.84,y),h=p.titan,contacts=[];
 p.sea=true;p.splashPart=(...e)=>contacts.push(e);
 const seek=a=>{p.time=h.finish+a;rig.sync(p)};
 for(const [i,f] of h.fallen.entries()){
  f.air=(4+Math.sqrt(16+80*(f.y-3)))/40;
  const hit=f.birth+f.air-h.finish;
  seek(hit);assert(pods[i].visible);
  const height=pods[i].position.y;
  seek(hit+.35);assert(pods[i].visible&&pods[i].position.y<height);
  seek(hit+1.66);assert(!pods[i].visible);
 }
 let maxHeavy=0,maxSmall=0;
 for(let step=0;step<hz*api.orreryAftermath;step++){
  const t=step/hz;
  seek(t);
  assert(!shadows.count);
  const heavy=h.fragments.filter(d=>d.obj?.visible).length;
  maxHeavy=Math.max(maxHeavy,heavy);maxSmall=Math.max(maxSmall,spall());
  for(const d of h.fragments){
   assert(d.dive>0&&!d.rest);
   if(d.node)assert.equal(d.obj.visible,t>=d.at&&t<d.at+d.hit+d.dive);
  }
 }
 assert(maxHeavy>=16&&maxSmall>=(fx?60:0));
 if(!fx)assert.equal(maxSmall,0);
 const rot=new T.Quaternion(),v=new T.Vector3();
 for(const d of h.fragments){
  const yAt=t=>api.arcCenter(d,t,v,api.arcAttitude(d,t,rot)).y;
  assert(Math.abs(yAt(d.hit-1e-6)-yAt(d.hit+1e-6))<.001);
  assert(yAt(d.hit+.05)<=yAt(d.hit));
  assert(yAt(d.hit+d.dive)+d.extent.length()<-3);
  assert(d.at+d.hit+d.dive<api.orreryAftermath);
 }
 seek(api.orreryAftermath);
 assert(!keel.visible&&!spall()&&pods.every(o=>!o.visible));
 assert(h.fragments.every(d=>!d.node||!d.obj.visible&&!d.node.visible));
 assert(contacts.length===(fx?31:21));
 assert(contacts.every(e=>e.every(Number.isFinite)&&e[2]>h.finish&&e[2]<p.time));
 return contacts;
}
for(const y of [12,17,24,40])assert.deepEqual(atSea(24,y),atSea(60,y));
atSea(24,18,false);
cockpit.motion=true;
assert.equal(sample(pilot(),2.15),start);
assert(keel.visible&&pods.every(o=>o.visible)&&shadows.count>0&&spall()===116);
console.log('Sea: pods, hull, 137 pieces, 24/60 Hz contact identity, reduced FX and deck reuse OK');

// In the sky all parts pass through the old contact plane. Test the last
// simulation tick, including discontinuous seeks and return to a dry deck.
function aloft(hz,y,fx=true){
 cockpit.motion=fx;
 const p=pilot(.83,y),h=p.titan;
 p.sky=true;p.splashPart=()=>assert.fail('No spray in flight');
 let below=0;
 const at=t=>{p.time=h.finish+t;rig.sync(p)};
 for(let i=0;i<hz*api.orreryAftermath;i++){
  at(i/hz);assert(!shadows.count);
  for(const d of h.fragments){
   const a=i/hz-d.at;
   assert(d.freefall&&!d.dive&&d.hit===Infinity);
   if(a<=0||!d.node&&!fx)continue;
   assert(Math.abs(d.point.y-(d.start.y+d.vel.y*a-21*a*a))<.00001);
   if(d.obj?.visible&&d.point.y<-6)below++;
  }
 }
 assert(below>0);
 at(api.orreryAftermath);assert(!spall()&&!keel.visible&&pods.every(o=>!o.visible));
 assert(h.fragments.every(d=>!d.node||!d.obj.visible&&!d.node.visible));
 at(2.22);
 return h.fragments.map(d=>[d.point.y,d.obj?.visible]);
}
for(const y of [12,17,24,40])assert.deepEqual(aloft(24,y),aloft(60,y));
aloft(24,18,false);
cockpit.motion=true;assert.equal(sample(pilot(),2.15),start);
assert(keel.scale.x===1&&shadows.count>0&&p.titan.fragments.every(d=>!d.obj||d.obj.scale.x===1));
console.log('STRATOS: 137 ballistic parts, no contacts, 24/60 Hz + return to deck OK');
