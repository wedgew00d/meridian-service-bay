const T=require('three'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=['arms','legs','weight','gait','kinematics','rig-at12'].map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n');
const {at12Profile,createBiped,driveClip,labClips}=vm.runInNewContext(source+'\n;({at12Profile,createBiped,driveClip,labClips})');
// Evaluate geometric contact, not just the requested foot target. Transform
// the lowest shoe corner back to deck space through the actual IK result.
let samples=0,slip=0,low=0,miss=0,drop=0,knee=0,support=0;
const at=(p,f)=>p.clone().add(new T.Vector3(0,0,f.travel));
for(const ratio of [1,1.16]){
 const profile=at12Profile(ratio),rig=createBiped(T,profile);
 const [w,l,z]=profile.pad;
 for(const stride of [.75,1,1.15])for(const mode of [0,1,2])for(const index of [7,8,9]){
  const clip=labClips[index],sample=t=>rig.sample(u=>driveClip(index,u,mode,stride),t);
  const start=sample(0),end=sample(clip.duration),forward=sample(clip.reverse?7.2:clip.duration);
  assert(Math.abs(end.travel-(clip.reverse?start.travel:-start.travel))<1e-8);
  assert(Math.abs(forward.travel-start.travel-(clip.count-1)*start.gait.step)<1e-8);
  let prev=start,hits=0;
  for(let i=0;i<=Math.round(clip.duration*120);i++){
   const f=sample(i/120);
   samples++;
   assert(Number.isFinite(f.support)&&f.support>=0&&f.support<=1);
   assert(Math.abs(Math.min(f.contacts[-1].low,f.contacts[1].low))<1e-7);
   assert(Math.abs(f.travel-prev.travel)<.031);
   drop=Math.max(drop,Math.abs(f.correction));
   for(const s of [-1,1]){
    const c=f.contacts[s],b=prev.contacts[s];
    miss=Math.max(miss,f.reach[s]);low=Math.min(low,c.low);
    knee=Math.max(knee,f.joints['knee'+s].distanceTo(prev.joints['knee'+s]));
    if(c.stage==='swing'){
     if(c.low>.60)support=Math.max(support,Math.abs(f.centroid.x-f.contacts[-s].centre.x));
     continue;
    }
    if(b.stage==='swing')hits++;
    else if(i>0)slip=Math.max(slip,c.anchor.distanceTo(b.anchor));
    if(c.stage==='flat')slip=Math.max(slip,at(c.sole,f).distanceTo(c.anchor));
    else {
     const front=c.stage==='toe'?1:-1;
     const x=-front*w*s;
     const edge=at(c.centre,f).addScaledVector(c.across,x).addScaledVector(c.forward,front*l);
     const bind=new T.Vector3(x,0,z+front*l).applyAxisAngle(new T.Vector3(0,1,0),s*profile.toeOut);
     slip=Math.max(slip,edge.distanceTo(bind.add(c.anchor)));
    }
   }
   prev=f;
  }
  assert.equal(hits,clip.count*(clip.reverse?2:1));
  if(clip.reverse)for(const id in start.joints)assert(start.joints[id].distanceTo(end.joints[id])<1e-7);
  if(mode===2&&stride===1&&index===7)console.log({ratio,step:start.gait.step,span:forward.travel-start.travel,speed:sample(3).gait.speed});
 }
}
console.log({samples,slip,low,miss,drop,knee,support});
assert(slip<1e-7&&low> -1e-7&&miss<1e-7);
assert(knee<.18&&drop<.35);
