// Run without a renderer, using the same articulated equipment and flight chain.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const T=require('three'),lab={ratio:1.16},cam=new T.PerspectiveCamera(52,16/9,.05,680);
const files='geometry arms legs weight gait run boost jump pilot lock range encounter sparring impact rival obstacles flights mission kinematics rig-at12 kit range-view mission-view impact-view';
const source=files.split(' ').map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n')+
 fs.readFileSync('src/pulse-view.js','utf8').split('// One instanced HDR pass')[0];
const api=vm.runInNewContext(source+`
;({at12Profile,createBiped,rangeState,rangeAdvance,rangeStep,attachKit,pulseSocket,
 dorsalSocket,shoulderSocket,openMission,missionInput,missionReport,arrival,formations,rushFormations,wingSpread,releaseBeam,attackEdge,
 openDrill,openDuel,openRival,selectKite,kiteLive,newKite,sendFormation,intercept,pilotImpact,rangeCamera,assignThreat,strikeKite,tickDrill,tickWing,wardOpen,severGuidance,releaseThreat,joinEscorts})`,
 {T,lab,cam,cockpit:{motion:true,az:0},pilotBindings:{},innerHeight:process.argv[2]==='--trace'?360:810,uniforms:{shotFocus:{}},dirty:false});
function create(brief=false){
 const rig=lab.rig=api.createBiped(T,api.at12Profile(1.16,true));
 const p=api.rangeState(rig.profile.scale,-1,true);
 Object.assign(p,{socket:api.pulseSocket,auxSocket:api.shoulderSocket,backSocket:api.dorsalSocket});
 api.attachKit(p);api.openMission(p,brief,true,true,true,true,true);
 return p;
}
// Formation membership, ownership and delayed damage are independent of visuals.
const roster=[[18,4,1,1],[17,4,2,1],[34,8,4,2]];
for(const [sector,counts] of roster.entries()){
 const p=create();
 if(sector)api.sendFormation(p,sector);
 const a=p.arena.units;
 assert.deepEqual(counts.map((_,i)=>a.filter(u=>u.role===i).length),counts);
 api.joinEscorts(p);
 for(const u of a)if(u.link>=0)assert(!u.role&&a[u.link].role===3);
 for(const id of p.mission.flight.leaders){
  const escorts=a.filter(u=>u.link===id);
  assert(escorts.length>0&&escorts.length<=4);
 }
}
{
 const p=create(),a=p.arena.units,u=a[0],f=p.mission.flight;
 assert.equal(api.wardOpen(p,0),0);
 api.strikeKite(p,0,'pulse',2);assert.equal(u.hp,u.cap-2);
 p.time=.55;api.assignThreat(p);assert.equal(p.duel.warning.kind,'fan');
 p.time=.96;assert(api.wardOpen(p,0)>.99);
 api.strikeKite(p,0,'pulse',2);assert.equal(u.hp,u.cap-6);
 const escorts=a.filter(u=>u.link===0);
 api.strikeKite(p,0,'pulse',100);
 assert.equal(p.arena.kills,1);assert.equal(f.packets.length,0);
 p.time=u.dead.blast+.001;api.tickDrill(p,api.rangeStep);
 assert.equal(f.packets.length,escorts.length);assert.equal(f.destroyed,1);
 assert(new Set(f.packets.map(b=>b.travel)).size===escorts.length);
 // Kill one independently while the flash is still on its way.
 api.strikeKite(p,a.indexOf(escorts[0]),'pulse',100);
 p.time+=.8;api.tickWing(p);api.tickWing(p);
 assert.equal(f.chained,escorts.length-1);assert.equal(p.arena.kills,1+escorts.length);
}
for(const cut of [false,true]){
 const p=create(),d=p.duel,w=d.warning={id:5,kind:'iris',role:2,birth:0,cut:false};
 p.site=null;const shield=d.shield;
 if(cut){api.severGuidance(p);assert(w.cut);p.x+=25}
 api.releaseThreat(p,w);
 assert.equal(d.shield,shield-(cut?0:24));
}
let previous;
for(const hz of [24,60,144]){
 const p=create(),m=p.mission,f=m.flight;
 let acc=0;
 for(let frame=0;frame<hz*60&&!m.report;frame++){
  acc+=120;
  while(acc>=hz&&!m.report){
   api.rangeAdvance(p,api.missionInput(p),api.rangeStep);
   if(p.focus>=0)assert(api.kiteLive(p,p.focus));
   acc-=hz;
  }
 }
 assert(m.report.win&&m.report.rank==='S'&&m.report.kills===96&&m.report.best===48);
 assert(f.destroyed===4&&f.chained>0&&m.pierced>0&&f.fired.slice(1).every(x=>x>0));
 const summary=JSON.stringify([m.report,f.destroyed,f.chained,f.fired,m.pierced]);
 if(previous)assert.equal(summary,previous);
 previous=summary;
 console.log(hz+' Hz',summary);
}
