// CARMINE runs its own copy of the 120 Hz movement controller. It has no
// reference to input state. Observations are sampled separately from decisions.
const rivalName='CARMINE', rivalEndTick=2136;
// Resolve the winner immediately. Delay only the victory graphic so the
// pressure front clears the subject before the rematch panel covers it.
function fullBurst(p){
 return p.ace?.result==='win'&&p.impact.enabled&&p.ace.fullBurst;
}
function rivalResultDelay(p){return fullBurst(p)?1.46:.83}
function openRival(p,enhanced=true,tactical=true){
 if(!p.duel)openDuel(p);
 const rig=createBiped(T,at12Profile(1.16,true)),e=rangeState(rig.profile.scale,-1,true);
 e.rig=rig;e.front=p.front;if(p.front)e.district=streetDistrict(p);e.bound=p.bound;e.depth=p.depth;e.z=14;e.x=-1.4;e.facing='guard';
 e.cpu={mark:cockpitCenter(p),observed:cockpitCenter(p),sample:0};
 if(tactical){e.cpu.plan=acePlan();e.cpu.offset=e.cpu.observed.y-p.y}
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
 if(p.front&&win)districtBlast(p,cockpitCenter(e),43,58,'wreck');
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
  p.arena.kills=(p.mission?.kills||0)+1;p.arena.lastKill=t;p.arena.victim=0;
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
 const plan=e.cpu.plan;
 if(plan&&plan.hot<0&&d.hp<=hullCap*.5){
  p.duel.lastHot=plan.hot=t;plan.nextPass=Math.min(plan.nextPass,t+.22);
 }
 if(was>0&&!d.shield){
  if(plan){plan.echo=false;plan.nextPass=t+1.16}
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
 const cost=sign=>Math.max(Math.abs(e.x-z*sign*23),Math.abs(e.z+x*sign*23)-((e.depth??e.bound)-e.bound));
 return cost(a.sign)>e.bound-11&&cost(-a.sign)<cost(a.sign)?-a.sign:a.sign;
}
// The navigator has a short history of visible positions. No access to pilot
// controls, selected weapons or future inputs. Motion orders are discrete,
// then the normal AT-12 integrator spends EN and resolves inertia at 120 Hz.
function acePlan(){
 return {mode:'orbit',since:0,side:1,closing:0,climb:0,seen:0,slip:-10,hot:-10,
  last:'',echo:false,echoes:0,lastEcho:-10,rest:0,wakes:[],recoveries:0,departures:0,
  dives:0,passes:0,pushes:0,liftUntil:0,ceiling:0,bank:0,pitch:0,guard:0,
  nextPass:1.87,commitUntil:0};
}
function readContact(c,q,t,lastCut){
 const s=c.plan,o=c.observed,dt=t-s.seen;
 if(dt>.08&&c.selfX!==undefined){
  // Project only the other pilot's displacement, not our own dash.
  const dx=o.x-c.selfX,dz=o.z-c.selfZ;
  const closing=((o.x-q.x)*dx+(o.z-q.z)*dz)/(dt*(Math.hypot(dx,dz)||1));
  s.closing+=.61*(closing-s.closing);s.climb+=.61*((q.y-o.y)/dt-s.climb);
 }
 s.seen=t;s.slip=lastCut;
}
function flyAce(a,d,t,i){
 const e=a.unit,c=e.cpu,s=c.plan,q=c.observed,hot=s.hot>=0;
 const x=q.x-e.x,z=q.z-e.z,r=Math.hypot(x,z),alt=q.y-c.offset,dy=alt-e.y;
 const close=r<20||r<32&&s.closing>15;
 const high=dy>7||dy>3&&s.climb>10,far=r>(hot?43:51);
 const wind=d.warning,lock=a.slash||wind?.kind==='slash'||wind?.kind==='ray';
 const pressured=t>=a.react,ready=t>=a.ready&&e.jetCool<=0;
 // Reserve a landing cycle. The break and the recovery after a committed
 // strike always override movement decisions, including the phase change.
 // Budget one boost, a step and its hop, plus a few ticks of ascent.
 if(e.fuel<boostCost+stepCost+hopCost+.04&&!s.rest&&!a.result){
  s.rest=t+.48;s.recoveries++;a.jump=a.dash=Infinity;s.liftUntil=0;
 }
 if(s.rest&&t>=s.rest&&!e.air&&e.fuel>.66)s.rest=0;
 if(a.result||t<a.breakUntil||a.slash||t<a.expose){
  a.stage=a.result?a.stage:t<a.breakUntil?'broken':a.slash?'strike':'recover';
  a.jump=a.dash=Infinity;s.liftUntil=s.commitUntil=0;
  return;
 }
 const wait=t<s.commitUntil;
 const flank=rivalStepSide(e,a);
 function order(mode,hold,space){
  s.mode=a.lastMove=mode;s.since=t;s.side=flank;a.sign=-flank;
  s.commitUntil=t+hold;s.nextPass=t+space;a.ready=t+(hot?.69:.92);
  s.liftUntil=0;a.jump=a.dash=a.react=Infinity;
  // Keep the early thrust readable; salvos can fire through the rest.
  a.hold=t+.13;
 }
 const hunt=far||(!close&&r>25&&(s.closing<-9||t-s.slip<1.18||hot&&t>=s.nextPass));
 if(!wind&&!wait&&!s.rest&&ready){
  if(close&&(s.closing>7||pressured||t>=s.nextPass)&&e.fuel>.34&&
     (s.mode!=='peel'||t-s.since>2.1)&&!(hot&&r<16&&d.next-t<.48)){
   order('peel',.51,1.61);s.departures++;
   i.evade=true;i.stepSide=flank*.72;i.stepForward=-.82;
   if(!e.air||dy>0)a.jump=t+.10;
   // Step out, then fire across the separation.
   d.next=Math.min(d.next,t+.27);
  }else if(hunt&&e.fuel>boostCost+.09){
   order('pursuit',.55,1.46);i.boost=true;i.boostForward=1;i.boostSide=flank*(far?.18:.41);
   a.shifts++;s.pushes++;
   if(!e.air&&e.land>.06){
    a.dash=t+.092;s.liftUntil=t+(high?.56:.32);s.ceiling=high?alt+1:9;
   }else if(high){s.liftUntil=t+.46;s.ceiling=alt+1}
  }else if(e.air&&e.y>6&&dy< -4&&(pressured||t>=s.nextPass||t-s.since>.81)){
   order('dive',.39,1.31);s.dives++;
   i.evade=true;i.stepSide=flank*.79;i.stepForward=r>26?.87:.16;
  }else if(pressured||t>=s.nextPass||high){
   order('cross',.56,hot?1.18:1.67);s.passes++;
   i.evade=true;i.stepSide=flank;i.stepForward=r>26?.31:-.13;
   if(e.y<10||high){
    a.jump=t+.10;s.liftUntil=t+(high?.89:.56);s.ceiling=Math.min(21,alt+(hot?10:7));
   }
  }
  if(pressured&&(i.evade||i.boost))a.evades++;
 }
 const axis=s.side;
 if(s.rest){
  a.stage='cool';i.forward=r<31?-.79:.08;i.side=axis*.44;
  if(!wind&&t>=d.next)d.next=t+.22;
 }else if(t<s.commitUntil){
  a.stage=s.mode;
  // Let the fixed launch direction run free. Neutral stick avoids
  // turning a deliberate step into a sustained cruise after the cancel.
  if(s.mode==='pursuit'){i.forward=1;i.side=axis*.23}
 }else{
  const press=hot||s.mode==='pursuit'||s.mode==='dive';
  const gap=press?15:close?27:31;
  i.side=axis*(hot?.77:.61);i.forward=Math.max(-.88,Math.min(1,(r-gap)*.12));
  a.stage=i.forward<-.4?'withdraw':i.forward>.5?'close':'orbit';
 }
 if(wind){
  a.stage=wind.kind;
  if(wind.kind!=='slash')e.combat.ready=.13;
  if(lock){i.forward=0;i.side=0}
  else if(t>=s.commitUntil){
   i.side=axis*.62;i.forward=close?-.75:far?.86:s.mode==='peel'?-.44:.07;
  }
 }
 if(!s.rest&&!lock&&e.air&&t<s.liftUntil&&e.y<s.ceiling&&e.fuel>.24)i.jumpHeld=true;
 if(i.evade)a.lastStep=t;
}
// A second volley is a new warning *after* the first launch. A successful
// step freezes that volley only. No live projectile can reacquire a lock.
function planAceShot(a,d,t){
 const e=a.unit,s=e.cpu.plan,q=e.cpu.observed;
 const r=Math.hypot(q.x-e.x,q.z-e.z),dy=q.y-e.cpu.offset-e.y,hot=s.hot>=0;
 if(r>83||s.rest)return;
 const reach=r<(hot?25:22)&&Math.abs(dy)<9;
 const echo=s.echo&&r<68;
 const leaving=s.mode==='peel'&&t-s.since<.83;
 const blade=reach&&!leaving&&(s.last!=='slash'||hot&&t-s.since>.62);
 // A retreat opens the range. Alternate a pursuer's rush with a
 // punishable charged shot if the last pair failed to pin the target.
 const punish=s.last==='salvo'&&(t-s.lastEcho<2.6||t-s.slip<1.36||!blade);
 let kind='salvo';
 if(!echo){
  if(punish&&!leaving)kind='ray';
  else if(blade)kind='slash';
  else if(hot&&r>38&&s.last==='slash')kind='ray';
 }
 const duration=kind==='slash'?.54:kind==='ray'?.97:echo?.57:.63;
 d.warning={id:0,birth:t,kind,duration,cut:false,echo};
 s.echo=false;
 if(kind!=='salvo'){a.jump=a.dash=Infinity;s.liftUntil=0}
}
function afterAceShot(a,d,t,w){
 const e=a.unit,s=e.cpu.plan,hot=s.hot>=0;
 s.last=w.kind;
 if(w.kind==='salvo'){
  // A lateral shot can flow straight into a flanking dash. Make the
  // second wind-up distinct and always leave a pause after it.
  s.echo=!w.echo&&t-s.lastEcho>(hot?3.85:5.8)&&
    (hot||s.mode==='peel'||s.mode==='cross'||t-s.slip<1.05);
  if(w.echo){s.echoes++;s.lastEcho=t}
  d.next=t+(s.echo?.44:hot?1.03:1.26);
  s.nextPass=Math.min(s.nextPass,t+.29);
 }else{
  s.nextPass=a.expose+.12;
  if(hot)d.next=a.expose+.25;
 }
}
// Wind the shoulders against the pelvis on the outside of the turn.
// The leading shin changes sides at the roll reversal. All ankle goals
// stay in the biped solver and the hit test still uses its animated grip.
function carminePose(p,dt,cmd,feet,body){
 const s=p.cpu.plan,b=p.combat.blade;
 const air=gaitEase(p.y/2.6),j=gaitEase(Math.abs(p.rightSpeed)/32);
 const roll=Math.max(-1,Math.min(1,p.rightSpeed/36));
 const fall=s.mode==='dive'&&p.time-s.since<.78?gaitEase((4-p.vy)/16)*air:0;
 const slash=b?gaitEase(1-b.tick/b.hit):s.guard;
 const sweep=b?Math.sin(Math.PI*gaitSat((b.tick-b.hit+10)/32)):0;
 const bank=s.bank+=(roll-s.bank)*(1-Math.exp(-dt*13));
 const pitch=s.pitch+=(fall-s.pitch)*(1-Math.exp(-dt*19));
 const add=(name,x)=>cmd[name]=(cmd[name]||0)+x;
 const hot=s.hot>=0?gaitEase((p.time-s.hot)/.26):0;
 const coil=slash*(1+.14*hot);
 body[2]+=13*bank-18*coil+14*sweep;
 body[3]+=15*bank+5*coil-8*sweep;
 body[4]+=9*pitch+5*coil;
 body[0]+=.044*bank;
 add('waist',-23*bank+29*coil-23*sweep);
 add('neck',11*bank-14*coil+11*sweep);
 add('pitch',15*pitch+6*hot*j);add('nod',-14*pitch-5*hot*j);
 add('lean',-9*bank-9*coil);
 add('shoulder1',-31*coil+22*sweep-14*pitch);
 add('elbow1',30*coil+12*j);add('spread1',27*coil+18*Math.abs(bank));
 add('twist1',-28*coil+17*sweep);
 add('shoulder-1',16*coil-17*sweep);add('spread-1',9*pitch+11*coil);
 for(const side of [-1,1]){
  const f=feet[side],lead=side*bank,up=Math.max(0,lead);
  const stride=air*(.15*lead+.11*side*(pitch+coil-sweep));
  f.step+=stride;f.anchorZ=f.nextZ=f.step;
  f.stepX+=air*side*(.053*j+.034*pitch);
  const raise=air*(.14*up+.078*(side>0?pitch+coil:sweep));
  f.lift+=raise;f.clearance=Math.max(0,f.lift-p.y/p.scale);f.pitch+=air*(11*j-26*up-7*side*pitch);
 }
}
function moveAce(p,dt){
 const a=p.ace,e=a.unit,d=p.duel,t=p.time,c=e.cpu;
 // Stamp the visible contact at 8 Hz; a committed move has its own aim.
 if(t>=c.sample){
  const next=cockpitCenter(p);
  if(c.plan){readContact(c,next,t,d.lastCut);c.selfX=e.x;c.selfZ=e.z}
  c.observed=next;c.sample=t+.125;
 }
 c.mark=a.slash?.aim||d.warning?.aim||c.observed;
 const x=c.observed.x-e.x,z=c.observed.z-e.z,dist=Math.hypot(x,z);
 const high=c.observed.y-e.y>12,wind=d.warning,retreat=t<a.expose,ready=t>=a.ready;
 const input={};
 if(c.plan)flyAce(a,d,t,input);
 else if(a.result){a.jump=a.dash=Infinity}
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
 if(c.plan)c.plan.guard=wind?.kind==='slash'?gaitEase((t-wind.birth)/.4):0;
 const steps=e.stepCount,arc=e.arc;
 rangeAdvance(e,input,dt);
 if(e.stepCount!==steps){breakLinks(p);d.evades++}
 if(arc!=='float'&&e.arc==='float')a.floats++;
 if(!wind&&a.react<t-.12)a.react=Infinity;
 if(c.plan){
  const s=c.plan,hot=s.hot>=0?gaitEase((t-s.hot)/.32):0;
  const fins=gaitEase((e.streak+.4*e.vent)*.94);
  e.kit.fan=Math.max(e.kit.fan,(.24+.48*hot)*fins+.22*hot);
  // Store the exact wing tips at 40 Hz. Old samples survive the next
  // direction change, independently of drawing frequency / reduced FX.
  while(s.wakes.length&&t-s.wakes[0].birth>.245)s.wakes.shift();
  if(!a.result&&hot&&t-(s.wakes.at(-1)?.birth??-1)>=.025-1e-7){
   s.wakes.push({birth:t,strength:fins*hot,tips:[wingPoint(e,-1,2),wingPoint(e,1,2)]});
  }
 }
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
   a.burst={...h,sky:p.sky,y:h.y+1.43,base:e.y,yaw:bodyYaw(e),vy:e.vy,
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
  if(p.site||p.front){
   const h=p.front?(frontRound(p,cockpitCenter(e),origin,'cover',1,.32)||frontRound(p,origin,end,'cover',1,.76)):siteRound(p,origin,end,9,'cover',1,.76);
   if(h){end.x=h.x;end.y=h.y;end.z=h.z}
  }
  a.beam={birth:t,origin,end,aim,hit:false};a.beams++;
  a.expose=t+1.56;d.next=t+1.98;a.ready=a.expose+.04;
 }else{
  e.cpu.mark=aim;a.slash={aim,birth:t,cut:w.cut,checked:false};
  startCut(e,0,1,true);a.swings++;
  a.expose=t+1.41;d.next=t+1.71;a.ready=a.expose+.04;
 }
 if(e.cpu.plan)afterAceShot(a,d,t,w);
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
   if(sw&&flaredContact(sw.base,sw.tip,body,body)>=0&&(!p.front||!streetSight(p,cockpitCenter(e)))){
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
 if(e.cpu.plan)return planAceShot(a,d,t);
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
 const plan=e.cpu.plan;
 return {ai:plan?'tactical':'base',mode:plan?.mode,overdrive:plan?.hot>=0,ignition:plan?.hot,
  dives:plan?.dives,passes:plan?.passes,pursuits:plan?.pushes,peels:plan?.departures,rests:plan?.recoveries,
  echoes:plan?.echoes,echo:!!p.duel.warning?.echo,
  name:rivalName,hp:Math.ceil(d.hp-1e-8)||0,shield:Math.ceil(d.shield-1e-8)||0,en:e.fuel,regen:d.regen,
  x:e.x,y:e.y,z:e.z,yaw:e.yaw,arc:e.arc,stage:a.stage,attack:p.duel.warning?.kind,
  counters:a.counters,exposed:rivalOpening(p)?a.expose-p.time:0,steps:e.stepCount,floats:a.floats,boosts:a.shifts,
  shots:a.shots,beams:a.beams,slashes:a.swings,breaks:a.breaks,cutLinks:a.cutLinks,
  reactions:a.evades,contacts:a.hits,result:a.result,finish:a.finish};
}
function classicRivalTape(n){
 return {attackHeld:n>=126&&n<556||n>=653&&n<910||n>=995&&n<1338,
  attack:n===1402||n===1435||n===1468||n===1512,side:n>=226&&n<246?1:n>=455&&n<476||n>=1214&&n<1232?-1:0,
  evade:n===226||n===455||n===772||n===1214,jump:n===239,
  forward:n>=826&&n<875||n>=1120&&n<1155||n>=1278&&n<1319?1:0,
  boost:n===826||n===1120||n===1278};
}

// Fixed 120 Hz pilot inputs. The live opponent never reads this timeline.
// Keep the opening exchange as a reference, then follow the second wave up.
function rivalTape(n){
 const between=(x,y)=>n>=x&&n<y;
 return {attackHeld:between(126,556)||between(653,910)||between(995,1215)||between(1466,1652),
  side:between(226,246)||between(1202,1222)?1:between(455,476)||between(1510,1529)?-1:0,
  evade:n===226||n===455||n===772||n===1202||n===1510,
  jump:n===239||n===840||n===1214||n===1522,jumpHeld:between(840,895),
  forward:between(826,875)||between(1372,1462)||between(1567,1652)?1:0,
  boost:n===826||n===1375||n===1567};
}
