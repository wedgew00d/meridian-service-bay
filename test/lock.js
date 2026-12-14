const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const source=['weight','gait','run','boost','jump','pilot','lock','range'].map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n');
const {rangeState,rangeAdvance,kiteRange,kiteAt,nearestKite,selectKite,arcDelta,kiteDirection,fieldLimit}=vm.runInNewContext(source+';({rangeState,rangeAdvance,kiteRange,kiteAt,nearestKite,selectKite,arcDelta,kiteDirection,fieldLimit})');
const dt=1/120;
for(const mode of ['hover','fast','hold','float']){
 for(const sign of [-1,1]){
  const p=rangeState(5.624,0);
  let drift=0;
  for(let i=0;i<2400;i++){
   const yaw=p.yaw;
   rangeAdvance(p,{side:sign,run:mode==='fast',boost:mode==='hold'&&i%480===0,boostHeld:mode==='hold'&&i%480<379,
    evade:mode==='float'&&i%100===0,jump:mode==='float'&&i%100===17},dt);
   drift=Math.max(drift,Math.abs(kiteRange(p)-34));
   assert(Math.abs(p.yaw-yaw)<.042&&p.history.length<=32);
  }
  assert(drift<.001&&sign*(p.yaw-Math.PI)>6.28);
  console.log(mode,sign,'20 s orbital drift',drift);
 }
}
function replay(hz){
 const p=rangeState(5.624,0);
 for(let i=0;i<8*hz;i++){
  const t=i/hz;
  rangeAdvance(p,{side:t<3?1:-1,forward:t<1?.25:0,boost:t===0||t===3,boostHeld:t<2||t>=3&&t<4,
   jump:t===1.5||t===4.5,focus:t===2?1:t===4?2:t===6?-1:t===7?0:undefined},1/hz);
 }
 return [p.x,p.z,p.y,p.v,p.yaw,p.camYaw,p.sustain,p.fuel,p.focus];
}
for(const hz of [24,30,60,90,144])assert.deepEqual(replay(hz),replay(120));
{
 const p=rangeState(5.624,0);
 rangeAdvance(p,{forward:1,boost:true,boostHeld:true},2);
 assert(kiteRange(p)>12.97&&kiteRange(p)<13.02);
 rangeAdvance(p,{side:1,evade:true},.135);
 assert(p.stepOpen&&p.v>24);
 rangeAdvance(p,{jump:true},.25);
 assert(p.arc==='float'&&p.y>1&&kiteRange(p)>12.97);
 const velocity=[p.vx,p.vy,p.vz],history=p.history;
 selectKite(p,-1);assert.deepEqual([p.vx,p.vy,p.vz],velocity);assert.equal(history,p.history);
}
for(const id of [1,2]){
 const p=rangeState(5.624,id);
 for(let i=0;i<4800;i++){
  const old=p.yaw;
  rangeAdvance(p,{forward:i<1800?1:0,side:i>1800?1:0,run:true},dt);
  const a=kiteAt(id,p.time);
  assert(Math.abs(arcDelta(Math.atan2(a.x-p.x,a.z-p.z)-p.yaw))<.044);
  assert(Math.abs(p.yaw-old)<.042&&Math.abs(p.x)<=fieldLimit&&Math.abs(p.z)<=fieldLimit&&kiteRange(p)>9);
 }
}
console.log('Rate independence, signed yaw, transitions, clearance and mobile targets OK');
{
 const p=rangeState(5.624,0);p.autoFocus=true;
 assert(kiteDirection(p,1)===1&&kiteDirection(p,-1)===2);
 p.x=94;p.z=10;p.yaw=p.camYaw=-Math.PI/2;
 rangeAdvance(p,{},.28);assert.equal(p.focus,0);
 rangeAdvance(p,{},.08);assert.equal(p.focus,1);
 p.x=0;p.z=104;p.yaw=p.camYaw=Math.PI;p.focus=0;
 rangeAdvance(p,{},.4);assert.equal(p.focus,-1);
 p.z=84;
 rangeAdvance(p,{},.12);assert.equal(p.focus,-1);
 rangeAdvance(p,{},.1);assert.equal(p.focus,0);
 selectKite(p,-1);p.autoFocus=false;
 rangeAdvance(p,{},1);assert.equal(p.focus,-1);
}
console.log('Directional selection, hysteresis, transfer and explicit release OK');
for(const id of [0,1,2]){
 for(const time of [0,1.3,4.7,13.2]){
  const p=rangeState(5.624,(id+1)%3);
  selectKite(p,-1);
  const a=kiteAt(id,time);
  Object.assign(p,{time,x:a.x,z:a.z+9,y:28,yaw:0,camYaw:0});
  // The nearest drone is directly behind, different from the previous lock.
  assert.equal(nearestKite(p),id);
  assert.equal(p.focus,-1);
  assert.equal(p.lastFocus,(id+1)%3);
 }
}
console.log('Nearest target independent of altitude, viewing direction and previous lock OK');
