// Run the same flight controller and equipment sockets as the single-file build.
const T=require('three'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const files='geometry arms legs weight gait run boost jump pilot lock range encounter kinematics rig-at12 kit';
const source=files.split(' ').map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n')+
 fs.readFileSync('src/pulse-view.js','utf8').split('// One instanced HDR pass')[0];
const lab={};
const {rangeState,rangeAdvance,rangeStep,openDrill,breakTape,burnTape,drillInfo,strikeKite,
 kiteLive,kiteDirection,nearestKite,kiteRange,nextKite,selectKite,dronePoint,bladeTarget,
 at12Profile,createBiped,attachKit,pulseSocket,wingContact,throwPoint,kiteHP,kiteLimit,rebuildTime,breakWindow}
 =vm.runInNewContext(source+'\n;({rangeState,rangeAdvance,rangeStep,openDrill,breakTape,burnTape,drillInfo,strikeKite,kiteLive,kiteDirection,nearestKite,kiteRange,nextKite,selectKite,dronePoint,bladeTarget,at12Profile,createBiped,attachKit,pulseSocket,wingContact,throwPoint,kiteHP,kiteLimit,rebuildTime,breakWindow})',{T,lab});
function create(slim=true,ratio=1.16,infinite=false){
 const rig=lab.rig=createBiped(T,at12Profile(ratio,slim)),p=rangeState(rig.profile.scale,0,slim);
 p.autoFocus=true;p.socket=pulseSocket;attachKit(p);
 if(!infinite)openDrill(p);
 return p;
}
const step=(p,n,input={})=>rangeAdvance(p,input,n*rangeStep);
function verify(p){
 for(const x of [p.x,p.y,p.z,p.v,p.yaw,p.fuel])assert(Number.isFinite(x));
 assert(p.focus<0||kiteLive(p,p.focus));
 for(const [id,u] of p.arena.units.entries()){
  const q=dronePoint(p,id);
  assert(Number.isFinite(q.x+q.y+q.z+q.bank)&&q.y>=1.95);
  assert(u.hp>=0&&u.hp<=kiteHP&&u.strain>=0&&u.strain<=kiteLimit);
  assert.equal(!!u.dead,u.hp===0);
 }
}
for(const slim of [false,true])for(const ratio of [1,1.16])for(const tape of [breakTape,burnTape]){
 const p=create(slim,ratio),a=p.arena;
 let death=-1,blast=-1,transfer=-1;
 for(let n=0;n<576;n++){
  step(p,1,tape(n));verify(p);
  if(n===210)assert(a.units[0].until>p.time&&p.combat.chargeTicks===180&&p.combat.kind==='pulse');
  if(a.kills&&death<0)death=n;
  if(a.units[0].dead?.burst&&blast<0)blast=n;
  if(p.focus>0&&transfer<0)transfer=n;
  if(n>=death&&death>=0&&transfer<0)assert.equal(p.focus,-1);
 }
 assert.equal(a.kills,1);assert.equal(a.breaks,1);
 assert(death<blast&&blast<transfer&&p.focus>0);
 assert.equal(a.units[0].contact,tape===breakTape?'heavy':'beam');
 if(tape===breakTape)assert(a.lastCrash>a.lastKill&&a.lastCrash<a.lastBlast);
 console.log(tape.name,slim,ratio,'lethal / blast / transfer ticks',death,blast,transfer);
}
// Test held-input sampling at common display rates, including a frame shorter
// than a simulation tick. No extra taps at segment boundaries.
for(const hz of [24,30,60,90,120,144]){
 const p=create();
 function run(start,end){
  for(let tick=start;tick<end-1e-8;tick+=120/hz){
   const i=breakTape(start);
   i.boost=start===170&&tick===start;
   rangeAdvance(p,i,Math.min(end-tick,120/hz)*rangeStep);
   verify(p);
  }
 }
 for(const [start,end] of [[0,12],[12,170],[170,211],[211,220],[220,380]])run(start,end);
 assert.equal(p.combat.chargedCuts,1);assert.equal(p.arena.kills,1);
 assert(p.focus>0);
}
console.log('24–144 Hz: charge release, finish and hand-off OK');
{
 const p=create(),a=p.arena,u=a.units[0];
 strikeKite(p,0,'pulse',9);step(p,240);
 assert.equal(u.hp,kiteHP-9);assert.equal(u.strain,0);
 strikeKite(p,0,'beam',18);
 assert.equal(u.strain,kiteLimit);
 const start=kiteRange(p);
 step(p,55);
 assert(kiteRange(p)>start+5);
 const window=u.until;
 strikeKite(p,0,'pulse',3);assert.equal(u.until,window);
 step(p,Math.ceil(breakWindow*120));assert.equal(u.strain,0);
 assert.equal(drillInfo(p).units[0].state,'live');
}
{
 const p=create(),u=p.arena.units[0];
 for(let n=0;n<251;n++){
  step(p,1,{forward:n<100?1:0,boost:n===7,boostHeld:n<72,attack:[92,112,144].includes(n)});
 }
 assert.equal(p.combat.cutHits,3);assert.equal(p.arena.breaks,1);
 assert(u.drift&&u.contact==='smash');assert.equal(u.hp,32);
 step(p,100);assert(u.landed>0&&p.arena.lastCrash===u.landed);
 assert(Math.abs(throwPoint(u.drift,u.drift.birth+u.drift.ground).y-u.drift.floor)<1e-9);
}
{
 const p=create(),a=p.arena;
 // A dead target must be absent from the radar, lock candidates, hit tests
 // and melee gate. A late arrival can spend its trail, never its damage.
 strikeKite(p,0,'beam',72);assert.equal(p.focus,-1);
 assert.notEqual(nextKite(p,2),0);assert.notEqual(nearestKite(p),0);
 assert.notEqual(kiteDirection(p,1),0);assert.notEqual(bladeTarget(p),0);
 selectKite(p,0);assert.equal(p.focus,-1);
 strikeKite(p,0,'pulse',80);
 wingContact(p,{target:0,hit:false,near:true},dronePoint(p,0));
 assert.equal(a.kills,1);assert.equal(p.combat.auxHits,0);
 selectKite(p,1);step(p,120);assert.equal(p.focus,1);
 strikeKite(p,1,'link',72);strikeKite(p,2,'pulse',72);
 assert.equal(nearestKite(p),-1);assert.equal(nextKite(p,1),-1);
 step(p,240);assert.equal(p.focus,-1);
 step(p,Math.ceil(rebuildTime*120));verify(p);
 assert.equal(a.kills,3);assert.equal(a.events.length,0);
 for(const u of a.units)assert(u.life===1&&u.hp===kiteHP&&u.strain===0&&!u.dead);
 assert(p.focus>=0);
}
{
 const p=create();strikeKite(p,0,'heavy',72);
 p.autoFocus=false;selectKite(p,-1);step(p,360);
 assert.equal(p.focus,-1);assert.equal(p.arena.transfer,-1);
}
{
 const p=create(true,1.16,true);step(p,680,{attackHeld:true});
 assert.equal(drillInfo(p),null);assert(p.combat.power[0]>kiteHP&&p.focus===0);
}
console.log('Decay, stagger, push, 3-hit launch, deck contact, late hits, full wipe, respawn, unlock, infinite training OK');
