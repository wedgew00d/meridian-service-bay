// Run without a renderer, using the same articulated equipment and flight chain.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const T=require('three'),lab={ratio:1.16},cam=new T.PerspectiveCamera(52,16/9,.05,680);
const files='geometry arms legs weight gait run boost jump pilot lock range encounter sparring impact rival obstacles flights mission eclipse kinematics rig-at12 kit range-view mission-view impact-view';
const source=files.split(' ').map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n')+
 fs.readFileSync('src/pulse-view.js','utf8').split('// One instanced HDR pass')[0];
const api=vm.runInNewContext(source+`
;({at12Profile,createBiped,rangeState,rangeAdvance,rangeStep,attachKit,pulseSocket,
 dorsalSocket,shoulderSocket,openEclipse,openMission,missionInput,missionReport,arrival,formations,rushFormations,wingSpread,releaseBeam,attackEdge,
 openDrill,openDuel,openRival,selectKite,kiteLive,newKite,sendFormation,intercept,pilotImpact,rangeCamera,strikeKite,nextKite,nearestKite,orreryResolve,orreryClearance})`,
 {T,lab,cam,cockpit:{motion:true,az:0},pilotBindings:{},innerHeight:process.argv[2]==='--trace'?360:810,uniforms:{shotFocus:{}},dirty:false});
function create(course=4,mixed=true){
 const rig=lab.rig=api.createBiped(T,api.at12Profile(1.16,true));
 const p=api.rangeState(rig.profile.scale,-1,true);
 Object.assign(p,{socket:api.pulseSocket,auxSocket:api.shoulderSocket,backSocket:api.dorsalSocket});
 api.attachKit(p);if(course===4)api.openEclipse(p,false);else api.openMission(p,false,true,course>1,course>2,true,mixed,true);
 return p;
}
// Contacts on the sealed hub never take damage. Losing either socket removes
// only the corresponding attack and later unlocks the core once.
for(const id of [0,1]){
 const p=create(),a=p.arena,h=p.titan;
 const hit=i=>api.strikeKite(p,i,'beam',999);
 hit(2);assert(!a.units[2].dead&&!api.kiteLive(p,2));
 assert.equal(api.nextKite(p,id),1-id);
 hit(id);hit(id);assert.equal(h.broken,1);
 for(let n=0;n<950;n++)api.rangeAdvance(p,{},api.rangeStep);
 assert.equal(h.fired[id],0);assert(h.fired[1-id]>0);
 assert.equal(p.focus,1-id);hit(1-id);assert(api.kiteLive(p,2));
 for(let n=0;n<55;n++)api.rangeAdvance(p,{},api.rangeStep);
 assert.equal(p.focus,2);
 hit(2);assert.equal(p.mission.result,'win');
}
function run(course,hz,mixed=true,input=api.missionInput){
 const p=create(course,mixed),m=p.mission;
 const dist=[],gaps=[];
 let acc=0;
 for(let i=0;i<100*hz&&!m.report;i++){
  acc+=120;
  while(acc>=hz&&!m.report){
   api.rangeAdvance(p,input(p),api.rangeStep);acc-=hz;
   assert(Number.isFinite(p.y+p.x+p.z+p.camYaw));
   if(p.focus>=0)assert(api.kiteLive(p,p.focus));
   if(course<4&&!p.ace){
    const range=Math.min(...p.duel.pilots.map(q=>Math.hypot(q.x-p.x,q.z-p.z)));
    if(!dist[m.group]){dist[m.group]=Math.round(m.arrivalRange);gaps[m.group]=9999}
    if(p.time-m.entry<.51&&['sweep','reinforce'].includes(m.phase))gaps[m.group]=Math.min(gaps[m.group],Math.round(range));
   }
  }
 }
 const result=[m.report,dist,gaps,p.titan?.fired,m.pierced,m.flight?.chained];
 console.log(course,hz,mixed,JSON.stringify(result));
 assert(m.report);
 if(input===api.missionInput){
  if(course<4){
   assert.deepEqual(dist,[[78,99,89],[81,88,84],[98,108,116]][course-1]);
   assert(gaps.every(q=>q>51));
  }
  assert(m.report.win);
  if(course===4)assert(p.titan.jumped>=1&&m.report.rank==='S'&&p.titan.fired.every(n=>n>0));
  if(course===3)assert(m.report.best===48&&m.report.kills===96);
 }else assert(!m.report.win);
 return JSON.stringify(result);
}
const demo=run(4,120);
for(const hz of [24,60,144])assert.equal(run(4,hz),demo);
run(4,60,false,()=>({}));
for(const course of [1,2,3])run(course,60);
run(3,60,false);
