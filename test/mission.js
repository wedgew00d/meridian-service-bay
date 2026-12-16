// Run without a renderer, using the same articulated equipment and flight chain.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const T=require('three'),lab={ratio:1.16},cam=new T.PerspectiveCamera(52,16/9,.05,680);
const files='geometry arms legs weight gait run boost jump pilot lock range encounter sparring impact rival obstacles flights mission kinematics rig-at12 kit range-view mission-view impact-view';
const source=files.split(' ').map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n')+
 fs.readFileSync('src/pulse-view.js','utf8').split('// One instanced HDR pass')[0];
const api=vm.runInNewContext(source+`
;({at12Profile,createBiped,rangeState,rangeAdvance,rangeStep,attachKit,pulseSocket,
 dorsalSocket,shoulderSocket,openMission,missionInput,missionReport,arrival,formations,rushFormations,wingSpread,releaseBeam,attackEdge,
 openDrill,openDuel,openRival,selectKite,kiteLive,newKite,sendFormation,intercept,pilotImpact,rangeCamera})`,
 {T,lab,cam,cockpit:{motion:true,az:0},pilotBindings:{},innerHeight:process.argv[2]==='--trace'?360:810,uniforms:{shotFocus:{}},dirty:false});
function create(brief=false,rush=false,wide=false){
 const rig=lab.rig=api.createBiped(T,api.at12Profile(1.16,true));
 const p=api.rangeState(rig.profile.scale,-1,true);
 Object.assign(p,{socket:api.pulseSocket,auxSocket:api.shoulderSocket,backSocket:api.dorsalSocket});
 api.attachKit(p);api.openMission(p,brief,true,rush,wide);
 return p;
}
// Run this same script with either source tree as the working directory.
// Playback uses the simulation camera before projection, not optical flow.
if(process.argv[2]==='--trace'){
 const p=create(),rows=[],previous=cam.quaternion.clone();
 for(let tick=1;tick<=2168;tick++){
  const right=tick>1712;
  api.rangeAdvance(p,{attackHeld:true,side:+right,boost:tick===1713,boostSide:1,boostHeld:right},api.rangeStep);
  api.rangeCamera(p,false);
  const degrees=previous.angleTo(cam.quaternion)*180/Math.PI;
  if(tick>=1640)rows.push({tick,degrees,yaw:p.yaw,x:p.x,z:p.z,phase:p.mission.phase});
  previous.copy(cam.quaternion);
 }
 fs.writeFileSync(process.argv[3],JSON.stringify(rows));
 process.exit(0);
}
function run(mode,hz=120,rush=false,wide=false){
 const p=create(false,rush,wide),m=p.mission,phases=[];
 let last=-1,n=0,acc=0,dive=false,brake=false,handoff=false;
 const slots=[0,1,2].map(()=>({nearest:0,count:0}));
 for(let f=0;f<hz*58&&!m.report;f++){
  acc+=120;
  while(acc>=hz&&!m.report){
   const d=p.duel,x=p.x,z=p.z;
   const input=mode==='demo'?api.missionInput(p):mode==='held'?{attackHeld:true}:{};
   api.rangeAdvance(p,input,api.rangeStep);n++;acc-=hz;
   if(m.phase!==phases.at(-1))phases.push(m.phase);
   assert(m.kills>=last&&m.kills<=m.total);last=m.kills;
   if(p.focus>=0)assert(api.kiteLive(p,p.focus));
   if(m.phase==='alarm'&&m.approach){
    const h=m.approach;
    assert(!p.ace&&p.focus<0&&h.trail.length<=32);
    if(h.y>45)dive=true;
    if(h.touch&&h.y<1.1)brake=true;
   }
   if(p.ace&&!handoff){
    const h=m.approach,e=p.ace.unit;
    assert(dive&&brake&&h.touch);
    assert(Math.hypot(h.x-e.x,h.y-e.y,h.z-e.z)<.01,'jump on pilot handoff');
    handoff=true;
   }
   if(wide){
    // XZ nearest neighbours sampled at 10 Hz while at least 12 are alive.
    if(hz===120&&(n-1)%12===0&&!p.ace&&!m.nav&&!m.deadline){
     const alive=d.pilots.filter((q,j)=>!p.arena.units[j].dead);
     const s=slots[m.group];
     if(alive.length>=12)for(const q of alive){
      let gap=Infinity;
      for(const r of alive)if(q!==r)gap=Math.min(gap,Math.hypot(r.x-q.x,r.z-q.z));
      s.nearest+=gap;s.count++;
     }
    }
    assert(Math.hypot(x-p.x,z-p.z)<2,'movement discontinuity');
    assert(p.arena.scrap.length<=96&&p.arena.units.length<=48);
    if(m.nav)assert.equal(p.focus,-1);
   }
   assert(Math.abs(p.x)<=p.bound&&Math.abs(p.z)<=p.depth&&p.y>=0&&p.y<=28);
   if(p.ace){
    assert.equal(m.kills,m.total);assert.equal(p.ace.unit.bound,p.bound);assert.equal(p.ace.unit.depth,p.depth);
    assert(Math.abs(p.ace.unit.time-p.time)<1e-6);
   }
   assert(d.hp>=0&&d.hp<=120&&d.shield>=0&&d.shield<=60);
  }
 }
 assert(m.report,mode+' stalled');
 if(m.report.win)assert(handoff);
 if(wide&&hz===120&&mode==='demo'){
  const spacing=slots.map(s=>s.nearest/s.count);
  console.log('SKYWAY mean nearest (m)',spacing.map(x=>x.toFixed(2)));
  assert(spacing.every(x=>x>13&&x<21),'squad collapsed or spread too far');
 }
 const t=p.time;
 api.rangeAdvance(p,{attack:true,boost:true},2);assert.equal(t,p.time);
 console.log(mode,hz,'Hz',n,phases.join('/'),JSON.stringify(m.report));
 return {m,n,phases};
}
const brief=create(true);
api.rangeAdvance(brief,{attackHeld:true},30);
assert.equal(brief.time,0);assert.equal(brief.combat.shots,0);assert.equal(brief.bound,160);
const ref=run('demo');
assert(ref.m.report.win&&ref.m.report.rank==='S'&&ref.m.report.kills===9);
assert.deepEqual(ref.phases,['sweep','inbound','reinforce','inbound','reinforce','alarm','boss','clear']);
for(const hz of [24,60,144]){
 const out=run('demo',hz);assert.equal(out.n,ref.n);assert.deepEqual(out.m.report,ref.m.report);
}
const held=run('held');
assert.equal(held.m.kills,9);assert.equal(held.m.result,'loss');
const idle=run('idle');assert.equal(idle.m.kills,0);assert(!idle.m.report.win);
// Headings that would put the next wave beyond the edge must turn inwards.
const edge=create();
for(const x of [-160,-120,0,120,160])for(const z of [-160,-120,0,120,160])for(let i=0;i<36;i++){
 Object.assign(edge,{x,z,camYaw:i*Math.PI/18});
 for(const wave of [...api.formations,...api.rushFormations,[[63,-12,18]]]){
  const q=api.arrival(edge,wave);
  assert(q.every(a=>Math.abs(a.x)<=157&&Math.abs(a.z)<=157));
  for(const a of q)for(const b of q)if(a!==b)assert(Math.hypot(a.x-b.x,a.z-b.z)>10);
 }
}
api.selectKite(edge,-1);edge.autoFocus=false;edge.duel.hp=53;edge.duel.shield=31;
edge.fuel=.39;edge.time=21;
api.sendFormation(edge,2);api.intercept(edge);
assert.equal(edge.focus,-1);assert.equal(edge.duel.hp,53);assert.equal(edge.duel.shield,31);
assert.equal(edge.fuel,.39);assert.equal(edge.x,160);assert.equal(edge.z,160);
assert.equal(edge.ace.unit.time,21);assert(edge.duel.next>22);
Object.assign(edge.mission,{result:'win',end:45});
for(const [hp,cut,time,rank] of [[90,2,45,'S'],[89,2,45,'A'],[89,1,45,'B'],[89,1,45.1,'C']]){
 edge.mission.end=time;edge.duel.hp=hp;edge.duel.cutCount=cut;
 assert.equal(api.missionReport(edge).rank,rank);
}
for(const bound of [104,160]){
 const p=api.rangeState();p.bound=bound;p.z=0;
 for(let i=0;i<600;i++)api.rangeAdvance(p,{boost:i===0,boostHeld:true,forward:1},api.rangeStep);
 assert.equal(p.z,-bound);
}
console.log('Edges, carryover, manual release, ranking and both fences OK');

