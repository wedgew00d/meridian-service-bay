const T=require('three'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=['arms','legs','weight','gait','run','boost','jump','kinematics','rig-at12'].map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n');
const {at12Profile,createBiped,driveClip,labClips}=vm.runInNewContext(source+'\n;({at12Profile,createBiped,driveClip,labClips})');
// Actual IK, pad contact, trajectory and thrust envelopes over full clips.
let frames=0,slip=0,miss=0,under=0,maxKnee=0;
const axis=new T.Vector3(0,1,0);
for(const ratio of [1,1.16]){
 const p=at12Profile(ratio),rig=createBiped(T,p),[w,l,depth]=p.pad;
 for(const index of [16,17,18])for(const mode of [0,1,2])for(const gain of [.75,1,1.15]){
  const clip=labClips[index];
  const sample=t=>rig.sample(u=>driveClip(index,u,mode,gain,p.scale),t);
  const start=sample(0),end=sample(clip.duration);
  assert(Math.abs(end.travel-start.travel-clip.metres)<1e-7);
  assert(start.gait.speed===0&&end.gait.speed===0);
  let prev=start,peak=0,apex=0,hits=0,air=false;
  for(let i=0;i<=Math.round(clip.duration*120);i++){
   const t=i/120,f=sample(t),{boost,inAir,speed,jump}=f.gait;
   assert(speed>=0&&f.travel>=prev.travel-1e-9);
   assert(Math.abs(speed-prev.gait.speed)<.73);
   peak=Math.max(peak,jump.height);
   if(inAir)apex++;
   assert(jump.height>=0&&jump.height<=jump.max+1e-8);
   if(inAir){
    const before=sample(t-.00001),after=sample(t+.00001);
    assert(Math.abs((after.travel-before.travel)/.00002-speed)<1e-6);
    assert(Math.abs((after.gait.jump.height-before.gait.jump.height)/.00002-jump.vy)<.0001);
   }
   if(clip.hold&&Math.abs(t-clip.apex)<.6)assert.equal(jump.vy+0,0);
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
  assert.equal(apex,Math.round(clip.air*120)-1);
  assert(Math.abs(peak-9.81*gain*clip.rise**2/2)<1e-7);
  for(const key in start.values)assert(Math.abs(start.values[key]-end.values[key])<1e-7);
  const a=sample(clip.apex),b=sample(clip.ground);
  assert.equal(b.gait.boost.impact,1);
  assert.deepEqual(a.values,sample(clip.apex).values);
  assert.equal(end.gait.boost.wake,0);
  assert.equal(end.gait.boost.heat,0);
  const loaded=sample(clip.ground+.2);
  assert(loaded.centroid.y<end.centroid.y-.45*gain);
  assert(loaded.values.knee1>end.values.knee1+20);
  if(mode===2&&gain===1)console.log(ratio,clip.code,'height',peak.toFixed(3),'air',clip.air.toFixed(3));
 }
}
console.log({frames,slip,miss,under,maxKnee});
assert(slip<1e-6&&miss<1e-6&&under>-.00001&&maxKnee<.1);
