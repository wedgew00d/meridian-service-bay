// Run without a renderer, using the same articulated equipment and flight chain.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const T=require('three'),lab={ratio:1.16},cam=new T.PerspectiveCamera(52,16/9,.05,680);
const files='geometry arms legs weight gait run boost jump pilot lock range encounter sparring impact rival obstacles boulevard front-space flights eclipse mission kinematics rig-at12 kit range-view mission-view impact-view';
const source=files.split(' ').map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n')+
 fs.readFileSync('src/pulse-view.js','utf8').split('// One instanced HDR pass')[0];
const api=vm.runInNewContext(source+`
;({at12Profile,createBiped,rangeState,rangeAdvance,rangeStep,attachKit,pulseSocket,districtBlast,streetDistrict,streetImpulse,
 dorsalSocket,shoulderSocket,openMission,missionInput,missionReport,arrival,formations,rushFormations,wingSpread,releaseBeam,attackEdge,
 openDrill,openDuel,openRival,selectKite,kiteLive,newKite,sendFormation,intercept,pilotImpact,streetLevel,frontMove,frontTrace,frontRound,streetCamera,frontBeam,streetScrap,dronePoint,rangeCamera})`,
 {T,lab,cam,cockpit:{motion:true,az:0},pilotBindings:{},innerHeight:process.argv[2]==='--trace'?360:810,uniforms:{shotFocus:{}},dirty:false});
function pilot(){
 const rig=lab.rig=api.createBiped(T,api.at12Profile(1.16,true));
 const p=api.rangeState(rig.profile.scale,-1,true);
 Object.assign(p,{socket:api.pulseSocket,auxSocket:api.shoulderSocket,backSocket:api.dorsalSocket,front:true,autoFocus:true});
 api.attachKit(p);p.combat.support=true;
 return p;
}
if(process.argv.includes('--demo')){
 const p=pilot();api.openMission(p,false,true,true,true,false,true,true);
 for(let n=0;n<120*100&&!p.mission.report;n++){
  api.rangeAdvance(p,api.missionInput(p),api.rangeStep);
  if(n%360===0){
   const k=p.focus>=0?api.dronePoint(p,p.focus):null;
   console.log(Math.floor(n/120),p.mission.phase,p.mission.kills,p.focus,...[p.x,p.y,p.z].map(Math.round),k?api.frontTrace({x:p.x,y:p.y+7.6,z:p.z},k)?.box.kind:'',p.coverCount||0,p.wallShots||0,k&&[k.x,k.y,k.z].map(Math.round));
  }
 }
 console.log(p.mission.report);
 assert(p.mission.report?.win);
}

