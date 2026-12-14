const T=require('three'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=['arms','legs','weight','gait','run','boost','jump','pilot','range','kinematics','rig-at12'].map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n');
const {at12Profile,createBiped,rangeState,rangeAdvance,rangeStatus,rangeStep,rangeTape,fieldLimit}=vm.runInNewContext(source+'\n;({at12Profile,createBiped,rangeState,rangeAdvance,rangeStatus,rangeStep,rangeTape,fieldLimit})');
const up=new T.Vector3(0,1,0);
function measure(ratio,mode,seed=43){
 const rig=createBiped(T,at12Profile(ratio)),p=rangeState(rig.profile.scale);
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const stats={},worst={};
 const record=(k,x)=>{if(!(k in stats)||x>stats[k]){stats[k]=x;worst[k]=[tick,rangeStatus(p)]}};
 let prev,prevPos={},input={};
 for(var tick=0;tick<(mode==='tape'?640:9500);tick++){
  if(mode==='tape')input=rangeTape(tick);
  else{
   if(tick%39===0)input={side:Math.floor(rand()*3)-1,forward:Math.floor(rand()*3)-1,turn:Math.floor(rand()*3)-1,
    run:mode==='flight'&&rand()>.58,jumpHeld:mode==='flight'&&rand()>.52};
   input.boost=mode==='flight'&&rand()<.013;
   input.jump=mode==='flight'&&rand()<.009;
   input.look=rand()<.021?rand()*2-1:0;
  }
  const pose=rangeAdvance(p,input,rangeStep),frame=rig.sample(()=>pose,p.time);
  assert(Math.abs(p.x)<=fieldLimit&&Math.abs(p.z)<=fieldLimit&&p.y>=0&&p.y<=14&&p.fuel>=0&&p.fuel<=1);
  record('events',p.history.length);record('speed',p.v);record('alt',p.y);record('adjust',-frame.correction);
  const a=frame.contacts[-1],b=frame.contacts[1];
  record('cross',a.centre.x-b.centre.x);
  for(const s of [-1,1]){
   const c=frame.contacts[s],here=c.sole.clone().applyAxisAngle(up,p.yaw).add(new T.Vector3(p.x,0,p.z));
   record('penetration',-c.low);record('miss',frame.reach[s]);
   record('ankle',frame.values['ankle'+s]);
   if(prev){
    if(c.stage==='flat'&&prev.contacts[s].stage==='flat')record('slip',here.distanceTo(prevPos[s]));
    for(const joint of ['hip','ankle','wrist'])record(joint+'Step',frame.joints[joint+s].distanceTo(prev.joints[joint+s]));
   }
   prevPos[s]=here;
  }
  if(process.env.TRACE&&mode==='tape'&&ratio===1&&tick%30===0)console.log(tick/120,rangeStatus(p),p.x.toFixed(2),p.z.toFixed(2),p.y.toFixed(2),p.history.length);
  prev=frame;
 }
 assert(stats.events<=32&&stats.speed<=32.001);
 assert(stats.penetration<1e-6&&stats.miss<1e-6&&stats.slip<1e-6);
 assert(stats.cross< -2&&stats.ankle<49);
 assert(Math.max(stats.hipStep,stats.ankleStep,stats.wristStep)<.43);
 if(mode==='tape')assert(p.landings===1&&stats.alt>6&&p.v===0);
 console.log(ratio,mode,Object.keys(stats).map(k=>k+'='+stats[k].toFixed(4)+'@'+worst[k][0]).join(' '));
}
for(const ratio of [1,1.16])for(const mode of ['tape','ground','flight'])measure(ratio,mode);
function replay(hz){
 const p=rangeState();
 for(let n=0;n<hz*5;n++){
  const t=n/hz;
  rangeAdvance(p,{forward:t<2?1:0,side:t<1?0:t<2?1:t<3?-1:0,
    turn:t<1?1:0,jump:t===1.5,jumpHeld:t>=1.5&&t<2.5,boost:t===1||t===2,
    run:t<1.5,look:t===2?1:0},1/hz);
 }
 return [p.x,p.z,p.yaw,p.v,p.fuel,p.landings,p.time,p.history.length];
}
for(const hz of [24,30,60,90,144])assert.deepEqual(replay(hz),replay(120));
{
 const p=rangeState();
 rangeAdvance(p,{side:1,boost:true},.3);
 const burst=p.history[0],start=JSON.stringify(burst);
 assert(burst.type===1&&burst.birth<.01&&p.x>5);
 rangeAdvance(p,{side:-1,boost:true,jump:true},.35);
 assert(p.air&&p.vx<0&&p.history.includes(burst)&&p.history.some(e=>e.type===2));
 rangeAdvance(p,{side:1,boost:true},.39);
 assert(p.history.includes(burst)&&JSON.stringify(burst)===start);
 rangeAdvance(p,{},.6);assert(!p.history.includes(burst));
 rangeAdvance(p,{},3);assert.equal(p.history.length,0);
}
{
 const p=rangeState();
 for(let j=0;j<5;j++)rangeAdvance(p,{boost:true},.3);
 assert(p.boostAge>.5&&p.fuel<.213);
 rangeAdvance(p,{},3);assert.equal(p.fuel,1);
 rangeAdvance(p,{forward:1,run:true},12);
 rangeAdvance(p,{forward:1,side:1,run:true},.6);
 assert(p.z===-fieldLimit&&p.vx>8&&p.x>3);
 rangeAdvance(p,{jump:true,jumpHeld:true},2.2);
 assert(p.y===14&&p.air&&p.fuel<.5);
 rangeAdvance(p,{},2.4);assert(!p.air&&p.landings===1);
}
{
 const p=rangeState();
 for(let i=0;i<60*120;i++){
  rangeAdvance(p,{side:i%84>42?1:-1,run:true,boost:true,jump:true,jumpHeld:i%120<30},rangeStep);
  assert(p.history.length<=32);
 }
}
console.log('Rate independence, steering, smoke continuity, energy limit and boundary OK');
