// Trigger, reach, leg-pole and body geometry regression tests for AT-12 S.
const T=require('three'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const code=['geometry','arms','legs','weight','gait','run','boost','jump','pilot','lock','range','kinematics','rig-at12','kit'].map(x=>fs.readFileSync('src/'+x+'.js','utf8')).join('\n');
const cues=fs.readFileSync('src/fitting.js','utf8').split('const fitting=')[0],lab={};
const api=vm.runInNewContext(code+'\n'+cues+'\n;({liftTape,crossTape,rangeState,rangeAdvance,rangeStep,at12Profile,createBiped,slimBinds,attachKit,armMount,hipMount})',{T,lab});
const {liftTape,crossTape,rangeState,rangeAdvance,rangeStep,at12Profile,createBiped,slimBinds,attachKit,armMount,hipMount}=api;
const rel=(v,y)=>v.clone().sub(new T.Vector3(0,y,0));
for(const ratio of [1,1.16]){
 const base=at12Profile(1).centres,rig=lab.rig=createBiped(T,at12Profile(ratio,true)),c=rig.profile.centres;
 const bind=slimBinds(T,c),pt=(v,s)=>new T.Vector3(s*v[0],v[1],v[2]);
 assert.equal(rig.profile.scale,at12Profile(ratio).scale);
 assert(c.shoulder[0]>base.shoulder[0]&&c.hip[0]<base.hip[0]&&c.knee[1]>at12Profile(ratio).centres.knee[1]);
 for(const s of [-1,1])for(const [name,joints] of Object.entries({thigh:['hip','knee'],shin:['knee','ankle'],shoe:['ankle','sole'],arm:['elbow','shoulder'],fore:['wrist','elbow'],hand:['wrist']})){
  for(const key of joints){
   const d=pt(base[key],s).applyMatrix4(bind[name+s]).distanceTo(pt(c[key],s));
   assert(d<1e-6,name+key+' bind gap '+d);
  }
 }
 for(const variant of ['tap','hold','turn','fire','cancel']){
  const make=()=>{const p=rangeState(rig.profile.scale,-1,true);attachKit(p);return p};
  const p=make(),old=make();old.verticalPose=false;
  let max=0,low=0,gap=0,peak=0,bent=0,prev;
  for(let i=0;i<450;i++){
   const input=liftTape(i);
   if(variant==='tap')input.jumpHeld=false;
   if(variant==='turn')Object.assign(input,{side:i>=95&&i<138?1:0,evade:i===95});
   if(variant==='fire')Object.assign(input,{focus:i?undefined:0,snap:!i,attackHeld:i<197});
   if(variant==='cancel')Object.assign(input,{side:i>=144&&i<188?-1:0,quick:i===144});
   for(const q of [p,old])rangeAdvance(q,{...input},rangeStep);
   for(const key of ['x','y','z','vx','vy','vz','fuel','air','v','landings','focus','yaw','arc'])assert.equal(p[key],old[key],key+' '+i);
   for(const key of ['shots','swings','beams','auxShots','chargeTicks'])assert.equal(p.combat[key],old.combat[key],key+' '+i);
   const r=rig.sample(()=>p.pose,p.time),j=r.joints;
   if(p.y>peak){peak=p.y;bent=j['ankle-1'].y-j.ankle1.y}
   for(const s of [-1,1]){
    low=Math.min(low,r.contacts[s].low);gap=Math.max(gap,r.reach[s]);
    if(prev)max=Math.max(max,rel(j['ankle'+s],p.y).distanceTo(prev[s]));
   }
   prev={1:rel(j.ankle1,p.y),'-1':rel(j['ankle-1'],p.y)};
  }
  console.log({ratio,variant,peak,bent,max,low,gap});
  assert(p.landings===1&&p.y===0&&low>=-1e-6&&gap<1e-6);
  assert(max<.43);
  if(['tap','hold'].includes(variant))assert(bent>1.1);
 }
 const idle=rangeState(rig.profile.scale,0,true);attachKit(idle);
 let recoil=[0,0],extension=0;
 for(let i=0;i<190;i++){
  rangeAdvance(idle,crossTape(i),rangeStep);
  if(i===62||i===88)assert(idle.kit.side>.999);
  if(i===36||i===88)assert(idle.kit.bays[+(i===88)]>.99);
  if(i>=62&&i<=96){
   const r=rig.sample(()=>idle.pose,idle.time);
   for(const side of [-1,1]){
    const h=hipMount(idle,side,r);
    const at=idle.kit.lit[+(side>0)];idle.kit.lit[+(side>0)]=-10;
    const rest=hipMount(idle,side,r);idle.kit.lit[+(side>0)]=at;
    recoil[+(side>0)]=Math.max(recoil[+(side>0)],h.pos.distanceTo(rest.pos));
   }
  }
  extension=Math.max(extension,idle.kit.side);
 }
 assert(recoil.every(d=>d>.29)&&extension===1);
 console.log('Alternating slide travel',recoil);
}
for(const hz of [24,30,60,90,120,144])for(const d of [30,30.01,45,71.99,72]){
 const p=rangeState(5.624,0),f=p.combat;p.z=d+9;const events=new Map();
 for(let i=0;i<hz*3;i++){
  rangeAdvance(p,{attackHeld:i<hz*.45,focus:i===Math.ceil(hz*.45)?1:undefined},1/hz);
  for(const w of f.wings)if(w.birth<=p.time+1e-8)events.set(w.id,w);
 }
 const list=[...events.values()],n=d<=30?4:d>=72?6:12;
 assert.equal(list.length,n);assert.equal(f.auxHits,n);
 assert(list.every(w=>w.target===0)&&f.wings.length===0);
 if(n===12){
  assert.deepEqual(list.filter(w=>w.between).map(w=>Math.round((w.birth-list[0].birth)*120)),[26,33,40,47]);
  assert.deepEqual(list.filter(w=>w.between).map(w=>w.dir),[-1,1,-1,1]);
  assert.equal(list.filter(w=>w.follow).length,4);
 }
}
for(const when of [34,49,69,97]){
 const p=rangeState(5.624,0),f=p.combat;
 for(let i=0;i<380;i++){
  if(i===when)f.support=false;
  rangeAdvance(p,{attackHeld:i<100},rangeStep);
 }
 assert.equal(f.auxShots,when<36?0:when<62?4:when<88?8:12);
 assert.equal(f.auxHits,f.auxShots);
 assert(!f.wingFollow&&!f.hipFollow&&!f.wings.length);
}
console.log('4+4+4 lock, timing and distance edges 24–144 Hz, staged cancellation OK');
