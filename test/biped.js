const T=require('three'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=['arms','legs','weight','gait','run','boost','jump','kinematics','rig-at12'].map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n');
const {at12Profile,createBiped,driveClip,labClips}=vm.runInNewContext(source+'\n;({at12Profile,createBiped,driveClip,labClips})');
for(const ratio of [1,1.16]){
 const profile=at12Profile(ratio),rig=createBiped(T,profile);
 let peakGap=0,drift=0,floor=0,steps=0,angles={},support=0;
 for(let [i,clip] of labClips.entries()){
  const fn=t=>driveClip(i,t),neutral=rig.sample(fn,0);
  for(let j=0;j<=clip.duration*60;j++){
   const t=j/60,r=rig.sample(fn,t);
   steps++;
   for(let l of rig.legs){
    const {s,a,b}=l,p=r.joints;
    peakGap=Math.max(peakGap,Math.abs(a-p['hip'+s].distanceTo(p['knee'+s])),Math.abs(b-p['knee'+s].distanceTo(p['ankle'+s])));
    drift=Math.max(drift,r.reach[s]);
    const c=r.contacts[s];
    floor=Math.min(floor,c.low);
    if(c.low>.85)support=Math.max(support,Math.abs(r.centroid.x-r.contacts[-s].centre.x));
   }
   for(let [key,n] of Object.entries(r.values)){
    const name=key.replace(/-?1$/,''),range=angles[name]??=[0,0];
    range[0]=Math.min(range[0],n);range[1]=Math.max(range[1],n);
   }
   if(j===clip.duration*60)for(let key in r.joints)assert(r.joints[key].distanceTo(neutral.joints[key])<1e-8);
  }
 }
 console.log({ratio,steps,peakGap,drift,floor,support,angles:Object.fromEntries(Object.entries(angles).map(([k,v])=>[k,v.map(n=>+n.toFixed(2))]))});
 assert(peakGap<1e-6&&drift<1e-6&&floor>-.00001);
 for(let [k,[lo,hi]] of Object.entries(angles)){
  assert(lo>=profile.limits[k][0]-1e-5&&hi<=profile.limits[k][1]+1e-5,k);
 }
}

// A synthetic non-uniform bind pose. This catches lengths or joint centres
// accidentally copied into clip curves, independently of the longer leg fixture.
{
 const p=at12Profile(1.08);
 Object.assign(p.centres,{knee:[1.72,3.49,.41],shoulder:[2.995,10.07,-.18],elbow:[3.728,8.7,.3],wrist:[4.16,5.68,.48]});
 const rig=createBiped(T,p);
 let drift=0;
 for(const [index,c] of labClips.entries()){
  const fn=t=>driveClip(index,t);let prev=null;
  for(let i=0;i<=c.duration*60;i++){
   const f=rig.sample(fn,i/60),j=f.joints;
   for(const s of [-1,1]){
    const len=(a,b)=>Math.hypot(...p.centres[a].map((v,n)=>v-p.centres[b][n]));
    for(const [a,b] of [['shoulder','elbow'],['elbow','wrist'],['hip','knee'],['knee','ankle']])
     assert(Math.abs(j[a+s].distanceTo(j[b+s])-len(a,b))<1e-8);
    drift=Math.max(drift,f.reach[s]);
    if(prev)assert(prev['knee'+s].distanceTo(j['knee'+s])<.18);
   }
   prev=j;
  }
 }
 assert(drift<1e-6);
 const fk=rig.sample(t=>driveClip(1,t),.4,{knee1:130,'ankle-1':-81,neck:300},false);
 assert.equal(fk.values.knee1,96);assert.equal(fk.values['ankle-1'],-23);assert.equal(fk.values.neck,54);
 console.log('Synthetic joint offsets, continuity and FK clamping OK. Max IK error',drift);
}
