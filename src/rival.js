// CARMINE runs its own copy of the 120 Hz movement controller. It has no
// reference to input state. Observations are sampled separately from decisions.
const rivalName='CARMINE', rivalEndTick=1992;
// Resolve the winner immediately. Delay only the victory graphic so the
// pressure front clears the subject before the rematch panel covers it.
function fullBurst(p){
 return p.ace?.result==='win'&&p.impact.enabled&&p.ace.fullBurst;
}
function rivalResultDelay(p){return fullBurst(p)?1.46:.83}
function openRival(p,enhanced=true){
 if(!p.duel)openDuel(p);
 const rig=createBiped(T,at12Profile(1.16,true)),e=rangeState(rig.profile.scale,-1,true);
 e.rig=rig;e.z=14;e.x=-1.4;e.facing='guard';
 e.cpu={mark:cockpitCenter(p),observed:cockpitCenter(p),sample:0};
 e.socket=(who)=>pulseSocket(who,kitFrame(who));
 attachKit(e);e.combat.support=false;
 e.duel=defenceState([],p.time);
 p.impact=chassisImpact();e.impact=chassisImpact();
 p.impact.enabled=e.impact.enabled=enhanced;
 e.time=p.time;e.pose=rangePose(e,0,0);
 selectKite(e,0,true);
 p.ace={unit:e,fullBurst:true,burst:null,result:'',finish:-10,stage:'orbit',turn:0,sign:1,
  react:Infinity,ready:.55,jump:Infinity,dash:Infinity,drift:0,hold:0,expose:0,
  nextMove:1.98,evades:0,lastMove:'',lastStep:-10,shifts:0,dives:0,floats:0,
  beam:null,slash:null,breaks:0,breakUntil:-10,shots:0,beams:0,swings:0,
  hits:0,cutLinks:0,counters:0};
 p.duel.pilots=[];p.duel.next=1.04;
 p.arena.units[0].hp=hullCap;
 if(p.focus>=0)selectKite(p,0,true);
}
function rivalCentre(p,t){
 // A defeated pilot's invisible rig can retain its boost for another second.
 // Track the release point instead of following that rig past the explosion.
 const h=p.ace.burst;
 if(h&&fullBurst(p))return {x:h.x,y:h.y-1.43,z:h.z,bank:0};
 const e=p.ace.unit,q=cockpitCenter(e),k=Math.max(0,Math.min(.23,t-p.time));
 return {x:q.x+e.vx*k,z:q.z+e.vz*k,y:q.y+e.vy*k,bank:0};
}
function finishRival(p,win){
 const a=p.ace,d=p.duel,e=a.unit,t=p.time;
 if(a.result)return;
 a.result=win?'win':'loss';a.finish=t;a.stage=win?'down':'victory';
 d.warning=null;a.slash=null;
 for(const b of d.bolts)if(!b.end)b.end=t;
 for(const c of [p,e]){
  cancelCut(c);clearCharge(c.combat);c.combat.queue=0;
  c.combat.wingFollow=c.combat.hipFollow=null;
  c.autoJet=c.linked=c.stepOpen=false;c.carryMask=c.boost=0;c.quickAge=1;
  c.stepBuffer=c.jumpBuffer=c.jetBuffer=0;
 }
 if(win){
  p.arena.kills=1;p.arena.lastKill=t;p.arena.victim=0;
  drillEvent(p.arena,'finish',t,0,cockpitCenter(e),173);
 }
}
function rivalOpening(p){
 const a=p.ace;
 return !a.result&&p.time<a.expose&&!a.slash&&(!a.beam||p.time-a.beam.birth>=.47);
}
// Same mobility, HP and regeneration as the player. Tune only damage received
// by this opponent; fractional damage lets even a single pulse register.
// A broken shield interrupts the current wind-up once, then the chassis can recover.
function strikeRival(p,kind,power,side){
 const a=p.ace,e=a.unit,d=e.duel,t=p.time,u=p.arena.units[0];
 if(a.result)return;
 const was=d.shield,q=cockpitCenter(e),v=cockpitCenter(p);
 const s=2.68/(Math.hypot(v.x-q.x,v.z-q.z)||1);
 const heavy=kind==='heavy'||kind==='smash'||kind==='beam';
 const rate=kind==='pulse'?.34:kind==='link'?.42:kind==='cut'?.72:kind==='smash'?.83:1;
 const bonus=heavy&&rivalOpening(p)?Math.round(power*.5):0;
 if(bonus)a.counters++;
 if(kind==='beam'||kind==='heavy'||kind==='cut'||kind==='smash'){
  a.impact=Math.round(power*rate+bonus);a.counter=!!bonus;
 }
 pilotImpact(e,{x:q.x+(v.x-q.x)*s,y:q.y+.55,z:q.z+(v.z-q.z)*s},power*rate+bonus,side,kind,p);
 u.hp=d.hp;u.hit=t;u.contact=kind;a.hits++;
 if(!d.hp){finishRival(p,true);return}
 if(was>0&&!d.shield){
  a.breaks++;p.arena.breaks++;p.arena.lastBreak=t;
  a.breakUntil=t+.74;a.expose=t+1.16;a.react=Infinity;a.jump=a.dash=Infinity;
  a.ready=a.expose+.13;u.guard=t;u.until=a.breakUntil;
  p.duel.warning=null;p.duel.lastStop=t;p.duel.stops++;p.duel.next=a.expose+.45;
  a.slash=a.beam=null;cancelCut(e);e.stepOpen=false;e.boost=0;
  drillEvent(p.arena,'break',t,0,q,49+a.breaks);
 }else if(t>=a.ready&&t>=a.expose&&a.react===Infinity){
  a.react=t+.21+.065*(.5+.5*Math.sin(t*31.7));
 }
}
// Detach only the guided paths already in flight. A second wave that has
// not yet emerged keeps its own acquisition. A straight shot can still connect.
function breakLinks(p){
 const a=p.ace,e=a.unit,at=cockpitCenter(e);
 for(const b of p.combat.wings){
  if(b.near||b.hit||b.lost||b.birth>p.time)continue;
  b.lost={...at};a.cutLinks++;
 }
}
function rivalStepSide(e,a){
 const z=Math.cos(e.yaw),x=Math.sin(e.yaw);
 const cost=sign=>Math.max(Math.abs(e.x-z*sign*23),Math.abs(e.z+x*sign*23));
 return cost(a.sign)>93&&cost(-a.sign)<cost(a.sign)?-a.sign:a.sign;
}
function moveAce(p,dt){
 const a=p.ace,e=a.unit,d=p.duel,t=p.time,c=e.cpu;
 // Stamp the visible contact at 8 Hz; a committed move has its own aim.
 if(t>=c.sample){c.observed=cockpitCenter(p);c.sample=t+.125}
 c.mark=a.slash?.aim||d.warning?.aim||c.observed;
 const x=c.observed.x-e.x,z=c.observed.z-e.z,dist=Math.hypot(x,z);
 const high=c.observed.y-e.y>12,wind=d.warning,retreat=t<a.expose,ready=t>=a.ready;
 const input={};
 if(a.result){a.jump=a.dash=Infinity}
 else if(t<a.breakUntil){a.stage='broken'}
 else if(a.slash){a.stage='strike'}
 else if(retreat){a.stage='recover'}
 else if(wind){
  a.stage=wind.kind;
  if(wind.kind!=='slash')e.combat.ready=.13;
  input.side=wind.kind==='salvo'?a.sign*.48:0;
 }else if(t<a.hold){
  a.stage=e.arc==='float'?'float':e.arc==='coast'?'coast':e.stepOpen?'evade':'boost';
 }else{
  // React to confirmed hits only. Don't interrupt an advertised attack.
  const plan=t>=a.nextMove,react=t>=a.react;
  const near=dist<18,far=dist>54;
  const approach=a.turn%3===2&&dist>21;
  const rush=far||approach;
  if(ready&&e.fuel>=boostCost&&e.jetCool<=0&&(rush||plan||react)){
   const sign=rivalStepSide(e,a);
   a.sign=-sign;a.nextMove=t+2.58;a.ready=t+1.15;
   if(react)a.evades++;
   a.react=Infinity;
   if(rush){
    input.boost=true;input.forward=1;input.side=sign*.105;
    a.stage=a.lastMove='boost';a.hold=t+.38;a.shifts++;
    if(!e.air&&(high||far||a.shifts%2===1))a.dash=t+.124;
   }else{
    input.evade=true;input.side=sign;input.forward=near?-.32:.08;
    a.hold=t+.365;a.lastStep=t;a.stage=a.lastMove='evade';
    if(!e.air&&a.dives++%2===0){a.jump=t+.102;a.hold=t+.5}
   }
  }else{
   const goal=a.turn%3===2?14:near?22:32;
   input.forward=Math.min(1,Math.max(-.71,(dist-goal)*.13));
   input.side=.68*a.sign;
   if(far&&e.fuel>.24&&e.jetCool<=0&&t>=a.ready-.4)input.boost=true;
   if(high&&!e.air&&dist<40)input.jump=true;
   if(high&&e.air)input.jumpHeld=true;
   a.stage=input.forward>.56?'close':input.forward<-.3?'withdraw':'orbit';
  }
 }
 if(t>=a.jump){a.jump=Infinity;input.jump=true}
 if(t>=a.dash){a.dash=Infinity;input.jump=true}
 const steps=e.stepCount,arc=e.arc;
 rangeAdvance(e,input,dt);
 if(e.stepCount!==steps){breakLinks(p);d.evades++}
 if(arc!=='float'&&e.arc==='float')a.floats++;
 if(!wind&&a.react<t-.12)a.react=Infinity;
 if(wind?.kind==='ray'){
  const v=gaitSat((t-wind.birth)/wind.duration);
  e.kit.open=Math.max(e.kit.open,v);e.kit.charge=v;
 }
 if(wind?.kind==='slash')e.kit.stow=gaitEase((t-wind.birth)/wind.duration);
 if(a.beam&&t-a.beam.birth<.48){e.combat.ready=.15;e.kit.open=1;e.kit.charge=1}
 if(a.result==='win'){
  const age=t-a.finish;
  if(age>=.55&&p.arena.lastBlast<a.finish){
   p.arena.lastBlast=t;drillEvent(p.arena,'blast',t,0,cockpitCenter(e),53);
   // Keep a single, fixed socket frame. Even a seek directly to the aftermath
   // must eject the same panels, independent of the most recent rendered pose.
   const h=p.arena.events.at(-1),f=kitFrame(e);
   a.burst={...h,y:h.y+1.43,base:e.y,yaw:bodyYaw(e),vy:e.vy,
    dynamics:{line:e.dynamics.line,lineV:e.dynamics.lineV},kit:{fan:e.kit.fan},
    frame:{profile:f.profile,transforms:{waist:f.transforms.waist.clone()}}};
  }
 }
 while(p.arena.events.length&&t-p.arena.events[0].birth>1.9)p.arena.events.shift();
}
function aceMuzzle(e){return gunPoint(e,kitFrame(e))}
function castAce(p,w){
 const a=p.ace,d=p.duel,t=p.time,e=a.unit,aim=w.aim||cockpitCenter(p);
 const origin=aceMuzzle(e);
 d.warning=null;d.lastLaunch=t;d.volleys++;
 if(w.kind==='salvo'){
  flarePair(p,w,origin);a.shots++;e.combat.report=e.time;e.combat.ready=.18;
  d.next=t+1.39;
 }else if(w.kind==='ray'){
  const x=aim.x-origin.x,y=aim.y-origin.y,z=aim.z-origin.z,L=Math.hypot(x,y,z)||1;
  const end={x:origin.x+x/L*180,y:origin.y+y/L*180,z:origin.z+z/L*180};
  a.beam={birth:t,origin,end,aim,hit:false};a.beams++;
  a.expose=t+1.56;d.next=t+1.98;a.ready=a.expose+.04;
 }else{
  e.cpu.mark=aim;a.slash={aim,birth:t,cut:w.cut,checked:false};
  startCut(e,0,1,true);a.swings++;
  a.expose=t+1.41;d.next=t+1.71;a.ready=a.expose+.04;
 }
 a.react=Infinity;a.turn++;
}
function resolveAce(p,prev){
 const d=p.duel,t=p.time,a=p.ace,e=a.unit,f=e.combat;
 if(a.result)return;
 const ray=a.beam,cut=a.slash;
 if(ray&&t-ray.birth<.47&&!ray.hit){
  const body=cockpitCenter(p),k=flaredContact(ray.origin,ray.end,body,body);
  if(k>=0){
   const q={},o=ray.origin;
   for(const axis of ['x','y','z'])q[axis]=o[axis]+k*(ray.end[axis]-o[axis]);
   pilotImpact(p,q,32,a.sign,'beam');ray.hit=true;
  }
 }
 if(cut){
  if(f.blade&&f.blade.tick>=f.blade.hit&&!cut.checked){
   const sw=f.ribbon.at(-1),body=cockpitCenter(p);cut.checked=true;
   if(sw&&flaredContact(sw.base,sw.tip,body,body)>=0){
    pilotImpact(p,body,34,a.sign,'heavy');cut.hit=true;
   }
  }
  if(!f.blade)a.slash=null;
 }
 if(!d.hp){finishRival(p,false);return}
 const w=d.warning;
 if(w){
  if(t-w.birth>=w.duration)castAce(p,w);
  return;
 }
 if(t<d.next||t<a.hold||t<a.expose||a.slash)return;
 const distance=kiteRange(p,0);
 if(distance>83)return;
 const slash=distance<23&&Math.abs(e.y-p.y)<9;
 const kind=slash?'slash':a.turn%3===1?'ray':'salvo';
 const duration=kind==='slash'?.54:kind==='ray'?.97:.63;
 d.warning={id:0,birth:t,kind,duration,cut:false};d.lastCue=t;
 a.jump=a.dash=Infinity;
}
function aceInfo(p){
 const a=p.ace;
 if(!a)return null;
 const e=a.unit,d=e.duel;
 return {name:rivalName,hp:Math.ceil(d.hp-1e-8)||0,shield:Math.ceil(d.shield-1e-8)||0,en:e.fuel,regen:d.regen,
  x:e.x,y:e.y,z:e.z,yaw:e.yaw,arc:e.arc,stage:a.stage,attack:p.duel.warning?.kind,
  counters:a.counters,exposed:rivalOpening(p)?a.expose-p.time:0,steps:e.stepCount,floats:a.floats,boosts:a.shifts,
  shots:a.shots,beams:a.beams,slashes:a.swings,breaks:a.breaks,cutLinks:a.cutLinks,
  reactions:a.evades,contacts:a.hits,result:a.result,finish:a.finish};
}
function rivalTape(n){
 return {attackHeld:n>=126&&n<556||n>=653&&n<910||n>=995&&n<1338,
  attack:n===1402||n===1435||n===1468||n===1512,side:n>=226&&n<246?1:n>=455&&n<476||n>=1214&&n<1232?-1:0,
  evade:n===226||n===455||n===772||n===1214,jump:n===239,
  forward:n>=826&&n<875||n>=1120&&n<1155||n>=1278&&n<1319?1:0,
  boost:n===826||n===1120||n===1278};
}
