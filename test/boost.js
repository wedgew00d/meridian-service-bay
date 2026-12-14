const T=require('three'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=['arms','legs','weight','gait','run','boost','jump','kinematics','rig-at12'].map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n');
const {at12Profile,createBiped,driveClip,labClips}=vm.runInNewContext(source+'\n;({at12Profile,createBiped,driveClip,labClips})');
// Evaluate the actual IK outputs against the fixed deck. Distance on a boost
// is selected in metres, so both test profiles share one world trajectory.
let frames=0,slip=0,miss=0,under=0,maxKnee=0;
const axis=new T.Vector3(0,1,0);
for(const ratio of [1,1.16]){
 const p=at12Profile(ratio),rig=createBiped(T,p),[w,l,depth]=p.pad;
 for(const index of [13,14,15])for(const mode of [0,1,2])for(const gain of [.75,1,1.15]){
  const clip=labClips[index];
  const sample=t=>rig.sample(u=>driveClip(index,u,mode,gain,p.scale),t);
  const start=sample(0),end=sample(clip.duration);
  assert(Math.abs(end.travel-start.travel-clip.metres*gain)<1e-7);
  assert(start.gait.speed===0&&end.gait.speed===0);
  let prev=start,peak=0,hi=0,lo=0,hits=0,air=false;
  for(let i=0;i<=Math.round(clip.duration*120);i++){
   const t=i/120,f=sample(t),{boost,inAir,speed}=f.gait;
   assert(speed>=0&&f.travel>=prev.travel-1e-9);
   assert(Math.abs(speed-prev.gait.speed)<.73);
   peak=Math.max(peak,speed);hi=Math.max(hi,boost.accel);lo=Math.min(lo,boost.accel);
   if(air&&!inAir)hits++;
   air=inAir;frames++;
   const y=Math.min(f.contacts[-1].low,f.contacts[1].low);
   assert(inAir?y>1e-10&&f.support===null:Math.abs(y)<1e-7&&Number.isFinite(f.support));
   assert([boost.drive,boost.glide,boost.brake,boost.wake,boost.heat].every(n=>n>=-1e-8&&n<=1.00001));
   for(const s of [-1,1]){
    const c=f.contacts[s],b=prev.contacts[s];
    under=Math.min(under,c.low);
    miss=Math.max(miss,f.reach[s]);
    maxKnee=Math.max(maxKnee,f.joints['knee'+s].distanceTo(prev.joints['knee'+s]));
    if(c.stage==='swing')continue;
    if(b.stage!=='swing')slip=Math.max(slip,c.anchor.distanceTo(b.anchor));
    const tip=c.stage==='toe'?1:c.stage==='heel'?-1:0;
    const expected=c.anchor.clone(),point=c.sole.clone();
    if(tip){
      const x=-tip*w*s;
      expected.add(new T.Vector3(x,0,depth+tip*l).applyAxisAngle(axis,s*p.toeOut));
      point.copy(c.centre).addScaledVector(c.across,x).addScaledVector(c.forward,tip*l);
    }
    point.z+=f.travel;slip=Math.max(slip,expected.distanceTo(point));
   }
   prev=f;
  }
  assert.equal(hits,1);
  const a=sample(1.08);sample(clip.duration);assert.deepEqual(a.values,sample(1.08).values);
  assert(hi>0&&lo<0&&peak>6);
  if(mode===2&&gain===1)console.log(ratio,clip.code,'m/s',peak.toFixed(3),'G',(hi/9.81).toFixed(3),(lo/9.81).toFixed(3));
 }
}
console.log({frames,slip,miss,under,maxKnee});
assert(slip<1e-7&&miss<1e-7&&under> -1e-7&&maxKnee<.18);