// Reproduce the handoff without filtering or resampling the rendered frames.
// Hold fire, then boost right when the ninth KITE goes down. Repeat while
// boosting between all three waves and with a portrait camera.
function inspectCamera(allGaps,aspect,rush=false){
 cam.aspect=aspect;
 const p=create(false,rush),m=p.mission,previous=cam.quaternion.clone();
 let maxKill=0,maxGap=0,atArrival=0,peak=0,pressed=false,arrivals=0;
 for(let n=0;n<2600;n++){
  const entering=m.phase==='alarm'||allGaps&&m.phase==='inbound';
  const kills=m.kills,waiting=m.deadline>0;
  api.rangeAdvance(p,{attackHeld:true,side:entering?1:0,boost:entering&&!pressed,boostSide:1,boostHeld:entering},api.rangeStep);
  pressed=entering;
  api.rangeCamera(p,false);
  const delta=cam.quaternion.angleTo(previous)*180/Math.PI;
  previous.copy(cam.quaternion);
  if(kills!==m.kills)maxKill=Math.max(maxKill,delta);
  if(m.deadline){
   assert.equal(p.focus,-1);assert.equal(p.arena.transfer,-1);
   assert.equal(p.arena.watch,-1);assert.equal(p.arena.watchYaw,0);
   if(p.time-m.entry>.5)maxGap=Math.max(maxGap,delta);
  }else if(waiting){
   assert.equal(p.focus,0);arrivals++;
   if(p.ace)atArrival=delta;
   assert(delta<.3,'snap at wave or rival arrival '+delta);
  }
  if(p.ace){
   peak=Math.max(peak,delta);
   if(p.time-m.entry>.25)break;
  }
 }
 assert.equal(arrivals,3);
 assert(maxKill<1.5&&maxGap<.25&&peak<3,JSON.stringify({maxKill,maxGap,peak}));
 console.log('Camera deg/tick',rush?'02':'01',allGaps?'every gap':'alarm only',aspect,
  {maxKill,maxGap,atArrival,peak});
}
inspectCamera(false,16/9);
inspectCamera(true,16/9);
inspectCamera(true,9/16);

