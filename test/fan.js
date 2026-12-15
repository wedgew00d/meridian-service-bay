// Deterministic replay and reach checks for the flight response and linked lasers.
const T=require('three'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=['arms','legs','weight','gait','run','boost','jump','pilot','lock','range','kinematics','rig-at12'].map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n');
const {rangeState,rangeAdvance,fanTape,skyTape,relayTape,rangeStep,echoLaunch,beamLevel,beamDelay,at12Profile,createBiped,bodyYaw,fanRange}=vm.runInNewContext(src+';({rangeState,rangeAdvance,fanTape,skyTape,relayTape,rangeStep,echoLaunch,beamLevel,beamDelay,at12Profile,createBiped,bodyYaw,fanRange})');
for(const hz of [24,30,60,90,120,144]){
 for(const distance of [fanRange-.01,fanRange,92]){
  const p=rangeState(5.624,0),f=p.combat;
  p.z=distance+9;
  for(let j=0;j<hz/2;j++)rangeAdvance(p,{attackHeld:true},1/hz);
  const fan=distance>=fanRange;
  assert.equal(f.auxShots,fan?6:4);
  if(fan){
   assert.equal(f.wingFollow,null);
   assert(f.wings.every(b=>b.fan&&b.target===0&&b.lit));
   assert.equal(new Set(f.wings.map(b=>b.birth)).size,3);
   assert.equal(new Set(f.wings.map(b=>b.bow.x)).size,6);
  }
  rangeAdvance(p,{focus:1},0);
  for(let j=0;j<2*hz;j++)rangeAdvance(p,{},1/hz);
  assert.equal(f.auxHits,fan?6:12);
  assert.equal(f.fanHits,fan?6:0);assert.equal(f.wings.length,0);
  assert.equal(f.power[1],0);
 }
}
console.log('72 m boundary, three pairs, steering after lock change and cleanup at 24–144 Hz OK');
for(const ratio of [1,1.16])for(const tape of [fanTape,skyTape,relayTape]){
 const rig=createBiped(T,at12Profile(ratio));
 const a=rangeState(rig.profile.scale,0),b=rangeState(rig.profile.scale,0);
 a.autoFocus=b.autoFocus=true;b.dynamicPose=false;b.poseMix=0;
 let diff=0,peak=0,floor=0,armed=false,prev;
 for(let tick=0;tick<576;tick++){
  const input=tape(tick);
  for(const p of [a,b])rangeAdvance(p,input,rangeStep);
  for(const k of ['x','y','z','vx','vy','vz','fuel','focus','air','arc','autoJet','stepCount','landings','faceOffset'])
   assert.equal(a[k],b[k],k+' at '+tick);
  for(const k of ['shots','chargeTicks','beams','hits','beamHits','auxShots','auxHits','fanHits','echoHits','run','report'])
   assert.equal(a.combat[k],b.combat[k],k+' at '+tick);
  diff=Math.max(diff,Math.abs(a.pose.targets[1].step-b.pose.targets[1].step));
  const frame=rig.sample(()=>a.pose,a.time);
  for(const s of [-1,1]){
   assert(frame.reach[s]<1e-6,'reach '+ratio+' '+tick+' '+frame.reach[s]);
   floor=Math.min(floor,frame.contacts[s].low);
   if(prev){
    const d=frame.joints['ankle'+s].clone().sub(prev.frame.joints['ankle'+s]);
    d.y-=a.y-prev.y;peak=Math.max(peak,d.length());
   }
  }
  prev={frame,y:a.y};
  if(tape===fanTape){
   const f=a.combat;
   if(f.beam){
    const echo=f.wings.filter(w=>w.echo);
    if(echo.length){
     if(f.beam.tick<echoLaunch)assert(echo.every(b=>!b.lit));
     if(f.beam.tick===echoLaunch){
      assert.equal(beamLevel((f.beam.tick-beamDelay)*rangeStep),0);
      assert(beamLevel((f.beam.tick-1-beamDelay)*rangeStep)>0);
      assert.equal(echo.length,4);assert(echo.every(b=>b.lit&&b.target===2));armed=true;
     }
    }
   }
  }
 }
 assert(diff>.06&&floor> -1e-6&&peak<.43,[diff,floor,peak]);
 if(tape===fanTape){
  const f=a.combat;
  assert(armed);assert.equal(f.shots,23);assert.equal(f.hits,23);
  assert.equal(f.fanHits,6);assert.equal(f.echoHits,4);assert.equal(f.beamHits,1);
  assert.equal(f.auxHits,10);assert.equal(f.wings.length,0);
  assert.equal(f.power[2],23+3*6+18+2*4);
 }
 console.log(ratio,tape.name,'576 identical flight and attack ticks, max local ankle step',peak.toFixed(3));
}
for(const support of [true,false]){
 const p=rangeState(5.624,0),f=p.combat;
 rangeAdvance(p,{attackHeld:true},1.55);
 rangeAdvance(p,{},.13);
 f.support=support;
 rangeAdvance(p,{focus:2},1.8);
 assert.equal(f.echoHits,support?4:0);assert.equal(f.power[2],0);
}
console.log('Charge release keeps its target. Disabling link before staging suppresses echoes.');
