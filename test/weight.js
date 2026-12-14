// Check the actual mass-response code at 120 Hz without a browser or a GPU.
const T=require('three'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=['arms','legs','weight','gait','run','boost','jump','kinematics','rig-at12'].map(k=>fs.readFileSync('src/'+k+'.js','utf8')).join('\n');
const {labClips,at12Profile,createBiped,driveClip}=vm.runInNewContext(source+'\n;({labClips,at12Profile,createBiped,driveClip})');
let samples=0,worst=0,hipDrop=0;
for(const ratio of [1,1.16]){
 const rig=createBiped(T,at12Profile(ratio));
 for(const index of [4,5,6]){
  const n=labClips[index].duration*120;
  const peaks=[];
  for(const m of [0,1,2]){
   const sample=t=>rig.sample(u=>driveClip(index,u,m),t);
   const initial=sample(0);
   let prev=initial,lo=1,hi=0,peak=0,when=0;
   for(let j=0;j<=n;j++){
    const f=sample(j/120);
    samples++;
    for(const s of [-1,1]){
     const c=f.contacts[s],a=initial.contacts[s];
     worst=Math.max(worst,f.reach[s],a.sole.distanceTo(c.sole),Math.abs(c.low),a.forward.distanceTo(c.forward));
     assert(f.joints['knee'+s].distanceTo(prev.joints['knee'+s])<.13,'knee discontinuity');
    }
    hipDrop=Math.max(hipDrop,-f.correction);
    assert(Number.isFinite(f.support));
    lo=Math.min(lo,f.support);hi=Math.max(hi,f.support);
    if(peak<f.values['knee1']){peak=f.values['knee1'];when=j/120}
    if(j===n){
     for(const [k,p] of Object.entries(f.joints)){
      assert(p.distanceTo(initial.joints[k])<1e-7,k);
      const around=p.clone().multiplyScalar(2).sub(prev.joints[k]).sub(sample(1/120).joints[k]);
      assert(around.length()<.004,k+' seam');
     }
    }
    prev=f;
   }
   peaks.push(when);
   if(index===5)assert(lo<.34&&hi>.66,[ratio,m,lo,hi]);
   const a=sample(.4775);sample(n/120*.97);const b=sample(.4775);
   assert.deepEqual(a.values,b.values);
   console.log('ratio',ratio,'clip',index,'mode',m,'left',Math.round(100*lo),Math.round(100*hi),'knee peak',peak.toFixed(1),when.toFixed(3));
  }
  if(index===6)assert(peaks[0]<peaks[1]&&peaks[1]<peaks[2]);
 }
}
assert(worst<1e-7);
console.log({samples,worst,hipDrop});
