// Inspect all transitions and the focus math without rendering.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const curve=fs.readFileSync('src/sequence.js','utf8');
const phase=fs.readFileSync('src/service.js','utf8').split('function makeService')[0];
const {cuts,N,sample}=vm.runInNewContext(phase+curve+'\n;({cuts:baySequence,N:reelLength,sample:reelPose})');
const dist=(a,b)=>Math.hypot(...a.map((n,i)=>n-b[i]));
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
  assert(shot.field>20&&shot.field<60&&shot.focus>.3&&shot.fade>=0&&shot.fade<=1);
  assert(shot.pos[1]>.55&&shot.pos[1]<13);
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
console.log('PASS rails, fades, fixed camera and focus. Peak sampled speed',max.toFixed(2),'m/s');
