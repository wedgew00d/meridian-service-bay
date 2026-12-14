// Inspect all transitions and the focus math without rendering.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const curve=fs.readFileSync('src/sequence.js','utf8');
const phase=fs.readFileSync('src/service.js','utf8').split('function makeService')[0];
const ignition=fs.readFileSync('src/ignition.js','utf8').split('const powerRig=')[0];
const {baySequence,startShots,N,reelPose,powerAt}=vm.runInNewContext(phase+curve+ignition+'\n;({baySequence,startShots,N:reelLength,reelPose,powerAt})');
const dist=(a,b)=>Math.hypot(...a.map((n,i)=>n-b[i]));
for(const power of [false,true]){
const cuts=power?startShots:baySequence;
const sample=(t,lock=false,rack=true)=>reelPose(t,lock,rack,power);
assert.equal(cuts.length,7);
const last=sample(N);assert.equal(last.fade,0);
assert.equal(sample(0).fade,0);
const samples=240;
let max=0;
for(let i=0;i<cuts.length;i++){
 const begin=cuts[i].at,end=cuts[i+1]?.at??N;
 let prior=null;
 for(let j=0;j<Math.round((end-begin)*samples);j++){
  const t=begin+j/samples,shot=sample(t);
  assert.equal(shot.i,i);
  assert([...shot.pos,...shot.aim,shot.field,shot.fade,shot.focus].every(Number.isFinite));
  if(power){
    const a=powerAt(t);
    assert(Object.values(a).every(Number.isFinite));
    assert.deepEqual(powerAt(t),a);
    assert(a.eye>=0 && a.eye<=1 && a.purge>=0 && a.purge<1.5);
  }
  assert(shot.field>20&&shot.field<60&&shot.focus>.3&&shot.fade>=0&&shot.fade<=1);
  assert(shot.pos[1]>(power ? .3 : .55)&&shot.pos[1]<13);
  assert(dist(shot.aim,shot.pos)>1.5);
  if(prior)max=Math.max(max,samples*dist(shot.pos,prior.pos));
  prior=shot;
 }
 assert(dist(sample(begin).pos,sample(end-.01).pos)>.45);
 assert.equal(dist(sample(begin,true).pos,sample(end-.01,true).pos),0);
 assert.equal(sample(begin,false,false).iris,0);
 assert.deepEqual(sample(begin),sample(begin));
}
assert(max<10);
console.log(power?'Cold start':'Inspection','PASS rails, fades, fixed camera and focus. Peak sampled speed',max.toFixed(2),'m/s');
}
assert.equal(powerAt(3).charge,0);
assert.equal(powerAt(10.45).eye,0);
assert.equal(powerAt(11.28).flash,1);
assert.equal(powerAt(15.68).eye,1);
assert(powerAt(6.83).clutch>.94);
assert(powerAt(14.87).purge>0);
