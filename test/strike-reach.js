// Run the recorded inputs using the actual animated hand, not a central emitter.
const T=require('three'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=['arms','legs','weight','gait','run','boost','jump','pilot','lock','range','kinematics','rig-at12'].map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n');
const hand=fs.readFileSync('src/pulse-view.js','utf8').split('function shoulderSocket')[0];
const {rangeState,rangeAdvance,rangeStep,actionTape,selectKite,kiteAt,bladeTarget,at12Profile,createBiped,pulseSocket}=vm.runInNewContext(src+'\n'+hand+'\n;({rangeState,rangeAdvance,rangeStep,actionTape,selectKite,kiteAt,bladeTarget,at12Profile,createBiped,pulseSocket})');
for(const slim of [false,true])for(const ratio of [1,1.16]){
 const rig=createBiped(T,at12Profile(ratio,slim));
 let cases=0,miss=0,lowest=Infinity,gap=0;
 for(const id of [0,1,2])for(const t of [0,3,6,10,16])
 for(const side of [-1,0,1])for(const d of [10,14,18,20])for(const height of [0,6,9]){
  const p=rangeState(rig.profile.scale,id,slim),a=kiteAt(id,t);
  p.time=t;p.air=!!height;p.y=height;p.x=a.x+d*side;p.z=a.z+(side?0:d);
  selectKite(p,id,true);if(bladeTarget(p)<0)continue;
  p.socket=x=>{
   const b=x.combat.blade;
   // Only the contact tick needs FK in this sweep. test/action.js samples the entire stroke.
   if(b.tick!==b.hit||b.scored)return {x:p.x,y:p.y+7.6,z:p.z};
   const frame=rig.sample(()=>x.pose,x.time);
   for(const s of [-1,1]){lowest=Math.min(lowest,frame.contacts[s].low);gap=Math.max(gap,frame.reach[s])}
   return pulseSocket(x,frame);
  };
  cases++;
  for(let i=0;i<3;i++)rangeAdvance(p,{attack:true},.3);
  rangeAdvance(p,{},.32);
  if(p.combat.cutHits!==3){miss++;if(miss<4)console.log('miss',ratio,id,t,side,d,height,p.combat.power[id])}
 }
 console.log({slim,ratio,cases,miss,lowest,gap});
 assert(cases===513&&miss===0&&lowest>=-1e-6&&gap<1e-6);
}