// Mission 02 has its own sortie clock and six slots, including at the
// edges of the deck. Replay at different display rates with identical input.
const rush=run('demo',120,true);
assert.equal(rush.m.kills,18);
assert.equal(rush.m.best,18);
assert.equal(rush.m.peak,3);
assert.equal(rush.m.pierced,2);
assert.equal(rush.m.relays,5);
assert.equal(rush.m.report.rank,'S');
for(const hz of [24,60,144]){
 const replay=run('demo',hz,true);
 assert.equal(replay.n,rush.n);
 assert.deepEqual(replay.m.report,rush.m.report);
}
const spray=run('held',60,true);
assert.equal(spray.m.kills,18);
assert.equal(spray.m.relays,0);
assert.equal(spray.m.result,'loss');
inspectCamera(false,16/9,true);
inspectCamera(true,16/9,true);
inspectCamera(true,9/16,true);
{
 const p=create(false,true),f=p.combat;
 const pair=api.wingSpread(p,0,2),next=api.wingSpread(p,0,2,pair);
 assert.equal(new Set([0,...pair,...next]).size,5);
 api.selectKite(p,5);assert.equal(p.focus,5);
 // The centre ray crosses three visible hulls. A nearby off-axis unit,
 // one behind us and another beyond the beam must all survive untouched.
 p.fireSocket=()=>({x:0,y:8,z:76});
 [[0,48],[0,27],[1,4],[13,25],[0,96],[0,-131]].forEach(([x,z],i)=>{
  Object.assign(p.duel.pilots[i],{x,y:8,z,vx:0,vy:0,vz:0});
 });
 api.selectKite(p,1,true);
 f.beam={lock:1,heading:p.yaw};
 api.releaseBeam(p);
 assert.deepEqual(Array.from(p.arena.units,u=>u.hp),[0,0,0,6,6,9]);
 assert.equal(f.beamHits,3);
 assert.equal(f.beam.contacts.length,3);
 assert(f.beam.exit.z<4);
 const times=p.arena.units.slice(0,3).map(u=>u.dead.blast);
 assert(times[1]-times[0]>.09&&times[2]-times[1]>.09);
}
{
 const p=create(false,true),f=p.combat;
 api.sendFormation(p,2);
 // One press at close range. Holding it must never start another dash.
 for(let i=0;i<86;i++)api.rangeAdvance(p,{attackHeld:true},api.rangeStep);
 assert.equal(f.swings,1);assert.equal(p.arena.kills,1);assert.equal(p.mission.relays,0);
 api.rangeAdvance(p,{},api.rangeStep);
 for(let i=0;i<57;i++)api.rangeAdvance(p,{attackHeld:true},api.rangeStep);
 assert.equal(p.mission.relays,1);assert.equal(p.arena.kills,2);
 const before=p.focus;
 api.selectKite(p,-1);p.autoFocus=false;
 for(let i=0;i<120;i++)api.rangeAdvance(p,{},api.rangeStep);
 assert.equal(p.focus,-1);assert.equal(f.swings,2);assert(before>=0);
}
{
 const p=create(false,true);
 p.combat.support=false;
 for(let i=0;i<120;i++)api.rangeAdvance(p,{attackHeld:true},api.rangeStep);
 assert.equal(p.combat.auxShots,0);
 // Closing to 15 m cannot change a held pulse command.
 Object.assign(p.duel.pilots[0],{x:p.x,z:p.z-15,y:8});
 api.attackEdge(p,{attackHeld:true});assert.equal(p.combat.kind,'pulse');
 api.attackEdge(p,{});api.attackEdge(p,{attackHeld:true});assert.equal(p.combat.kind,'blade');
}
console.log('RIPTIDE spread, stagger, penetration, manual unlock and press gates OK');

