// Validate the actual emitter transforms under the same 120 Hz inputs used for capture.
const T=require('three'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=['geometry','arms','legs','weight','gait','run','boost','jump','pilot','lock','range','kinematics','rig-at12','kit'].map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n');
const hand=fs.readFileSync('src/pulse-view.js','utf8').split('// One instanced HDR pass')[0];
const lab={};
const {rangeState,rangeAdvance,rangeStep,actionTape,skyTape,relayTape,fanTape,inertiaTape,at12Profile,createBiped,pulseSocket,attachKit,flyPoint,armMount,hipMount,wingMount,podMount,hiltMount,gunPoint}=vm.runInNewContext(src+'\n'+hand+'\n;({rangeState,rangeAdvance,rangeStep,actionTape,skyTape,relayTape,fanTape,inertiaTape,at12Profile,createBiped,pulseSocket,attachKit,flyPoint,armMount,hipMount,wingMount,podMount,hiltMount,gunPoint})',{T,lab});
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const v=(x,y,z)=>new T.Vector3(x,y,z);
for(const slim of [false,true])for(const ratio of [1,1.16]){
 const rig=lab.rig=createBiped(T,at12Profile(ratio,slim));
 for(const tape of [relayTape,fanTape,actionTape,skyTape,inertiaTape]){
  const make=()=>{
   const p=rangeState(rig.profile.scale,0,slim);p.autoFocus=true;p.socket=pulseSocket;return p;
  };
  const p=make(),old=make();attachKit(p);
  let checks=0,maxGap=0,lowest=Infinity;
  function pair(a,b){const d=dist(a,b);maxGap=Math.max(maxGap,d);checks++;assert(d<.001,'socket gap '+d)}
  const emitted=new Set();
  for(let i=0;i<576;i++){
   const input=tape(i);
   for(const target of [p,old])rangeAdvance(target,{...input},rangeStep);
   for(const key of ['x','y','z','vx','vy','vz','fuel','focus','yaw','faceOffset'])assert.equal(p[key],old[key],key+' '+i);
   const f=p.combat;
   for(const key of ['shots','swings','cutHits','chargeTicks','chargedCuts','beams','auxShots','auxHits'])assert.equal(f[key],old.combat[key],key+' '+i);
   const r=rig.sample(()=>p.pose,p.time),gun=armMount(p,r);
   const world=x=>flyPoint(p,x);
   lowest=Math.min(lowest,gun.tip.y);
   if(f.report===p.time)pair(f.rounds.at(-1).origin,world(gun.tip));
   if(f.beam?.tick===10)pair(f.beam.start,world(gun.tip));
   if(f.blade)pair(f.ribbon.at(-1).base,world(hiltMount(p,r).tip));
   for(const b of f.wings){
    if(emitted.has(b.id)||b.birth>p.time+1e-9)continue;
    emitted.add(b.id);
    if(b.near)pair(b.start,world(hipMount(p,b.dir,r).tip));
    else if(b.fan)pair(b.start,world(wingMount(p,b.dir,r,b.lane).tip));
    else{
     const bank=b.echo?b.bank:+b.follow;
     const mount=podMount(r,b.dir,bank);
     const cell=b.cell;
     pair(b.start,world(v(0,cell?.201:-.201,1.137).applyQuaternion(mount.rot).add(mount.pos)));
    }
   }
  }
  assert.equal(p.combat.hits,old.combat.hits);
  assert.equal(p.combat.beamHits,old.combat.beamHits);
  assert.equal(emitted.size,p.combat.auxShots);
  assert(lowest>0);
  console.log(rig.profile.id,tape.name,ratio,'checks',checks,'max gap',maxGap.toFixed(6),'low',lowest.toFixed(2),'hits',p.combat.hits,p.combat.auxHits);
 }
}
