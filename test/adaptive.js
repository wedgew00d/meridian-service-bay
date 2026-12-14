// Reproduce automatic quality transitions without depending on host GPU speed.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const {qualityTracker,budget}=vm.runInNewContext(fs.readFileSync('src/adaptive.js','utf8')+'\n;({qualityTracker,budget})');
for(const ms of [false,true]){
 let tier=0;
 const q=qualityTracker(),last=budget(0,ms).last;
 function frames(fps,n=1,run=true){
  for(let k=0;k<n;k++)tier=q.step(tier,last,fps,run);
  return tier;
 }
 assert.equal(frames(1,2),0);
 assert.equal(frames(60),0);
 assert.equal(frames(12,2),1);
 assert.equal(budget(tier,ms).scale,1);
 assert.equal(budget(tier,ms).ms,ms);
 assert.equal(frames(60,4),1);
 assert.equal(frames(60,1,false),1);
 assert.equal(frames(60,5),0);
 for(let i=1;i<=last;i++){
  const old=budget(i-1,ms);
  assert.equal(frames(17,3),i);
  const plan=budget(tier,ms);
  assert.ok(plan.scale<=old.scale);
  assert.ok(plan.ms===old.ms||plan.scale===old.scale);
  assert.ok(ms||!plan.ms);
 }
 assert.equal(frames(5,8),last);
 assert.equal(frames(38,20),last);
 assert.equal(frames(60,5*last),0);
 console.log('PASS adaptive quality, warmup, fallback and recovery. MSAA:',ms);
}
