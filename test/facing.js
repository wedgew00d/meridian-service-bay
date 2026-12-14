// Flight-deck heading should never feed back into steering, lock or energy.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=['weight','gait','run','boost','jump','pilot','lock','range'].map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n');
const {rangeState,rangeAdvance,rangeStep,arcDelta,bodyYaw,selectKite,facingTape}=vm.runInNewContext(src+';({rangeState,rangeAdvance,rangeStep,arcDelta,bodyYaw,selectKite,facingTape})');
const deg=Math.PI/180;
const error=(p,angle)=>Math.abs(arcDelta(bodyYaw(p)-p.yaw-angle))/deg;
for(const focus of [-1,0])for(const facing of ['auto','guard','fixed']){
 for(const [side,forward,heading] of [[1,0,-90],[-1,0,90],[0,-1,180],[0,1,0],[-1,-1,135],[1,1,-45]]){
  const p=rangeState(5.624,focus);p.facing=facing;
  const turn=facing==='auto'||(facing==='guard'&&focus<0);
  let first=null;
  for(let i=0;i<36;i++){
   const yaw=bodyYaw(p);
   rangeAdvance(p,{side,forward,boost:!i,boostHeld:true},rangeStep);
   assert(Math.abs(arcDelta(bodyYaw(p)-yaw))<.17);
   if(first===null&&error(p,heading*deg)<5)first=i+1;
  }
  const expected=turn?heading:0;
  assert(error(p,expected*deg)<1,[facing,focus,side,forward,heading,p.faceOffset/deg]);
  if(turn&&heading){
   assert(p.hullDrive>.95&&Math.abs(p.hullBank)<.05);
   if(focus===0&&side&&forward===0)assert(p.pose.commands.neck*side>10);
   if(focus===0&&[180,90,-90].includes(heading))console.log(heading,'degrees, within 5 degrees at',first,'ticks');
  }
  rangeAdvance(p,{},.9);assert(error(p,0)<.1);
 }
}
for(const facing of ['auto','guard','fixed']){
 const p=rangeState(5.624,0);p.facing=facing;
 rangeAdvance(p,{side:1,evade:true},.23);
 assert(error(p,0)<.01);
 rangeAdvance(p,{side:1,jump:true},.25);
 assert(p.arc==='float'&&error(p,0)<.01);
}
{
 const p=rangeState();
 rangeAdvance(p,{side:1,boost:true,boostHeld:true},.36);
 assert(error(p,-90*deg)<1);
 selectKite(p,0);
 rangeAdvance(p,{side:1,boostHeld:true},.38);
 assert(p.focus===0&&error(p,0)<1);
 rangeAdvance(p,{side:1,boostHeld:true},.45);
 assert(p.focus===0&&error(p,-90*deg)<1);
 selectKite(p,1);
 rangeAdvance(p,{side:1,boostHeld:true},.35);
 assert(error(p,0)<1);
}
{
 const p=rangeState();
 for(let i=0;i<92;i++){
  const prev=bodyYaw(p);
  rangeAdvance(p,{boost:i===0,boostHeld:true,forward:-1,side:i%2?-.012:.012},rangeStep);
  assert(Math.abs(arcDelta(bodyYaw(p)-prev))<.14);
  if(i>33)assert(error(p,Math.PI)<1);
 }
}
const a=rangeState(),b=rangeState();b.facing='fixed';
for(let i=0;i<576;i++){
 const input=facingTape(i);
 for(const p of [a,b])rangeAdvance(p,input,rangeStep);
 for(const prop of ['x','z','vx','vz','yaw','camYaw','bank','sustain','fuel','focus','v','y'])
  assert.equal(a[prop],b[prop],prop);
 assert.deepEqual(a.history,b.history);
 if(i===86)assert(a.autoJet&&error(a,-90*deg)<.1);
 if(i===250)assert(error(a,Math.PI)<.5);
 if(i===420)assert(error(a,90*deg)<.1);
}
assert.equal(a.faceOffset,0);
console.log('Facing modes, steps, lock acquisition, rear seam, identical paths, camera, fuel and smoke OK');
