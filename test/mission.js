// Run without a renderer, using the same articulated equipment and flight chain.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const T=require('three'),lab={ratio:1.16},cam=new T.PerspectiveCamera(52,16/9,.05,680);
const files='geometry arms legs weight gait run boost jump pilot lock range encounter sparring impact rival mission kinematics rig-at12 kit range-view mission-view impact-view';
const source=files.split(' ').map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n')+
 fs.readFileSync('src/pulse-view.js','utf8').split('// One instanced HDR pass')[0];
const api=vm.runInNewContext(source+`
;({at12Profile,createBiped,rangeState,rangeAdvance,rangeStep,attachKit,pulseSocket,
 dorsalSocket,shoulderSocket,openMission,missionInput,missionReport,arrival,formations,
 openDrill,openDuel,openRival,selectKite,kiteLive,newKite,sendFormation,intercept,pilotImpact,rangeCamera})`,
 {T,lab,cam,cockpit:{motion:true,az:0},pilotBindings:{},innerHeight:process.argv[2]==='--trace'?360:810,uniforms:{shotFocus:{}},dirty:false});
function create(brief=false){
 const rig=lab.rig=api.createBiped(T,api.at12Profile(1.16,true));
 const p=api.rangeState(rig.profile.scale,-1,true);
 Object.assign(p,{socket:api.pulseSocket,auxSocket:api.shoulderSocket,backSocket:api.dorsalSocket});
 api.attachKit(p);api.openMission(p,brief);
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
function run(mode,hz=120){
 const p=create(),m=p.mission,phases=[];
 let last=-1,n=0,acc=0;
 for(let f=0;f<hz*58&&!m.report;f++){
  acc+=120;
  while(acc>=hz&&!m.report){
   const d=p.duel;
   const input=mode==='demo'?api.missionInput(p):mode==='held'?{attackHeld:true}:{};
   api.rangeAdvance(p,input,api.rangeStep);n++;acc-=hz;
   if(m.phase!==phases.at(-1))phases.push(m.phase);
   assert(m.kills>=last&&m.kills<=9);last=m.kills;
   if(p.focus>=0)assert(api.kiteLive(p,p.focus));
   assert(Math.abs(p.x)<=160&&Math.abs(p.z)<=160&&p.y>=0&&p.y<=28);
   if(p.ace){
    assert.equal(m.kills,9);assert.equal(p.ace.unit.bound,160);
    assert(Math.abs(p.ace.unit.time-p.time)<1e-6);
   }
   assert(d.hp>=0&&d.hp<=120&&d.shield>=0&&d.shield<=60);
  }
 }
 assert(m.report,mode+' stalled');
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
 for(const wave of [...api.formations,[[63,-12,18]]]){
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
function inspectCamera(allGaps,aspect){
 cam.aspect=aspect;
 const p=create(),m=p.mission,previous=cam.quaternion.clone();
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
 console.log('Camera deg/tick',allGaps?'every gap':'alarm only',aspect,
  {maxKill,maxGap,atArrival,peak});
}
inspectCamera(false,16/9);
inspectCamera(true,16/9);
inspectCamera(true,9/16);