function ride(x=500,z=386){
 return Object.assign(pilot(),{x,z,autoFocus:false,cruise:true,bound:600,depth:600});
}
function drive(p,t,input={}){
 const ticks=Math.round(t*120);
 for(let i=0;i<ticks;i++){
  const a={...input,jump:!i&&input.jump,boost:!i&&input.boost,attack:!i&&input.attack};
  api.rangeAdvance(p,a,api.rangeStep);
  assert(Number.isFinite(p.y+p.x+p.z)&&p.y>=0&&p.y<=76);
  if(!p.air&&p.y>1)for(const side of [-1,1])
   assert(p.pose.targets[side].lift*p.scale>=p.y-.01,'support foot passed through '+p.ground);
 }
}
const at=(x,y,z)=>({x,y,z});
const close=(x,y)=>assert(Math.abs(x-y)<.001,JSON.stringify({x,y}));
{
 const drop=(x,y,vx)=>api.streetScrap(at(x,y,386),at(vx,6,0),1.8).floor;
 close(drop(541,39,0),23.705);close(drop(541,10,0),0);
 close(drop(431,32,5),20.745);close(drop(458,32,8),0);
 close(drop(500,40,0),0);
}
// Exercise the actual controls; contact must be stable across hundreds of
// simulation steps and only reset the available height after a touchdown.
{
 const p=ride();
 drive(p,.875,{jump:true,jumpHeld:true});
 drive(p,.25,{jumpHeld:true,side:-1,boost:true,boostHeld:true});
 drive(p,1.8);
 assert.equal(p.ground,'roof');close(p.y,20.745);
 assert.equal(p.streetLandings,1);close(api.streetLevel(p).ceiling,48.745);
 assert(p.history.some(h=>h.type===2&&Math.abs(h.h-p.y)<.01));
 drive(p,4);drive(p,1.6,{jump:true,jumpHeld:true});assert(p.y>47);
 drive(p,1.45);assert.equal(p.streetLandings,2);
 drive(p,2.6,{side:1});assert(p.air);
 drive(p,1.7);assert.equal(p.ground,'street');close(p.y,0);
}
{
 const p=ride();
 drive(p,3,{jump:true,jumpHeld:true,side:1});drive(p,1.12);
 assert.equal(p.ground,'road');close(p.y,23.705);
 drive(p,4);drive(p,1.5,{forward:1,boost:true,boostHeld:true});
 assert.equal(p.streetLandings,1);assert.equal(p.ground,'road');
 assert(p.z<310);
 const under=ride(541,386);
 drive(under,.8,{jump:true,jumpHeld:true});close(under.y,5.68);
 drive(under,1);assert.equal(under.ground,'street');
 const edge=ride(530.8,386);
 drive(edge,.55,{jump:true,jumpHeld:true});close(edge.y,5.68);
 const wall=ride(517,386);wall.x=567;wall.y=13;wall.air=true;wall.vx=68;
 api.frontMove(wall,517,386);
 assert(wall.x<531&&wall.x>530);assert.equal(wall.vx,0);
}
{
 const p=ride();p.x=440;p.z=382;p.vx=-60;p.vz=-4;
 api.frontMove(p,500,386);close(p.x,461.121);
 close(p.z,382);close(p.vx,0);close(p.vz,-4);
 const q=at(500,9,386),far=at(401,9,386);
 const wall=api.frontRound(p,far,q,'cover');
 assert.equal(wall.box.kind,'roof');assert.equal(p.coverCount,1);
 assert(!api.frontTrace(q,far,.12,.22));
 assert(!api.frontTrace(at(500,29,386),at(401,29,386)));
 assert(!api.frontTrace(q,at(590,9,386)));
 assert.equal(api.frontTrace(at(531,9,400),at(550,9,400)).box.kind,'pier');
 const deck=api.frontTrace(at(541,40,386),at(541,3,386),0);
 assert.equal(deck.box.kind,'road');close(deck.y,23.705);
 const slope=api.frontTrace(at(538,40,200),at(538,1,200),0);
 assert(slope.y>23.8&&slope.y<24.4);
 // Test the true beam release path using a fixed target rather than AI.
 const v=ride();v.cpu={mark:far};v.cruise=false;v.fireSocket=()=>q;
 const block=v.combat.beam={lock:0};api.releaseBeam(v);
 assert(block.wall&&block.exit.x>458);assert.equal(v.combat.beamHits,0);
 v.cpu.mark=at(476,9,386);
 v.combat.beam={lock:0};api.releaseBeam(v);
 assert.equal(v.combat.beamHits,1);
 const b={start:q,exit:far};
 const hits=api.frontBeam(v,b,[{id:3,q:far,depth:99},{id:1,q:v.cpu.mark,depth:24}]);
 assert.equal(hits.length,1);assert.equal(hits[0].id,1);
}
{
 const p=ride(464,386);
 const aim=()=>{cam.position.set(-27,12,0);cam.fov=54;cam.lookAt(0,7,0);api.streetCamera(p,cam)};
 aim();assert(p.boom<.2&&cam.position.y>16);
 assert(cam.position.x+p.x>459);
 p.x=500;p.time+=1/60;aim();assert(p.boom<.4);
 p.time+=1.2;aim();assert(p.boom>.99);
}
console.log('Street collision, roof, viaduct, overhang, sight lines, beam and camera OK');
{
 const start=at(499,9,379),end=at(401,9,379);
 const shoot=p=>{
  p.yaw=p.camYaw=Math.atan2(-68,-6);
  drive(p,.3);drive(p,1.75,{attack:true,attackHeld:true});
  assert(p.wallShots>=16);
  return api.frontTrace(start,end,.12,1,0,p.district).box;
 };
 const p=ride(499,379),wall=shoot(p);
 assert(wall.hp<wall.max&&wall.hp>0&&wall.marks.length>0&&wall.marks.length<=5);
 drive(p,.24);
 assert.equal(p.district.crashes,1);
 assert(wall.fall&&wall.h===wall.top);
 assert(api.frontTrace(start,end,.12,1,0,p.district));
 drive(p,.74);
 assert(wall.h>0&&wall.h<wall.top);
 drive(p,1.7);
 assert.equal(wall.h,0);
 assert(!api.frontTrace(start,end,.12,1,0,p.district));
 assert(api.frontTrace(start,end)); // Template stays immutable.
 assert(p.district.bent.length>=3);
 assert.equal(new Set(p.district.bent.map(x=>x.id)).size,p.district.bent.length);
 drive(p,1.31,{forward:1,boost:true,boostHeld:true});assert(p.x<450);
 const q=ride(499,379);q.cityDamage=false;
 const solid=shoot(q);drive(q,2.2);
 assert.equal(q.district.crashes,0);assert.equal(q.district.bent.length,0);
 assert.equal(solid.hp,solid.max);assert.equal(solid.h,wall.top);
 drive(q,1.31,{forward:1,boost:true,boostHeld:true});assert(q.x>461);
}
{
 const p=ride(431,373);p.y=p.baseY=20.745;p.ground='roof';
 const d=api.streetDistrict(p);
 const roof=api.streetScrap(at(431,34,373),at(0,0,0),2,d);
 const b=d.facades[roof.support];close(b.h,roof.floor);
 api.districtBlast(p,at(431,21,373),15,105,'wreck');
 drive(p,.83);assert(b.h<roof.floor&&b.h>0);
 drive(p,2.2);
 close(p.y,0);assert.equal(p.ground,'street');
 close(api.streetScrap(at(431,34,373),at(0,0,0),2,d).floor,0);
 const top=at(541,40,386),street=at(541,2,386);
 for(let i=0;i<9;i++)api.frontRound(p,top,street,'beam');
 drive(p,2);close(api.frontTrace(top,street,0,1,0,d).y,23.705);
 assert.equal(d.crashes,1);
}
console.log('CITY FRONT breach, static comparison, falling roof, wreck supports and permanent viaduct OK');
