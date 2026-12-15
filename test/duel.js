// Run the same flight controller and equipment sockets as the single-file build.
const T=require('three'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const files='geometry arms legs weight gait run boost jump pilot lock range encounter sparring kinematics rig-at12 kit';
const source=files.split(' ').map(f=>fs.readFileSync('src/'+f+'.js','utf8')).join('\n')+
 fs.readFileSync('src/pulse-view.js','utf8').split('// One instanced HDR pass')[0];
const lab={};
const {rangeState,rangeAdvance,rangeStep,openDrill,openDuel,guardTape,dodgeTape,pilotImpact,
 kiteLive,kiteRange,at12Profile,createBiped,attachKit,pulseSocket}
 =vm.runInNewContext(source+'\n;({rangeState,rangeAdvance,rangeStep,openDrill,openDuel,guardTape,dodgeTape,pilotImpact,kiteLive,kiteRange,at12Profile,createBiped,attachKit,pulseSocket})',{T,lab});
function create(slim=true,ratio=1.16){
 const rig=lab.rig=createBiped(T,at12Profile(ratio,slim)),p=rangeState(rig.profile.scale,0,slim);
 p.autoFocus=true;p.socket=pulseSocket;attachKit(p);
 openDrill(p);
 return p;
}
const step=(p,n,input={})=>rangeAdvance(p,input,n*rangeStep);
function sortie(s=true,r=1.16){
 const p=create(s,r);
 openDuel(p);return p;
}
function sample(p,n,tape,start=0){
 for(let i=start;i<n;i++){
  step(p,1,tape(i));
  const d=p.duel;
  assert(p.focus===-1||kiteLive(p,p.focus));
  assert(d.hp>=0&&d.hp<=120&&d.shield>=0&&d.shield<=60);
  assert(d.bolts.length<=2&&d.events.length<32);
  for(const x of [p.x,p.y,p.z,p.pose.commands.pitch,...p.pose.pelvisAngles])assert(Number.isFinite(x));
  for(const [i,r] of d.pilots.entries()){
   assert(Number.isFinite(r.x+r.y+r.z+r.bank)&&Math.max(Math.abs(r.x),Math.abs(r.z))<=99);
   if(kiteLive(p,i))assert(Number.isFinite(kiteRange(p,i)));
  }
 }
}
for(const slim of [true,false])for(const legs of [1,1.16]){
 const p=sortie(slim,legs);
 sample(p,710,dodgeTape);
 const d=p.duel;
 assert.deepEqual([d.cutCount,d.cutBolts,d.contacts,p.arena.kills,p.combat.chargedCuts],[1,2,0,1,1]);
 assert(d.evades>0&&p.focus>0&&p.arena.units[0].contact==='heavy');
 console.log('step + jump, evade, BREAK, finisher, transfer OK',slim,legs);
}
{
 // Two simultaneous impacts survive independently in the body frame. No mesh or
 // render clock is needed to freeze, clear or replay the shield.
 const state=new T.Vector3(),a=new T.Vector4(),b=new T.Vector4();
 const uniforms={guardPulse:{value:state},guardA:{value:a},guardB:{value:b}};
 const sync=vm.runInNewContext(fs.readFileSync('src/duel-view.js','utf8')+'\nsyncGuard',{uniforms});
 const p=sortie();
 sync(p,true);assert.equal(state.x,0);
 p.yaw=Math.PI/2;p.faceOffset=0;p.y=12;
 for(const side of [-1,1])pilotImpact(p,{x:p.x+2,y:p.y+7,z:p.z+side},14,side);
 p.yaw=0;p.x+=14;p.y=0;p.time+=.13;
 sync(p,true);
 assert(a.clone().sub(new T.Vector4(-1,7,2,.13)).length()<1e-6);
 assert(b.clone().sub(new T.Vector4(1,7,2,.13)).length()<1e-6);
 assert.equal(state.x,1);assert.equal(state.y,0);
 sync(p,false);assert(state.x>0&&state.x<1);
 pilotImpact(p,{x:p.x,y:6,z:p.z+2},40,1);
 sync(p,true);assert.equal(state.y,1);assert.equal(p.duel.hp,112);
 p.time+=.72;sync(p,true);assert.equal(state.x,0);
 p.duel.lastFull=p.time-.21;sync(p,true);
 assert(Math.abs(state.z-.21)<1e-6&&state.x===1&&a.w>1&&b.w>1);
 sync(create(),true);assert.equal(state.x,0);
 console.log('two body-space wave origins, reduced FX, shield loss, recharge and reset OK');
}
const baseline=sortie();sample(baseline,360,n=>({side:n>=273?1:0}));
assert.equal(baseline.duel.shield,32);assert.equal(baseline.duel.contacts,2);
for(const hz of [24,30,60,90,120,144]){
 const p=sortie();
 function interval(start,end,inpt={}){
  for(let n=start;n<end-1e-7;n+=120/hz)
   rangeAdvance(p,{...inpt,evade:!!inpt.evade&&n===start},Math.min(120/hz,end-n)*rangeStep);
 }
 interval(0,273);const f=p.focus;
 assert(p.duel.bolts.length===2&&p.duel.bolts.every(b=>b.guided));
 interval(273,285,{side:1,evade:true});
 const velocity=p.duel.bolts.map(b=>[b.vx,b.vy,b.vz]);
 interval(285,309,{jump:true});
 assert.deepEqual(p.duel.bolts.map(b=>[b.vx,b.vy,b.vz]),velocity);
 assert(p.arc==='float'&&p.duel.bolts.every(b=>!b.guided)&&p.focus===f);
 interval(309,416);
 assert.equal(p.duel.shield,60);assert.equal(p.duel.cutCount,1);
 console.log(hz,'Hz, two straight paths, lock retained and no damage');
}
{
 const p=sortie();step(p,195);assert(p.duel.warning&&!p.duel.warning.cut);
 step(p,1,{evade:true,side:-1});const w=p.duel.warning;
 assert(w.cut);step(p,60);
 assert(p.duel.bolts.every(b=>!b.guided)&&p.duel.bolts.length===2);
 step(p,211);assert.equal(p.duel.contacts,0);
 step(p,160);assert(p.duel.bolts.length===2&&p.duel.bolts.every(b=>b.guided));
 console.log('pre-launch sever, new warning reacquires');
}
for(const command of ['boost','quick','jump','empty','cooldown','step-before-cue']){
 const p=sortie();if(command==='step-before-cue')step(p,1,{evade:true,side:-1});
 step(p,272);
 if(command==='empty'){p.fuel=0;p.refill=1}
 if(command==='cooldown')p.stepAge=0;
 step(p,1,{evade:['empty','cooldown'].includes(command),side:1,[command]:true});
 assert.equal(p.duel.cutCount,0);
 assert(p.duel.bolts.length===2&&p.duel.bolts.every(b=>b.guided));
 if(command==='cooldown'){step(p,24);assert.equal(p.duel.cutCount,0)}
}
{
 const p=sortie();step(p,272);
 // A detached projectile remains dangerous. Force the two motion segments to intersect.
 const b=p.duel.bolts[0];
 Object.assign(b,{x:p.x,y:6.34,z:p.z-6,vx:0,vy:0,vz:1440});
 step(p,1,{evade:true,side:-1});
 assert.equal(p.duel.cutCount,1);assert.equal(p.duel.shield,46);
 console.log('swept overlap after step: no invulnerability');
}
{
 const p=sortie(),d=p.duel;d.next=1e5;
 pilotImpact(p,{x:0,y:6,z:40},74,-1);
 assert.equal(d.hp,106);assert.equal(d.shield,0);
 step(p,359);assert.equal(d.shield,0);step(p,121);
 assert(d.regen&&Math.abs(d.shield-15)<.14);
 pilotImpact(p,{x:0,y:6,z:40},9,1);
 const shield=d.shield;
 step(p,359);assert(!d.regen&&d.shield===shield);
 step(p,485);assert(!d.regen&&d.shield===60&&d.hp===106);
 console.log('shield overflow, 3s interruption, automatic restore, permanent HP loss OK');
}
{
 const p=sortie();
 sample(p,980,guardTape);
 assert.deepEqual([p.duel.contacts,p.duel.cutCount,p.duel.hp,p.duel.shield],[2,1,120,60]);
 const s=sortie();step(s,208,{attackHeld:true});
 assert.equal(s.duel.stops,1);assert.equal(s.duel.volleys,0);
 const idle=sortie();step(idle,2570);
 assert(idle.duel.hp===0&&idle.duel.down>20&&idle.duel.down<22);
 console.log('guard tape, interrupt, defeat OK');
}
{
 const p=sortie();let seed=3;
 const random=()=>((seed=seed*16807%2147483647)/2147483647);
 for(let n=0;n<720;n++){
  if(n%4===0&&p.duel.hp<60)p.duel.hp=120;
  const input={side:random()*2-1,forward:random()*2-1,quick:random()<.09,evade:random()<.21,jump:random()<.23,
   boost:random()<.1,attackHeld:n%23<19};
  sample(p,1,()=>input);step(p,11,{...input,quick:false,evade:false,boost:false,jump:false});
 }
 assert(p.duel.volleys>0&&p.arena.kills>0);
 console.log('72s seeded flight',p.duel.volleys,'attacks',p.arena.kills,'kills',p.duel.cutCount,'severs');
}

// Optional repeatable balance check, not an estimate of human reaction time.
if(process.argv.includes('--balance')){
 for(const mode of ['idle','evade','fire','both']){
  const p=create();openDuel(p);let side=-1;
  for(let n=0;n<4320;n++){
   const s=p.duel;
   const stepNow=(mode==='evade'||mode==='both')&&s.bolts.some(b=>b.guided&&!b.end&&p.time-b.birth>.21);
   if(stepNow)side*=-1;
   step(p,1,{attackHeld:mode==='both'||mode==='fire',side:stepNow?side:0,evade:stepNow});
   if(s.down>=0)break;
  }
  const d=p.duel;
  console.log(mode,'time',p.time.toFixed(1),'hp',d.hp,'sh',d.shield,'kills',p.arena.kills,'hits',d.contacts,'cuts',d.cutCount,'pairs',d.volleys,'breaks',p.arena.breaks)
 }
}
