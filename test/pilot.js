const T=require('three'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=['arms','legs','weight','gait','run','boost','jump','pilot','lock','range','kinematics','rig-at12'].map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n');
const {at12Profile,createBiped,pilotState,pilotAdvance,pilotStatus,pilotLimit,pilotStep,pilotTape}=vm.runInNewContext(source+'\n;({at12Profile,createBiped,pilotState,pilotAdvance,pilotStatus,pilotLimit,pilotStep,pilotTape})');
const exercise=t=>({axis:t<3.7?1:t<4.5?0:t<7.5?-1:0,run:t>.6&&t<3.7||t>5.8&&t<7,
 boost:t===1.35||t===3||t===5,jump:t===1.95||t===6});
function measure(ratio,random,seed=43){
 const p=at12Profile(ratio),rig=createBiped(T,p),ctrl=pilotState(p.scale);
 let prev=null,worst=0,miss=0,floor=0,slide=0,index=0,ankle=0,speed=0,lo=12,hi=-12;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const states=new Set();let input={},peak=0;
 for(let i=0;i<(random?13000:1200);i++){
  const t=i/120;
  if(random){
   if(i%43===0)input={axis:Math.floor(3*rand())-1,run:rand()>.35};
   input.jump=rand()<.008;input.boost=rand()<.011;
  }else input=exercise(t);
  const pose=pilotAdvance(ctrl,input,1/120),f=rig.sample(()=>pose,t);
  const state=pilotStatus(ctrl);states.add(state);
  speed=Math.max(speed,Math.abs(ctrl.v));lo=Math.min(lo,ctrl.z);hi=Math.max(hi,ctrl.z);
  for(const s of [-1,1]){
   const c=f.contacts[s];
   ankle=Math.max(ankle,f.values['ankle'+s]);
   floor=Math.min(floor,c.low);miss=Math.max(miss,f.reach[s]);
   if(prev){
    const b=prev.contacts[s];
    if(c.stage!=='swing'&&b.stage!=='swing')slide=Math.max(slide,c.anchor.distanceTo(b.anchor));
    for(const name of ['knee','ankle','hip','wrist']){
     const d=f.joints[name+s].distanceTo(prev.joints[name+s]);
     if(d>worst){worst=d;index=[name,s,t,state,ctrl.act,ctrl.age,ctrl.land]}
    }
   }
  }
  if(!random&&i%30===0&&i<950)peak=Math.max(peak,ctrl.pose.walk.jump?.height||0);
  prev=f;
 }
 console.log('Pilot',ratio,random?'random':'sequence',{worst,index,miss,floor,slide,ankle,speed,lo,hi,landings:ctrl.landings});
 assert(miss<1e-6 && floor>-1e-6 &&slide<1e-6);
 assert(ankle<=49 && worst<.43);
 assert(lo>=-pilotLimit&&hi<=pilotLimit&&speed<=10.851);
 if(!random){
  for(const state of ['walk','run','boost','launch','rise','apex','dash','fall','land','brake'])assert(states.has(state),state);
  assert(peak>3.13);
  assert(ctrl.landings===2 && ctrl.v===0);
 }
}
for(const ratio of [1,1.16])for(const rand of [false,true])measure(ratio,rand)

// Fixed-step input sampling must produce the same state on different displays.
function replay(hz){
 const p=pilotState();
 for(let n=0;n<5*hz;n++){
  const t=n/hz;
  pilotAdvance(p,{axis:t<2?1:t>=3&&t<4?-1:0,run:t>=.5&&t<2,
   boost:t===1,jump:t===1.5},1/hz);
 }
 return [p.z,p.v,p.time,p.stepCount,p.landings,p.pose.commands.pitch];
}
for(const hz of [24,30,60,90,144])assert.deepEqual(replay(hz),replay(120));
const v=pilotState();
for(let i=0;i<576;i++)pilotAdvance(v,pilotTape(i),pilotStep);
assert.equal(pilotStatus(v),'idle');assert.equal(v.landings,1);
assert(v.z>6&&v.z<7);
// Just before touchdown, queue a second jump and check one air jet per flight.
const a=pilotState();
pilotAdvance(a,{jump:true},.4);
pilotAdvance(a,{boost:true},.32);
pilotAdvance(a,{boost:true},.89);
assert(a.airJet>1.1);
pilotAdvance(a,{},.085);
pilotAdvance(a,{jump:true},.395);
assert.equal(a.act,'jump');assert.equal(a.landings,1);
console.log('Fixed step, input tape, jump buffer and air jet OK');
// The laboratory lane holds the high-thrust pose only as far as its brake zone.
const held=pilotState();
pilotAdvance(held,{boost:true,boostHeld:true},1.1);
assert.equal(pilotStatus(held),'boost');assert(held.v>10);
pilotAdvance(held,{boostHeld:true},2);
assert.equal(held.v,0);assert(held.z<=pilotLimit&&held.landings===1);
const jet=pilotState();
pilotAdvance(jet,{jump:true},.3);
pilotAdvance(jet,{boost:true,boostHeld:true},.75);
assert.equal(pilotStatus(jet),'dash');
pilotAdvance(jet,{},.3);assert.notEqual(pilotStatus(jet),'dash');
pilotAdvance(jet,{boost:true,boostHeld:true},.05);
assert.notEqual(pilotStatus(jet),'dash');
console.log('Held lane thrust, boundary braking and air jet release OK');