const sky=run('demo',120,true,true);
assert.deepEqual(sky.phases,['sweep','inbound','transit','reinforce','inbound','transit','reinforce','alarm','boss','clear']);
assert.deepEqual(Array.from(sky.m.waves,w=>w.length),[24,24,48]);
assert(sky.m.report.win&&sky.m.report.rank==='S'&&sky.m.kills===96&&sky.m.best===48);
for(const hz of [24,60,144]){
 const out=run('demo',hz,true,true);
 assert.equal(out.n,sky.n);assert.deepEqual(out.m.report,sky.m.report);
}
{
 const p=create(false,true,true),m=p.mission;
 assert.equal(p.bound,320);assert.equal(p.depth,480);
 for(let i=0;i<1300&&!m.nav;i++)api.rangeAdvance(p,api.missionInput(p),api.rangeStep);
 assert.equal(m.phase,'transit');assert.equal(p.arena.scrap.length,24);
 const first=p.arena.scrap[0],start=m.distance;
 for(let i=0;i<240;i++)api.rangeAdvance(p,{},api.rangeStep);
 assert(Math.abs(start-m.distance)<.1);assert.equal(m.group,0);
 let speed=0;
 for(let i=0;i<900&&m.nav;i++){
  api.rangeAdvance(p,{forward:1},api.rangeStep);speed=Math.max(speed,p.v);
 }
 assert(speed>88&&m.group===1&&m.phase==='reinforce');
 assert(p.arena.scrap.includes(first)&&p.arena.units.every(u=>!u.dead));
 const edge=create(false,true,true);
 for(const x of [-320,320])for(const z of [-480,480])for(let i=0;i<12;i++){
  Object.assign(edge,{x,z,camYaw:i*Math.PI/6});
  for(const wave of m.waves){
   const points=api.arrival(edge,wave);
   for(const [i,q] of points.entries()){
    assert(Math.abs(q.x)<=317.00001&&Math.abs(q.z)<=477.00001);
    // Even at a corner the formation must not be flattened against a wall.
    const distance=Math.hypot(q.x-points[0].x,q.z-points[0].z);
    assert(Math.abs(distance-Math.hypot(wave[i][0]-wave[0][0],wave[i][1]-wave[0][1]))<1e-6);
   }
  }
 }
 console.log('SKYWAY movement, 48 hulls, wreck carry-over, sector entry, bounds OK');
}
