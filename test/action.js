// Run the recorded inputs using the actual animated hand, not a central emitter.
const T=require('three'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=['arms','legs','weight','gait','run','boost','jump','pilot','lock','range','kinematics','rig-at12'].map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n');
const hand=fs.readFileSync('src/pulse-view.js','utf8').split('function shoulderSocket')[0];
const {rangeState,rangeAdvance,rangeStep,actionTape,inertiaTape,at12Profile,createBiped,pulseSocket}=vm.runInNewContext(src+'\n'+hand+'\n;({rangeState,rangeAdvance,rangeStep,actionTape,inertiaTape,at12Profile,createBiped,pulseSocket})');
for(const ratio of [1,1.16]){
 const rig=createBiped(T,at12Profile(ratio));
 const create=bold=>{
  const p=rangeState(rig.profile.scale,0);
  p.autoFocus=true;p.fullMotion=bold;p.form={};
  p.socket=x=>pulseSocket(x,rig.sample(()=>x.pose,x.time));
  return p;
 };
 const a=create(true),b=create(false),marks=[],keys={};
 let split=0,lean=0,reach=0,overhead=0,low=1,twist=0;
 for(let i=0;i<576;i++){
  for(const p of [a,b])rangeAdvance(p,actionTape(i),rangeStep);
  for(const k of ['x','y','z','vx','vy','vz','fuel','focus','yaw','faceOffset'])assert.equal(a[k],b[k],k+' at '+i);
  for(const k of ['swings','cutHits','chargeTicks','cutAt','chargedCuts','cutPower','cancels'])assert.equal(a.combat[k],b.combat[k],k+' at '+i);
  const {commands:c,targets:t,pelvisAngles:hip}=a.pose;
  const frame=rig.sample(()=>a.pose,a.time),j=frame.joints;
  for(const s of [-1,1]){
   low=Math.min(low,frame.contacts[s].low);
   reach=Math.max(reach,frame.reach[s]);
  }
  if(i===65){
   assert.equal(a.focus,-1);assert(a.pose.targets[-1].stage==='flat');
   assert(Math.abs(j.ankle1.z-j['ankle-1'].z)>1.3);
  }
  if(i>=121&&i<=215){
   split=Math.max(split,Math.abs(j.knee1.y-j['knee-1'].y));
   lean=Math.max(lean,c.pitch+hip[0]);
  }
  const f=a.combat;
  if([260,296,317,352].includes(i))keys[i]={
   height:j.waist.y-a.y,stance:j['ankle-1'].z-j.ankle1.z,
   lead:frame.contacts[-1].low-a.y,other:frame.contacts[1].low-a.y
  };
  if(f.blade?.heavy){
   const other=rig.sample(()=>b.pose,b.time);
   for(const name of ['waist','ankle1','ankle-1','grip-1','neck'])
    assert(j[name].distanceTo(other.joints[name])<.001,'charge changed '+name);
  }
  if(f.blade){
   twist=Math.max(twist,Math.abs(c.waist+hip[1]));
   if(f.blade.stage===3)overhead=Math.max(overhead,j['grip-1'].y-j.neck.y);
   if(f.cutAt===a.time)marks.push([i,f.cutPower]);
  }
 }
 console.log({ratio,marks,split,lean,twist,overhead,low,reach});
 assert.deepEqual(marks,[[248,7],[287,9],[333,15],[526,32]]);
 assert(reach<1e-6&&low> -1e-6);
 assert(split>1.3&&lean>31&&twist>41&&overhead>0);
 assert(keys[260].stance>4&&keys[352].stance< -3);
 assert(keys[296].lead>keys[296].other+1);
 assert(keys[317].height-keys[352].height>3&&keys[317].other>2.5);
 assert(Math.abs(keys[352].other)<1e-6);
 console.log('First plant, rising knee, reversed landing and charged pose OK',ratio);
 const q=create(true),old=create(false);
 let stop=0,twistLag=0,heel=0,bend=0;
 for(let i=0;i<576;i++){
  for(const x of [q,old])rangeAdvance(x,inertiaTape(i),rangeStep);
  for(const key of ['x','y','z','vx','vy','vz','fuel','focus','yaw','faceOffset','camYaw','landings'])assert.equal(q[key],old[key]);
  const m=q.dynamics,n=rig.sample(()=>q.pose,q.time),o=rig.sample(()=>old.pose,old.time);
  for(const side of [-1,1]){
   assert(n.contacts[side].low>=-1e-6&&n.reach[side]<1e-6);
  }
  stop=Math.max(stop,q.pose.walk.boost.counterZ||0);
  twistLag=Math.max(twistLag,Math.abs(m.lead-m.trail));
  if(i<100)heel=Math.max(heel,n.joints['ankle-1'].z-o.joints['ankle-1'].z);
  if(i>520)bend=Math.max(bend,o.joints.waist.y-n.joints.waist.y);
 }
 console.log('Reversal and landing',ratio,{stop,twistLag,heel,bend});
 assert(stop>.7&&twistLag>.25&&heel>1.2&&bend>.17&&q.landings===2);

}
// Lose a distant lock naturally. Pads must stay planted through the camera blend.
{
 const rig=createBiped(T,at12Profile(1)),p=rangeState(rig.profile.scale,0);
 p.z=104;p.autoFocus=true;
 let first;
 for(let n=0;n<160;n++){
  rangeAdvance(p,{},rangeStep);
  const frame=rig.sample(()=>p.pose,p.time);
  if(!first)first=frame;
  for(const s of [-1,1]){
   assert(frame.contacts[s].sole.distanceTo(first.contacts[s].sole)<1e-6);
   assert(Math.abs(frame.contacts[s].low)<1e-6);
  }
  if(n===32)assert.equal(p.focus,0);
 }
 assert.equal(p.focus,-1);assert.equal(p.lockMix,0);
 assert(Math.abs(p.pose.commands.waist+p.pose.pelvisAngles[1])>25);
 console.log('Distant loss, rear camera blend and stationary soles OK');
}
// A right/left step jump should show opposite knees leading.
for(const side of [-1,1]){
 const p=rangeState(5.624,0);
 for(let i=0;i<68;i++)rangeAdvance(p,{side,evade:i===0,jump:i===21},rangeStep);
 const t=p.pose.targets;
 console.log('step jump',side,p.arc,t[side].step,t[-side].step);
 assert(p.arc==='float'&&t[side].step-t[-side].step>.36);
}
