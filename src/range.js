// yaw is the movement and lock reference. The visual hull adds faceOffset.
// +strafe goes screen right. Positions, event origins and velocities are in metres.
const fieldLimit=104,arenaLimit=160,rangeStep=1/120;
// Scale the launch and gravity together to keep the original cancel rhythm.
// Velocities are in m/s, acceleration and braking in m/s².
const flightCeiling=28,launchSpeed=23.8,fallLimit=38;
// Hold-to-climb and aerial cancels share a tuning switch. The initial jump,
// fall, ground step, boost costs and input windows are common to both.
const airFast={liftCap:28,liftAccel:28,floatAccel:18,stepGain:1.2,carryCap:51,coastDrag:.20,floatDrag:.32};
const airBase={liftCap:launchSpeed,liftAccel:2.7,floatAccel:14.8,stepGain:1,carryCap:39,coastDrag:.43,floatDrag:.49};
const airTune=p=>p.fastAir?airFast:airBase;
const hoverSpeed=12,fastHover=16,groundRecharge=1.65,airRecharge=.26;
const boostCost=.213,cruiseDrain=.095,cruiseSpeed=58;
const quickCost=.14,quickSpeed=86,quickWindow=.16,quickCooldown=.39;
const radialClamp=(x,z,max=1)=>{const k=Math.min(1,max/(Math.hypot(x,z)||1));return [x*k,z*k]};
const slew=(a,b,d)=>a+Math.max(-d,Math.min(d,b-a));
// The input is one action. Keep its choice separate from motion, so different
// attack animations can be selected later without changing the bindings.
const mainPulse={name:'PULSE',periods:[16,13,11,9,8],speed:166,windup:.066,life:1.42};
// Input is sampled once per press, before any fixed ticks consume movement.
// Free aim only assists a contact in front. It never changes the camera lock.
const bladeRange=20,bladeCone=Math.cos(24*Math.PI/180);
function bladeTarget(p){
 const inReach=id=>kiteLive(p,id)&&kiteRange(p,id)<=bladeRange&&Math.abs(dronePoint(p,id).y-p.y-7.6)<=10&&(!p.front||!streetSight(p,dronePoint(p,id)));
 if(p.focus>=0)return inReach(p.focus)?p.focus:-1;
 let best=-1,score=Infinity;
 for(let id=0;id<contactCount(p);id++){
  if(!inReach(id))continue;
  const a=kiteGuide(p,id),x=a.x-p.x,z=a.z-p.z,d=Math.hypot(x,z);
  const dot=(Math.sin(p.yaw)*x+Math.cos(p.yaw)*z)/(d||1);
  if(dot<bladeCone)continue;
  const cost=d+45*(1-dot);
  if(cost<score){best=id;score=cost}
 }
 return best;
}
// A relay extends one new press only. Holding a gun command (or releasing
// charge) still uses the original 20 m decision, including in a close pack.
function relayTarget(p){
 const m=p.mission,id=p.focus;
 if(!m?.rush||p.ace||m.linkUntil<=p.time||!kiteLive(p,id))return -1;
 return kiteRange(p,id)<=38&&Math.abs(dronePoint(p,id).y-p.y-7.6)<=9&&(!p.front||!streetSight(p,dronePoint(p,id)))?id:-1;
}
function relayCut(p,id){
 const m=p.mission;
 startCut(p,id,m.linkStage,false,true);
 m.linkUntil=-1;
 rangeEmit(p,1,.76);
}
function attackEdge(p,input){
 const f=p.combat,held=!!input.attackHeld;
 const down=input.attack||held&&!f.wasHeld;
 // Snapshot a real release before movement and before a second press.
 // This survives a render frame shorter than a 120 Hz simulation tick.
 if(f.chargeEnabled&&f.chargeTicks===chargeLimit&&(!held||input.attack)&&!f.release){
  f.release={near:bladeTarget(p),lock:p.focus,heading:bodyYaw(p)};
 }
 if(down&&!f.release&&!isBraced(f)){
  const relay=relayTarget(p);
  // Buffer a tap during the brief transfer, including the hit-stop frames.
  if(p.mission?.linkUntil>p.time&&f.blade?.scored&&p.focus<0&&p.autoFocus&&p.arena.transfer>=0){
   f.buffer=1;f.wasHeld=held;return;
  }
  const id=relay>=0?relay:bladeTarget(p);
  f.kind=id>=0?'blade':'pulse';
  if(id>=0){
   f.chargeTicks=0;f.readyAt=-10;f.queue=0;
   if(relay>=0){
    if(f.blade)f.buffer=1;
    else relayCut(p,id);
   }else if(!f.blade)startCut(p,id,1,false);
   else if(f.blade.target===id&&!f.blade.heavy&&f.blade.stage+f.buffer<3)f.buffer++;
  }else f.queue=.335;
 }
 f.wasHeld=held;
}
function startCut(p,target,stage,heavy,relay=false){
 const f=p.combat;
 const hit=relay?Math.max(stage===3?29:24,Math.ceil((kiteRange(p,target)-10)*120/94)+7):
  heavy?35:stage===3?29:stage===2?22:25;
 f.blade={id:++f.swings,stage,target,heavy,relay,tick:0,hit,hold:0,scored:false,
  life:hit+(heavy?42:stage===3?36:28),chain:hit+13};
 f.queue=f.raise=f.ready=f.reload=0;f.run=0;
 if(heavy)f.chargedCuts++;
 // The strike steers the lunge, but a held manual boost stays connected.
 // Only a fresh thrust command cancels the strike.
 p.autoJet=p.stepOpen=false;p.carryMask=p.boost=0;
 p.quickAge=1;p.arc='';p.pending=-1;
 if(heavy){
  // Do not let an older buffered dash cancel a newly released charge.
  p.stepBuffer=p.jetBuffer=0;f.buffer=0;
  rangeEmit(p,1,.85);
 }
 p.hotBrake=true;p.faceTail=0;
 const a=kiteGuide(p,target),dx=a.x-p.x,dz=a.z-p.z,len=Math.hypot(dx,dz)||1;
 kickFeedback(p,[dx/len,dz/len],heavy?.89:.48);
}
function cancelCut(p){
 const f=p.combat;
 if(!f.blade)return;
 f.blade=null;f.buffer=0;f.cancels++;
}
function advanceCut(p){
 const f=p.combat,b=f.blade;
 if(!b)return;
 if(b.hold>0){b.hold--;return}
 b.tick++;
 if(f.buffer&&b.scored&&b.tick>=b.chain&&relayTarget(p)>=0){
  f.buffer=0;relayCut(p,p.focus);return;
 }
 if(f.buffer&&kiteLive(p,b.target)&&b.tick>=b.chain){
  f.buffer--;
  startCut(p,b.target,b.stage+1,false);
 }else if(b.tick>=b.life){f.blade=null;f.buffer=0}
}
function cutPhase(b){
 const t=b.tick,span=b.heavy?15:12;
 const stroke=gaitEase((t-b.hit+span)/(2*span));
 const ready=gaitEase(t/Math.max(6,b.hit-span));
 const release=1-gaitEase((t-b.hit-span)/(b.life-b.hit-span));
 return {stroke,weight:ready*release,release,span};
}
function cutDrive(p,b){
 const a=dronePoint(p,b.target),dx=a.x-p.x,dz=a.z-p.z;
 const d=Math.hypot(dx,dz)||1,limit=b.relay?108:b.heavy?94:70;
 // Drive up to the contact ring and keep tangential momentum on recovery.
 const speed=b.tick<=b.hit?Math.min(limit,Math.max(0,(d-10.3)*(b.heavy?28:19))):0;
 return [dx/d*speed,dz/d*speed,b.relay?1560:b.heavy?1300:650];
}
function cutPose(p,b,cmd,targets){
 const {stroke:t,weight:w}=cutPhase(b),side=b.stage===2?-1:1;
 const sweep=side*(2*t-1),strong=b.heavy||b.stage===3;
 const rise=strong?1-t:b.stage===2?t:1-t;
 const set=(key,value)=>cmd[key]+=(value-cmd[key])*w;
 set('waist',25*sweep);set('neck',-21*sweep);set('nod',5-10*rise);
 set('lean',-10*sweep);set('pitch',strong?18*t:5+9*t);
 set('shoulder-1',36+31*rise);set('spread-1',21-17*sweep);
 set('twist-1',-21*sweep);set('elbow-1',19+38*Math.abs(sweep));
 set('wrist-1',-18*sweep);set('roll-1',16*sweep);set('grip-1',98);
 set('shoulder1',8-31*sweep);set('spread1',20+14*t);
 set('elbow1',62-25*t);set('twist1',19*sweep);set('grip1',78);
 for(const dir of [-1,1]){
  const foot=targets[dir];
  foot.step+=dir*w*(.16*sweep+.06);
  foot.stepX+=dir*w*.07;
  foot.lift+=.095*w*(dir<0?1-t:t);
  foot.pitch+=w*(dir<0?4:12);
 }
 return w*sweep;
}
// Record the moving edge at simulation frequency. Hand position and stroke
// endpoints are in world coordinates, so a dodge cannot drag the afterimage.
function sampleCut(p){
 const f=p.combat,b=f.blade;
 if(!b)return;
 const {stroke,release,span}=cutPhase(b);
 const base=p.socket?p.socket(p):{x:p.x,y:p.y+7.6,z:p.z};
 const target=dronePoint(p,b.target),dx=target.x-base.x,dy=target.y-base.y,dz=target.z-base.z;
 const d=Math.hypot(dx,dy,dz)||1,h=Math.hypot(dx,dz)||1;
 const fx=dx/d,fy=dy/d,fz=dz/d;
 const bold=p.actionPose&&p.dynamicPose;
 const tilt=bold&&p.fullMotion&&!b.heavy?[0,-.17,2.07,-1.53][b.stage]:bold?(b.heavy?.73:b.stage===1?-.72:b.stage===2?2.84:-1.36):b.heavy?-.42:b.stage===1?-.62:b.stage===2?2.45:-1.32;
 const angle=(stroke-.5)*(bold&&p.fullMotion&&!b.heavy?[0,3.94,3.34,3.11][b.stage]:bold?(b.heavy?4.18:b.stage===3?3.18:3.7):b.heavy?3.5:2.78);
 const c=Math.cos(angle),s=Math.sin(angle),u=Math.cos(tilt),v=Math.sin(tilt);
 const sx=dz/h,sz=-dx/h;
 const vx=fx*c+s*(sx*u+sz*fy*v),vy=fy*c+s*h/d*v,vz=fz*c+s*(sz*u-sx*fy*v);
 const reach=(b.heavy?15.8:b.stage===3?12.9:11.5)*gaitEase(b.tick/10)*release;
 const tip={x:base.x+vx*reach,y:base.y+vy*reach,z:base.z+vz*reach};
 const first=b.tick===b.hit&&!b.scored;
 // The grip defines reach. The visible edge starts at the moving hilt.
 const visibleBase=p.edgeSocket?p.edgeSocket(p,b,tip,release):base;
 f.ribbon.push({id:b.id,base:visibleBase,tip,t:p.time,heavy:b.heavy,
  intensity:release*(.28+.72*gaitSat(1-Math.abs(b.tick-b.hit)/(span+4)))});
 if(p.front&&first)districtBlast(p,tip,b.heavy?12:6,b.heavy?31:10,'blade');
 if(p.site&&Math.abs(b.tick-b.hit)<=5)cutThroughSite(p,visibleBase,tip,b.heavy?2.1:1.2,'blade');
 if(!first)return;
 b.scored=true;
 if(d>reach+3.2||!kiteLive(p,b.target)||p.front&&streetSight(p,target))return;
 const id=b.target,amount=b.heavy?32:[0,7,9,15][b.stage];
 b.hold=b.heavy?9:b.stage===3?7:4;
 if(b.relay)p.mission.relays++;
 f.cutHits++;f.power[id]+=amount;f.cutAt=p.time;f.cutPower=amount;f.cutTarget=id;
 f.flash[id]=f.stops[id]=f.accent=p.time;
 f.kicks[id]=b.stage===2?-1:1;
 if(p.arena)strikeKite(p,id,b.heavy?'heavy':b.stage===3?'smash':'cut',amount,f.kicks[id]);
 f.bursts.push({x:target.x-fx*1.4,y:target.y-fy*1.4,z:target.z-fz*1.4,
  birth:p.time,target:id,hard:true,slash:true,heavy:b.heavy,id:b.id+71,dx:fx,dy:fy,dz:fz});
}
function combatState(){
 return {kind:'pulse',support:true,wingNext:0,wingFollow:null,hipFollow:null,wings:[],auxShots:0,auxHits:0,auxBeat:-10,auxTone:0,salvos:0,fanView:0,fanHits:0,echoHits:0,
  wasHeld:false,release:null,blade:null,swings:0,cutHits:0,chargedCuts:0,cancels:0,
  cutAt:-10,cutPower:0,cutTarget:-1,buffer:0,ribbon:[],rapid:true,chargeEnabled:true,chargeTicks:0,readyAt:-10,beam:null,beams:0,beamHits:0,
  power:kiteNames.map(()=>0),shots:0,hits:0,run:0,accent:-10,chain:0,frame:0,queue:0,
  stops:kiteNames.map(()=>-10),kicks:kiteNames.map(()=>0),reload:0,ready:0,raise:0,report:-10,
  contact:-10,lastId:-1,bursts:[],rounds:[],flash:[-10,-10,-10]};
}
// A short local pause at the point of impact, followed by smooth catch-up.
// Steering, the input queue, recoil, EN and all other drones keep ticking.
const hitHold=5*rangeStep;
function kiteClock(p,id,time){
 const t=time-p.combat.stops[id];
 if(t<0||t>hitHold+.15)return time;
 if(t<=hitHold)return p.combat.stops[id];
 return time-hitHold*(1-gaitEase((t-hitHold)/.15));
}
function markContact(p,target,b){
 const f=p.combat,t=p.time;
 f.chain=f.lastId===target&&t-f.contact<.28?f.chain+1:1;
 const hard=f.chain===1||((f.chain-1)%8===0&&t-f.stops[target]>.36);
 f.power[target]++;f.hits++;f.lastId=target;f.flash[target]=f.contact=t;
 if(hard){
  f.stops[target]=f.accent=t;
  f.kicks[target]=b.id%2===0?1:-1;
 }
 if(p.arena)strikeKite(p,target,'pulse',1,b.id%2?1:-1);
 return hard;
}
// Keep the unloaded drones' clearance manoeuvre identical to the rendered mesh.
function dronePoint(p,id,time=p.time){
 if(p.cpu)return p.cpu.mark;
 if(p.ace&&id===0)return rivalCentre(p,time);
 const a=p.arena?drillPoint(p,id,time):kiteAt(id,kiteClock(p,id,time));
 if(p.titan||p.arena?.units[id].dead)return a;
 if(id!==p.focus&&id!==p.combat.blade?.target){
  const x=a.x-p.x,z=a.z-p.z,r=Math.hypot(x,z);
  const dot=(Math.sin(p.yaw)*x+Math.cos(p.yaw)*z)/(r||1);
  // Unlocked drones normally rise out of the way. Keep a frontal one
  // reachable until the pilot actually passes underneath it.
  const front=p.focus<0?gaitEase((dot-.68)/.21)*gaitEase((r-5)/4):0;
  a.y+=20*(1-gaitEase((r-11)/15))*(1-front);
 }
 return a;
}
// Impose a small, seeded lateral bend in the shot-local plane. The curve
// rejoins the original path with zero slope before it reaches the contact.
// This is sampled by both physics and the ribbon renderer, even after a switch.
function pulseBend(dir,length,id,run){
 const az=id*2.39996+.68*Math.sin(7.21*id);
 const side=Math.hypot(dir.x,dir.z)||1;
 const ax=dir.z/side,az0=-dir.x/side;
 const reach=Math.min(55,Math.max(0,length-4)*.90);
 const radius=Math.min(2.15,reach*.083)*(.60+.40*Math.sin(8.34*id)**2)*(run===1?.24:1);
 const u=radius*Math.cos(az),v=radius*Math.sin(az);
 return {x:u*ax+v*dir.y*az0,y:v*side,z:u*az0-v*dir.y*ax,duration:reach/mainPulse.speed};
}
function pulseAt(out,b,age){
 const v=b.bend,t=v.duration>0?gaitSat(age/v.duration):1;
 const k=6.75*t*(1-t)*(1-t);
 out.x=b.origin.x+b.vx*age+v.x*k;
 out.y=b.origin.y+b.vy*age+v.y*k;
 out.z=b.origin.z+b.vz*age+v.z*k;
 return out;
}
const chargeLimit=180,beamDelay=10,beamPower=18;
const beamHold=.394,beamFade=.248,beamDuration=beamHold+beamFade;
const beamBrace=beamDelay+Math.ceil(beamDuration/rangeStep)+5;
const waveTicks=[0,23,47],waveLife=.48;
const beamLevel=age=>age<0?0:1-gaitEase((age-beamHold)/beamFade);
function clearCharge(f){
 f.chargeTicks=0;f.readyAt=-10;f.queue=0;f.wasHeld=false;f.release=null;f.buffer=0;
}
function isBraced(f){return !!f.beam&&f.beam.tick<beamBrace}
function divingBeam(p){return !!(p.air&&p.vy<0&&isBraced(p.combat)&&p.combat.beam.slide)}
function chargeTick(p,i){
 const f=p.combat;
 if(f.beam){
  f.beam.tick++;
  if(f.beam.tick>=beamBrace+48)f.beam=null;
 }
 if(isBraced(f))return;
 if(!f.chargeEnabled){f.chargeTicks=0;f.release=null;return}
 if(f.release){
  const {near,lock,heading}=f.release;
  f.release=null;f.chargeTicks=0;f.readyAt=-10;f.queue=0;
  if(kiteLive(p,near)){
   f.kind='blade';
   startCut(p,near,1,true);
  }else{
   // Only the emitter has a firing clock. Movement, EN and input buffers
   // run on the exact same timeline as during ordinary piloting.
   f.kind='pulse';
   f.beam={tick:0,echo:f.support&&lock>=0,slide:false,waves:[],lock,target:-1,start:null,end:null,heading,birth:p.time};
  }
 }else if(i.attackHeld){
  if(f.chargeTicks<chargeLimit&&++f.chargeTicks===chargeLimit)f.readyAt=p.time;
 }else f.chargeTicks=0;
}
function releaseBeam(p){
 const f=p.combat,b=f.beam;
 const tip=p.fireSocket?p.fireSocket(p):p.socket?p.socket(p):{x:p.x,y:p.y+9,z:p.z};
 b.start=tip;b.target=b.lock;
 if(b.lock>=0){
  b.end=dronePoint(p,b.lock);
  if(!kiteLive(p,b.lock))b.target=-1;
 }
 else{
  const x=Math.sin(b.heading),z=Math.cos(b.heading);
  let distance=220;
  for(let j=0;j<contactCount(p);j++){
   if(!kiteLive(p,j))continue;
   const a=dronePoint(p,j),dx=a.x-tip.x,dz=a.z-tip.z,d=dx*x+dz*z;
   if(d>0&&d<distance&&Math.hypot(dx*z-dz*x,(a.y-tip.y)*1.22)<4.1){
    distance=d;b.target=j;
   }
  }
  b.end={x:tip.x+x*distance,y:tip.y,z:tip.z+z*distance};
 }
 f.beams++;
 let hits=b.target>=0?[{id:b.target,q:b.end}]:[];
 if(p.mission?.rush&&!p.ace){
  // Intersect one world-space cylinder on the fire tick. Behind-camera and
  // off-axis hulls never receive damage. The beam holds this line in space
  // even if the current target is destroyed or the pilot switches lock.
  const x=b.end.x-tip.x,y=b.end.y-tip.y,z=b.end.z-tip.z;
  const len=Math.hypot(x,y,z)||1,dx=x/len,dy=y/len,dz=z/len;
  const reach=Math.min(Math.max(172,len+25),dy<0?(tip.y-.2)/-dy:Infinity);
  b.exit={x:tip.x+dx*reach,y:tip.y+dy*reach,z:tip.z+dz*reach};
  hits=[];
  for(let id=0;id<contactCount(p);id++){
   if(!kiteLive(p,id))continue;
   const q=dronePoint(p,id),x=q.x-tip.x,y=q.y-tip.y,z=q.z-tip.z;
   const depth=x*dx+y*dy+z*dz;
   if(depth>0&&depth<=reach&&Math.hypot(x-depth*dx,y-depth*dy,z-depth*dz)<=(p.arena.units[id].role===3?8.7:6.15))
    hits.push({id,q,depth});
  }
  hits.sort((a,b)=>a.depth-b.depth);
  b.contacts=hits.map(h=>h.q);
  if(hits.length){
   b.target=hits[0].id;b.end=hits[0].q;
   if(!p.front)p.mission.pierced+=hits.length-1;
  }else b.target=-1;
 }
 if(p.front){
  hits=frontBeam(p,b,hits);
  if(p.mission?.rush&&!p.ace)p.mission.pierced+=Math.max(0,hits.length-1);
 }
 if(p.site)cutThroughSite(p,{x:p.x,y:p.y+7.6,z:p.z},b.exit||b.end,2.5,'beam');
 for(const {id,q} of hits){
  f.beamHits++;f.power[id]+=beamPower;
  if(p.arena)strikeKite(p,id,'beam',beamPower);
  f.stops[id]=f.flash[id]=f.accent=p.time;f.kicks[id]=1;
  const d=Math.hypot(q.x-tip.x,q.y-tip.y,q.z-tip.z)||1;
  f.bursts.push({x:q.x,y:q.y,z:q.z,birth:p.time,id:f.shots+37,target:id,hard:true,
   dx:(q.x-tip.x)/d,dy:(q.y-tip.y)/d,dz:(q.z-tip.z)/d});
 }
}
// Normal motion and slide discharge share lock clearance and deck limits.
function moveInField(p,target,dt){
 const sx=p.x,sz=p.z;
 if(target)orbitClearance(p,target,dt);
 // A soft fence kills only the normal component. Tangential speed survives.
 for(const axis of ['x','z']){
  const key='v'+axis;
  const limit=axis==='z'?(p.depth??p.bound):p.bound;
  const safe=Math.sqrt(2*86*Math.max(0,limit-Math.sign(p[key])*p[axis]));
  p[key]=Math.sign(p[key])*Math.min(safe,Math.abs(p[key]));
  p[axis]=Math.max(-limit,Math.min(limit,p[axis]+p[key]*dt));
 }
 if(p.titan)orreryClearance(p);
 if(p.site)siteMove(p,sx,sz);
 if(p.front)frontMove(p,sx,sz);
 p.v=Math.hypot(p.vx,p.vz);
}
// A neutral stick retains momentum throughout the discharge. Keep the exact
// air-step and jump arc solvers. Steering and counter-input stay responsive.
function beamGlide(p,dx,dz,m,dt,speed){
 const v=p.v||1,nx=p.vx/v,nz=p.vz/v;
 const along=dx*nx+dz*nz;
 if(m>.05&&(along<.1*m||p.v<=speed*m))return null;
 if(p.air&&p.hotBrake&&m<.05)return null;
 const twist=(nx*dz-nz*dx)*dt*3.8,c=Math.cos(twist),s=Math.sin(twist);
 const next=Math.max(speed*m,p.v*Math.exp(-dt*(p.air?.43:.65)));
 return [(nx*c-nz*s)*next,(nz*c+nx*s)*next,240];
}
// Shared flight integration keeps vertical speed, gravity, floor contact
// and the single landing impulse identical with or without a discharge.
function advanceFlight(p,dt,quick){
 if(p.lift){p.fuel=Math.max(0,p.fuel-.33*dt);p.refill=.22}
 const soft=p.arc==='float';
 const gravity=soft?25.4+12*gaitEase((p.jumpAge-.56)/.38):38.2;
 if(p.lift){
  // Re-engaging thrust during descent arrests the fall before climbing.
  const tune=airTune(p);
  const accel=p.vy<0?100:p.vy<10?48:soft?tune.floatAccel:tune.liftAccel;
  p.vy=Math.min(tune.liftCap,p.vy+accel*dt);
 }else p.vy=Math.max(-fallLimit,p.vy-gravity*dt);
 // Limit the last few metres of upward travel only. No hover assist on release.
 const level=p.front?streetLevel(p):null;
 const maxY=level?level.ceiling:flightCeiling;
 if(p.vy>0)p.vy=Math.min(p.vy,Math.sqrt(2*90*Math.max(0,maxY-p.y)));
 const deck=level?level.floor:p.site?siteFloor(p):0;
 p.y+=p.vy*dt;
 if(p.y>=maxY){p.y=maxY;p.vy=0}
 if(p.y<=deck&&p.vy<0){
  p.hit=Math.min(1.2,Math.abs(p.vy)/24);p.air=false;p.land=0;p.landings++;p.y=deck;p.vy=0;
  if(level)streetLanding(p,level);
  if(p.front&&p.hit>.6)streetImpulse(p,p.x,p.y,p.z,6+p.hit*3);
  if(p.site&&deck>0&&p.hit>.74)siteShock(p,{x:p.x,y:p.y,z:p.z},1.2,'land');
  p.arc='';p.stepOpen=false;
  if(!p.autoJet)p.carryMask=0;
  if(!quick)p.refill=Math.min(p.refill,.05);
  rangeEmit(p,2,p.hit);
 }
}
function emitBeam(p){
 const b=p.combat.beam;
 // The four echoes have their own clock. The next attack, even a new
 // lock, cannot drag a staged group along with the moving emitter.
 if(b.echo&&(!p.combat.support||!kiteLive(p,b.lock)))b.echo=false;
 if(b.echo&&b.tick===echoStage)stageEcho(p,b.lock);
 if(b.tick===beamDelay){releaseBeam(p);rangeEmit(p,1,1.1)}
 // Save the origin and axis only on emission. Detached fronts cannot
 // snap back to the moving hand or chase a different target.
 if(waveTicks.includes(b.tick-beamDelay)){
  const origin=!b.waves.length?b.start:p.fireSocket?p.fireSocket(p):p.socket?p.socket(p):{x:p.x,y:p.y+9,z:p.z};
  const end=b.exit||(b.target>=0?dronePoint(p,b.target):b.end);
  b.waves.push({origin,end,birth:p.time});
 }
}
function driveAction(p,input,dt){
 const f=p.combat;
 f.reload-=dt;f.ready-=dt;
 if(isBraced(f)){
  f.beam.slide=p.v>.05||p.air||p.stepOpen;
  f.frame=slew(f.frame,f.beam.lock>=0?1:0,dt*3.4);
  f.raise=1;f.ready=.08;f.reload=0;return;
 }
 // Do not orbit the camera for a tap. Only sustained fire gets extra space.
 if(f.blade){f.frame=slew(f.frame,1,dt*6);f.raise=0;return}
 const frame=f.run>=2&&p.time-f.report<.235&&p.focus>=0;
 f.frame=slew(f.frame,frame?1:0,dt*(frame?2.7:1.85));
 if((f.queue>0||input.attackHeld&&f.kind==='pulse')&&f.reload<=0)f.ready=.23;
 const raise=f.ready>0||f.queue>0||input.attackHeld&&f.kind==='pulse';
 f.raise=slew(f.raise,raise?1:0,dt*(raise?11:5.7));
}
function launchPulse(p,action){
 const f=p.combat;
 f.run=p.time-f.report>.255?1:f.run+1;
 const from=p.fireSocket?p.fireSocket(p):p.socket?p.socket(p):{x:p.x,y:9+p.y,z:p.z};
 let dx=Math.sin(bodyYaw(p)),dz=Math.cos(bodyYaw(p)),dy=-.025;
 if(p.focus>=0){
  const a=dronePoint(p,p.focus);
  const eta=Math.hypot(a.x-from.x,a.y-from.y,a.z-from.z)/action.speed;
  const b=dronePoint(p,p.focus,p.time+eta);
  dx=b.x-from.x;dy=b.y-from.y;dz=b.z-from.z;
  // Stagger contact points within the hull silhouette. Keep the first shot centred.
  const w=Math.min(1,(f.run-1)*.34),a0=(f.shots+1)*2.39996;
  const d=Math.hypot(dx,dz)||1,shift=w*1.12*Math.cos(a0);
  dy+=w*.68*Math.sin(a0);
  const ox=dz/d*shift;dz-=dx/d*shift;dx+=ox;
 }
 const len=Math.hypot(dx,dy,dz)||1,scale=action.speed/len;
 const bend=pulseBend({x:dx/len,y:dy/len,z:dz/len},p.focus<0?48:len,f.shots+1,f.run);
 f.rounds.push({...from,bend,origin:from,id:++f.shots,birth:p.time,life:action.life,
  vx:dx*scale,vy:dy*scale,vz:dz*scale});
 const prior=f.wings.length;
 wingVolley(p);
 // The existing wave has already advanced. Bind newborn effects on the
 // current pose as well, before a high-refresh renderer can see a placeholder.
 if(p.kit&&f.wings.length>prior)advanceWings(p,prior);
 const ticks=f.rapid?action.periods[Math.min(f.run,action.periods.length)-1]:24;
 f.queue=0;f.reload=(ticks-.5)*rangeStep;f.report=p.time;f.ready=.225;
}
// Optional companion volley. The orbs leave the rig once, hang at their
// own world positions, then draw staggered arcs through the recorded scene.
const fanRange=72,fanLife=.36,echoStage=beamDelay+36;
const echoLaunch=beamDelay+Math.ceil(beamDuration/rangeStep);
// Assign pairs from the dorsal banks, leaving the locked unit to the arm
// and waist. Prefer opposite flanks and avoid repeating the first pair.
function wingSpread(p,id,count,previous=[]){
 if(!p.mission?.rush||p.ace)return Array(count).fill(id);
 const seen=[],q=kiteGuide(p,id),yaw=Math.atan2(q.x-p.x,q.z-p.z);
 for(let j=0;j<contactCount(p);j++){
  if(!kiteLive(p,j)||j===id)continue;
  const r=kiteGuide(p,j),d=kiteRange(p,j);
  const angle=arcDelta(Math.atan2(r.x-p.x,r.z-p.z)-yaw);
  if(d<8||d>123||Math.abs(angle)>1.12)continue;
  seen.push({id:j,angle,cost:Math.abs(Math.abs(angle)-.34)+d*.003+(previous.includes(j)?2:0)});
 }
 const targets=[];
 for(let i=0;i<count;i++){
  const cost=b=>b.cost+(i===1&&Math.sign(b.angle)===Math.sign(targets[0]?.angle)?.6:0);
  seen.sort((a,b)=>cost(a)-cost(b)||a.id-b.id);
  targets.push(seen.shift()||{id});
 }
 const ids=targets.map(q=>q.id);
 const n=new Set([id,...ids]).size;
 p.mission.peak=Math.max(n,p.mission.peak);
 if(n>1)p.mission.spread++;
 return ids;
}
function wingVolley(p){
 const f=p.combat,id=p.focus;
 if(!f.support||id<0||!f.wasHeld||f.run<3||p.time<f.wingNext)return;
 const d=kiteRange(p,id),near=d<=30,high=d>=45;
 const serial=++f.salvos;
 f.wingNext=p.time+(near?.56:p.mission?.wide&&!p.ace?1.12:1.46);
 if(d>=fanRange){
  // Each pair takes its origin from the current pose at its birth tick.
  // Store only the lock and the cadence when the burst is requested.
  const targets=wingSpread(p,id,3);
  for(let lane=0;lane<3;lane++)for(const dir of [-1,1]){
   f.wings.push({id:++f.auxShots,serial,target:targets[lane],fan:true,lane,dir,
    birth:p.time+lane*11*rangeStep,wait:0,flight:.648+.035*lane,
    trail:[],hit:false});
  }
  return;
 }
 // A second group belongs to the first lock, but starts from the suit's
 // later pose. An edge on the attack button cannot cancel the queued group.
 if(!near){
  f.wingFollow={id,serial,high,time:p.time+52*rangeStep};
  // One articulated four-beat waist burst between the two dorsal releases.
  // Reserve the lock here. No further range decision on the follow-ups.
  f.hipFollow={id,serial,time:p.time+26*rangeStep};
 }
 emitWings(p,id,serial,near,high,false);
}
function emitWings(p,id,serial,near,high,follow,between=false){
 const f=p.combat,yaw=bodyYaw(p),side=Math.sin(yaw),front=Math.cos(yaw);
 const targets=near?[id,id]:wingSpread(p,id,2,follow?f.wingFollow?.targets:[]);
 if(!near&&!follow&&f.wingFollow)f.wingFollow.targets=targets;
 const x=p.x,z=p.z,top=p.y+(follow?8.9:10.4)*p.scale/5.624;
 for(let n=0;n<4;n++){
  const dir=(n%2?1:-1)*(serial%2?1:-1)*(follow?-1:1),outside=n<2;
  const at=(width,height,depth)=>({x:x+dir*width*front+depth*side,y:top+height,z:z-dir*width*side+depth*front});
  const start=follow?at(3.18,.12,-.42):at(2.25,0,-.24);
  const anchor=near?start:follow?at(outside?8.3:6.15,outside?-2.72:-.87,outside?.35:1.85):
   at(outside?6.7:3.68,outside?2.05:3.96,outside?.48:1.56);
  const spread=near?0:dir*(follow?(outside?7.8:5.4):(outside?5.1:2.15));
  const wait=near?0:follow?.248+n*.048:.32+n*.061;
  f.wings.push({id:++f.auxShots,serial,target:targets[n>>1],near,high,follow,between,dir,start,anchor,cell:n>>1,
   birth:p.time+n*(between?7*rangeStep:near?.066:follow?.018:.014),wait,trail:[],at:start,hit:false,
   flight:between?.197:near?.155:follow?(high?.456:.38):high?.485:.341,
   arc:near?.48:follow?(outside?-2.7:2.1):high?(outside?9.5:13.5):outside?1.45:4.75,
   sx:spread*front,sz:-spread*side});
 }
}
// Open away from the spine, bend forward, then meet the moving contact.
// Controls are frozen in world space. The target affects only the last
// control and endpoint, so switching locks never sweeps a trail sideways.
function fanPoint(p,b,v){
 const q=b.lost||dronePoint(p,b.target);
 if(!b.lit){
  const a=bodyYaw(p),c=Math.cos(a),s=Math.sin(a);
  const h=b.start=p.backSocket?p.backSocket(p,b.dir,b.lane):{
   x:p.x+2.17*b.dir*c-1.03*s,y:p.y+10.82+p.scale-5.624,z:p.z-1.03*c-2.17*b.dir*s};
  const dx=q.x-h.x,dz=q.z-h.z,d=Math.hypot(dx,dz)||1;
  const span=Math.min(1.32,d/72),l=b.lane;
  const side=b.dir*(1.02+.055*b.dir*(b.serial%2?1:-1))*span;
  const wide=[23,17,9][l]*side,high=[3.1,8.3,11.7][l]*span;
  b.bow={x:h.x+dz/d*wide+dx*.046,y:h.y+high,z:h.z-dx/d*wide+dz*.046};
  const bend=[10,23,6][l]*side;
  b.curl={x:-dx*.31+dz/d*bend,y:[.8,3.5,11][l]*span,z:-dz*.31-dx/d*bend};
  b.lit=true;p.combat.auxBeat=p.time;p.combat.auxTone=9+l;
 }
 const u=1-v,A=u*u*u,B=3*u*u*v,C=3*u*v*v,D=v*v*v;
 const coord=k=>A*b.start[k]+B*b.bow[k]+C*(q[k]+b.curl[k])+D*q[k];
 return {x:coord('x'),y:coord('y'),z:coord('z')};
}
function stageEcho(p,id){
 const f=p.combat,a=bodyYaw(p),c=Math.cos(a),s=Math.sin(a);
 for(let i=0;i<4;i++){
  const dir=i%2?1:-1,upper=i<2;
  const start=p.backSocket?p.backSocket(p,dir,upper?1:0,upper?0:1):{
   x:p.x+2.17*dir*c,y:p.y+10.82+p.scale-5.624,z:p.z-2.17*dir*s};
  const w=dir*(upper?3.1:5.35),fan=dir*(upper?4.7:7.6);
  // Inherit part of the velocity just once. Ease into a world-space
  // hover so a sideways dive does not leave the formation off camera.
  const drift=.149;
  const anchor={x:start.x+w*c+2.4*s+p.vx*drift,
   y:Math.max(p.y+6,start.y+(upper?2.8:-.65)+p.vy*drift),
   z:start.z-w*s+2.4*c+p.vz*drift};
  f.wings.push({id:++f.auxShots,echo:true,bank:upper?0:1,cell:upper?1:0,target:id,dir,start,anchor,at:start,trail:[],hit:false,
   birth:p.time,wait:(echoLaunch-echoStage)*rangeStep,flight:upper?.325:.375,
   sx:fan*c,sz:-fan*s,arc:upper?6.8:1.7});
 }
}
function wingPower(p,b){
 if(b.near)return 1;
 if(b.fan||p.mission?.rush&&!p.ace&&!b.echo)return 3;
 return 2;
}
function wingContact(p,b,q){
 const f=p.combat;
 b.hit=true;
 if(b.retired)return;
 if(b.lost){
  const a=dronePoint(p,b.target);
  if(Math.hypot(a.x-q.x,(a.y-q.y)*.57,a.z-q.z)>2.82)return;
 }
 if(!kiteLive(p,b.target))return;
 const power=wingPower(p,b);
 if(p.arena)strikeKite(p,b.target,'link',power,b.dir);
 f.auxHits++;f.power[b.target]+=power;
 if(b.fan)f.fanHits++;
 if(b.echo)f.echoHits++;
 f.flash[b.target]=p.time;
 f.bursts.push({...q,birth:p.time,id:500+b.id,target:b.target,hard:false,aux:true,fan:b.fan,
  dx:0,dy:b.high&&!b.follow?-1:0,dz:0});
}
function activeWing(f){
 const b=f?.wings[f.wings.length-1];
 return !b?'':b.fan?'fan':b.echo?'echo':b.near?'close':b.follow?'second':'first';
}
function advanceWings(p,first=0){
 const f=p.combat,next=f.wingFollow,waist=f.hipFollow;
 if(waist&&(!f.support||p.time+1e-9>=waist.time)){
  if(f.support)emitWings(p,waist.id,waist.serial,true,false,false,true);
  f.hipFollow=null;
 }
 if(next&&(!f.support||p.time+1e-9>=next.time)){
  const id=kiteLive(p,next.id)?next.id:p.focus>=0?p.focus:nearestKite(p);
  if(f.support&&id>=0)emitWings(p,id,next.serial,false,next.high,true);
  f.wingFollow=null;
 }
 for(let j=f.wings.length-1;j>=first;j--){
  const b=f.wings[j],age=p.time-b.birth;
  if(age< -1e-9)continue;
  if(p.kit&&!b.near&&!b.echo&&!b.fan&&!b.detached){
   b.start=p.backSocket(p,b.dir,b.cell,+b.follow);b.detached=true;
  }
  if(b.near&&!b.lit){
   // Only the flash remains on the mount after this tick.
   if(p.kit){
    p.kit.waistLock=b.target;
    p.kit.near=p.kit.lit[b.dir>0?1:0]=p.time;
   }
   const a=bodyYaw(p),c=Math.cos(a),s=Math.sin(a);
   b.start=b.anchor=p.auxSocket?p.auxSocket(p,b.dir):{
    x:p.x+3.63*b.dir*c+.24*s,y:p.y+11.55+p.scale-5.624,z:p.z+.24*c-3.63*b.dir*s};
  }
  const tail=b.fan?fanLife:b.near?.095:b.follow?.174:.205;
  while(b.trail.length&&p.time-b.trail[0].t>tail)b.trail.shift();
  if(b.hit){if(!b.trail.length)f.wings.splice(j,1);continue}
  let at=b.anchor;
  const expand=b.echo?.185:.125;
  if(b.fan){
   const v=gaitSat(age/b.flight);
   at=fanPoint(p,b,v);
   if(v>=1)b.arrive=true;
  }else if(!b.near&&age<expand){
   const u=1-(1-age/expand)**3;
   at={x:b.start.x+u*(at.x-b.start.x),y:b.start.y+u*(at.y-b.start.y),z:b.start.z+u*(at.z-b.start.z)};
  }else if(age+1e-9>=b.wait){
   if(!b.lit){
    b.lit=true;f.auxBeat=p.time;f.auxSide=b.dir;f.auxTone=b.echo?12:b.near?0:(b.follow?5:1)+b.id%4;
   }
   const q=b.lost||dronePoint(p,b.target),v=gaitSat((age-b.wait)/b.flight);
   // The low group opens sideways, then curls in below the high fan.
   const u=b.near?v:b.follow?v*(.45+.55*v):v*(.25+.75*v);
   const arc=Math.sin(v*Math.PI),fan=b.follow?arc*(1.35-.70*v):arc;
   at={x:at.x+(q.x-at.x)*u+b.sx*fan,y:at.y+(q.y-at.y)*u+b.arc*arc,z:at.z+(q.z-at.z)*u+b.sz*fan};
   if(v>=1)b.arrive=true;
  }
  if((p.site||p.front)&&!b.retired){
   const o=b.at||b.start;
   if(o){
    const h=p.front?frontRound(p,o,at,'link'):siteRound(p,o,at,b.near?1:3,'link');
    if(h){b.hit=true;at={x:h.x,y:h.y,z:h.z}}
   }
  }
  if(b.arrive&&!b.hit)wingContact(p,b,at);
  if(at!==b.at||!b.trail.length)b.trail.push({...at,t:p.time});
  b.at=at;
 }
}
function resolvePulses(p,i,dt){
 const f=p.combat;
 // Test the travelled segment in world space. A target switch does not steer
 // an already emitted pulse, and the moving camera cannot drag a hit with it.
 if(f.wings.length||f.wingFollow||f.hipFollow)advanceWings(p);
 if(f.bursts.length)f.bursts=f.bursts.filter(h=>p.time-h.birth<.46);
 for(let n=f.rounds.length-1;n>=0;n--){
  const b=f.rounds[n],next=pulseAt({},b,p.time-b.birth);
  const dx=next.x-b.x,dy=next.y-b.y,dz=next.z-b.z;
  let at=2,contact=-1;
  for(let id=0;id<contactCount(p);id++){
   if(!kiteLive(p,id))continue;
   const q=dronePoint(p,id);
   const x=b.x-q.x,y=(b.y-q.y)*1.32,z=b.z-q.z;
   const A=dx*dx+dy*dy*1.32*1.32+dz*dz,B=x*dx+y*dy*1.32+z*dz,C=x*x+y*y+z*z-(p.titan?5.6:p.arena?.units[id]?.role===3?6.35:3.18)**2;
   const disc=B*B-A*C;
   if(disc<0)continue;
   const t=C<=0?0:(-B-Math.sqrt(disc))/A;
   if(t>=0&&t<=1&&t<at){at=t;contact=id}
  }
  if(b.y+dy<=0&&dy<0&&-b.y/dy<at){at=-b.y/dy;contact=-1}
  if(p.site||p.front){
   // Start at the chassis on the first tick. A long barrel can cross the wall.
   const center={x:p.x,y:p.y+7.5,z:p.z};
   const guard=b.checked?null:p.front?frontRound(p,center,b,'pulse'):siteRound(p,center,b,1,'pulse');
   b.checked=true;
   const h=guard||(p.front?frontRound(p,b,next,'pulse',at):siteRound(p,b,next,1,'pulse',at));
   if(h){
    if(guard){b.x=h.x;b.y=h.y;b.z=h.z}
    at=guard?0:h.t;contact=-1;
   }
  }
  b.x+=dx*Math.min(at,1);b.y+=dy*Math.min(at,1);b.z+=dz*Math.min(at,1);
  if(at<=1){
   const hard=contact>=0&&markContact(p,contact,b);
   const inv=1/Math.hypot(b.vx,b.vy,b.vz);
   f.bursts.push({x:b.x,y:b.y,z:b.z,id:b.id,birth:p.time,target:contact,hard,
    dx:b.vx*inv,dy:b.vy*inv,dz:b.vz*inv});
  }
  if(at<=1||p.time-b.birth>b.life)f.rounds.splice(n,1);
 }
 if(isBraced(f)){f.queue=Math.max(0,f.queue-dt);return}
 if(f.blade)return;
 const action=mainPulse;
 if((f.queue>0||i.attackHeld&&f.kind==='pulse')&&f.reload<=0&&f.raise>=action.windup*11){
  // Let the rig clear the hull when the player reverses during a lock.
  if(p.focus<0||Math.cos(p.faceOffset)>.34)launchPulse(p,action);
 }
 f.queue=Math.max(0,f.queue-dt);
}
function firingPose(p,cmd){
 const f=p.combat,w=gaitEase(f.raise);
 if(!w)return;
 const age=p.time-f.report;
 const beam=isBraced(f)?f.beam.tick:-1,after=Math.max(0,beam-beamDelay)*rangeStep;
 const shove=(1-Math.exp(-after*128))*Math.exp(-after*13);
 const recoil=3.1*shove+(1-Math.exp(-age*195))*Math.exp(-age*34)*(f.run>1?.72:1.24);
 const angle=p.focus>=0?-arcDelta(p.faceOffset):0;
 const twist=Math.max(-23,Math.min(23,angle*46));
 const elevation=p.focus<0?0:Math.max(-30,Math.min(28,-p.aimPitch*57));
 const set=(key,a)=>{cmd[key]+=(a-cmd[key])*w};
 set('waist',twist+3.5*recoil);set('neck',angle*10);
 set('nod',-elevation*.6-4);set('pitch',6+3*p.surge-4*recoil);
 set('shoulder-1',46+elevation*.72+7*recoil);
 set('spread-1',4);set('elbow-1',34+elevation*.28+9*recoil);
 set('twist-1',-6);set('wrist-1',-2);set('grip-1',84);
 set('shoulder1',cmd.shoulder1-6);set('elbow1',cmd.elbow1+10);
 if(beam>=0){
  const brace=Math.sin(beam/beamBrace*Math.PI)**.6;
  cmd['shoulder1']+=36*brace;cmd['elbow1']+=26*brace;
  cmd['spread1']+=14*brace;cmd['twist1']-=16*brace;
  cmd.pitch+=5*brace-5*shove;cmd.lean-=5*brace;cmd['shoulder-1']-=4*brace;
 }
}
function rangeState(scale=5.624,focus=-1,slim=false){
 const p=pilotState(scale);
 Object.assign(p,{slim,bound:fieldLimit,field:true,fastAir:true,dynamicPose:true,actionPose:true,fullMotion:true,verticalPose:true,dynamics:{alt:0,id:-1,framing:0},form:{},lagSide:0,lagThrust:0,kneeLead:0,legLift:0,legDrop:0,legJet:0,flex:1,legSweep:0,poseMix:1,combat:combatState(),autoFocus:false,farPick:false,searchTime:0,contact:-1,lostTime:0,focus:-1,lastFocus:0,lockMix:0,nearFocus:0,panBias:0,aimPitch:0,x:0,z:43,y:0,vx:0,vz:0,vy:0,yaw:Math.PI,turn:0,steer:0,
  quickAge:1,quickCount:0,quickDir:[0,-1],quickRequest:null,
  fuel:1,refill:0,boost:0,linked:false,sustain:false,needsRelease:false,boostDir:[0,-1],boostAge:5,jumpAge:4,
  pending:-1,air:false,lift:false,
  facing:'auto',faceOffset:0,faceRate:0,faceHold:0,faceTail:0,faceSense:-1,
  hullBank:0,hullDrive:0,tuck:0,bank:0,surge:0,camYaw:Math.PI,arc:'',carryJump:false,
  carryMask:0,autoJet:false,hotBrake:false,stepAge:4,stepOpen:false,stepBuffer:0,stepDir:[0,0],nextStep:[0,0],nextBoost:[0,0],
  impulseAge:4,kickX:0,kickZ:0,impulse:0,stopAge:4,stopPower:0,brace:0,
  followX:0,followZ:0,stepLean:0,floatPose:0,coastPose:0,
  tiltCam:0,frontSpeed:0,rightSpeed:0,vent:0,glide:0,angular:0,braking:0,streak:0});
 if(focus>=0)selectKite(p,focus,true);
 p.pose=rangePose(p,0,0);return p;
}
// Particles never inherit a pose after emission. Radius, motion and alpha
// are functions of age and the original impulse, including after a cancel.
function vaporEvent(p,type,x,z,h,dx,dz,power){
 p.history.push({id:++p.sequence,type,x,z,h,dx,dz,power,birth:p.time,grounded:!!p.front&&!p.air,
   life:type===2?2.05:type===1?1.58:1.19});
}
function rangeEmit(p,type,force){
 const dx=type===2?0:p.vx/(Math.abs(p.v)||1),dz=type===2?0:p.vz/(Math.abs(p.v)||1);
 vaporEvent(p,type,p.x,p.z,type===2&&!p.front?0:p.y,-dx,-dz,force);
}
// Step impulse and jump-cancel use separate windows. Direction belongs to
// the button edge, even if the stick has already returned to neutral.
const stepCost=.118,hopCost=.048,stepWindow=.296,stepThrust=.248;
const stepSpeed=58.4,stepAccel=896,airStepDrag=13;
const stepPace=age=>stepSpeed-10.4*gaitEase((age-.165)/.09);
function kick(p,side,fw){
 const sn=Math.sin(p.yaw),cs=Math.cos(p.yaw);
 const length=Math.hypot(side,fw);
 return length>.08?[(sn*fw-cs*side)/length,(cs*fw+sn*side)/length]:[sn,cs];
}
function kickFeedback(p,dir,intensity){
 p.impulseAge=0;p.impulse=intensity;
 p.kickX=dir[0];p.kickZ=dir[1];
 vaporEvent(p,1,p.x,p.z,p.y,-dir[0],-dir[1],intensity);
 p.smokeClock=.051;
}
// These bits record which continuous inputs actually started the step.
// Returning to neutral disarms the link, even if the same key is tapped later.
function canStartStep(p,age,buffer){
 return buffer>0&&age>=.245&&p.jetCool<.16&&p.fuel>=stepCost;
}
function startStep(p,i,dx,dz){
 p.stepCount++;
 if(p.duel)severGuidance(p);
 cancelCut(p);
 p.autoJet=false;p.hotBrake=true;
 const dot=p.nextStep[0]*dx+p.nextStep[1]*dz;
 p.carryMask=(dot>.28?1:0)|(i.evadeHeld?2:0);
 p.stepBuffer=p.jetBuffer=p.boost=0;p.stepAge=0;p.stepOpen=true;
 p.jetCool=.12;p.fuel-=stepCost;p.refill=.27;p.arc='';
 p.stepDir=p.nextStep;p.pending=-1;p.quickAge=1;
 if(p.air)p.vy=Math.max(-5.4,p.vy*.38);
 kickFeedback(p,p.stepDir,.78);
}
function floatStep(p){

 const [ux,uz]=p.stepDir,ground=!p.air;
 p.carryMask=0;
 const speed=Math.max(31,Math.min(airTune(p).carryCap,p.vx*ux+p.vz*uz));
 p.vx=ux*speed;p.vz=uz*speed;
 p.stepOpen=false;p.jumpBuffer=0;p.air=true;p.jumpAge=0;
 p.arc='float';p.vy=16.3+Math.max(0,p.vy)*.34;p.airUsed=false;
 p.fuel-=hopCost;p.refill=.23;
 if(ground)rangeEmit(p,2,.44);
 else vaporEvent(p,0,p.x,p.z,p.y,-ux,-uz,.55);
}
// Drag removes energy without snapping to ground speed. Steering
// rotates the horizontal momentum. Counter-input is an active air brake.
function carryArc(p,dx,dz,m,dt){
 const v=Math.hypot(p.vx,p.vz);
 const soft=p.arc==='float';
 if(v<.1)return [dx*8.15,dz*8.15,21];
 const nx=p.vx/v,nz=p.vz/v;
 const steer=gaitEase((p.jumpAge-.045)/.158);
 const dot=nx*dx+nz*dz,cross=nx*dz-nz*dx;
 const a=steer*cross*dt*(soft?2.85:2.06),ca=Math.cos(a),sa=Math.sin(a);
 // Only the rising half carries extra speed. Descent keeps the old drag.
 const tune=p.vy>0?airTune(p):airBase;
 let next=v*Math.exp(-dt*(soft?tune.floatDrag:tune.coastDrag));
 if(dot<0)next=Math.max(0,next+dot*steer*dt*(p.hotBrake?64:32));
 if(next<7.9&&m>.05)return [dx*8.15,dz*8.15,24];
 return [(nx*ca-nz*sa)*next,(nz*ca+nx*sa)*next,55];
}
// Resolve the hull from actual travel, never from the raw stick. Project the
// result back into hull space for the pose and nozzles, not for the controls.
function bodyYaw(p){return p.yaw+p.faceOffset}
function faceTravel(p,quick,dt){
 const allowed=p.facing!=='fixed'&&(p.focus<0||p.facing==='auto')&&p.faceHold<=0;
 p.faceHold=Math.max(0,p.faceHold-dt);
 if(!allowed||p.stepOpen||(p.arc==='float'&&!quick))p.faceTail=0;
 else if(quick)p.faceTail=.12;
 else if(!(p.air&&p.arc==='coast'&&p.v>18))p.faceTail=Math.max(0,p.faceTail-dt);
 const travel=p.faceTail>0&&(quick||p.v>14);
 let angle=0;
 if(travel){
  angle=p.v>4?Math.atan2(-p.rightSpeed,p.frontSpeed):p.faceOffset;
  // Exactly aft has two equivalent solutions. Carry the last turn side
  // through the seam so stick noise cannot reverse the initial pivot.
  if(Math.abs(angle)<2.95&&Math.abs(angle)>.16)p.faceSense=Math.sign(angle);
  if(Math.abs(angle)>Math.PI-.035)angle=p.faceSense*Math.PI;
 }
 if(p.focus>=0&&p.combat.raise>0){
  const limit=.37;
  angle=arcDelta(angle)*(1-gaitEase(p.combat.raise))+Math.max(-limit,Math.min(limit,arcDelta(angle)))*gaitEase(p.combat.raise);
 }
 let delta=arcDelta(angle-p.faceOffset);
 if(Math.abs(delta)>Math.PI-.09){
  const side=travel?(Math.abs(p.faceRate)>1?Math.sign(p.faceRate):p.faceSense):-Math.sign(p.faceOffset);
  delta=Math.abs(delta)*side;
 }
 // Ease into and out of a finite turn even for a 180-degree direction flip.
 const limit=travel?16:12;
 const desired=Math.max(-limit,Math.min(limit,delta*(travel?23:18)));
 p.faceRate+=(desired-p.faceRate)*(1-Math.exp(-dt*64));
 p.faceOffset+=p.faceRate*dt;
 if(Math.abs(delta)<.0002&&Math.abs(p.faceRate)<.01){p.faceOffset=angle;p.faceRate=0}
 const c=Math.cos(p.faceOffset),s=Math.sin(p.faceOffset);
 const across=p.rightSpeed*c+p.frontSpeed*s,ahead=p.frontSpeed*c-p.rightSpeed*s;
 const gain=gaitEase((1-c)*4);
 const lateral=across/Math.max(13,p.v),forward=ahead/Math.max(14,p.v);
 p.hullBank=slew(p.hullBank,p.bank+(lateral-p.bank)*gain,dt*9.5);
 p.hullDrive=slew(p.hullDrive,p.surge+(forward-p.surge)*gain,dt*9.5);
}
function rangeTick(p,i){
 const dt=rangeStep,priorCenter=p.duel?cockpitCenter(p):null;
 if(p.mission?.report)return;
 if(p.ace?.result&&p.time-p.ace.finish>(fullBurst(p)?2.86:1.85))return;
 if(p.duel?.down>=0||p.ace?.result||p.titan&&p.mission.result)i={};
 p.time+=dt;p.footAge+=dt;p.land+=dt;p.jetCool-=dt;p.jumpBuffer-=dt;p.jetBuffer-=dt;
 p.quickAge+=dt;p.refill-=dt;p.airJet+=dt;p.boostAge+=dt;p.jumpAge+=dt;p.smokeClock-=dt;
 p.history=p.history.filter(e=>p.time-e.birth<e.life);
 while(p.combat.ribbon.length&&p.time-p.combat.ribbon[0].t>.235)p.combat.ribbon.shift();
 if(p.front)advanceDistrict(p);
 if(p.arena&&!p.ace&&!p.titan)tickDrill(p,dt);
 if(p.duel)moveRivals(p,dt);
 if(p.autoFocus&&i.assist!==false)assistKite(p,dt);
 const yaw0=p.yaw;
 // Stay over the same shoulder during a wave break, without a live target.
 const transit=p.mission?.phase==='transit';
 const framing=p.focus>=0||p.arena?.transfer>=0||(p.autoFocus&&p.mission?.deadline);
 p.lockMix=slew(p.lockMix,framing?1:0,dt*2.9);
 const target=p.focus>=0?trackKite(p,i,dt):null;
 if(!target){
  let turn=(i.turn||0)*2.38;
  if(transit){
   // The corridor suggests a bearing. Stick / pointer look takes priority.
   const m=p.mission;
   if(Math.abs(p.steer)>.003||Math.abs(turn)>.02)m.lookUntil=p.time+1.4;
   if(p.time>=m.lookUntil&&p.autoFocus){
    const e=arcDelta(Math.atan2(m.nav.x-p.x,m.nav.z-p.z)-p.yaw);
    turn=-Math.max(-2.33,Math.min(2.33,e*4.4));
   }
  }
  p.turn=slew(p.turn,turn,dt*19);
  p.yaw-=dt*p.turn;
  // Consume pointer rotation over fixed ticks. Keep some angular lag on the chase mount.
  const delta=Math.max(-.036,Math.min(.036,p.steer*(1-Math.exp(-dt*31))));
  p.yaw-=delta;p.steer-=delta;
  p.camYaw+=(p.yaw-p.camYaw)*(1-Math.exp(-dt*12));
 }
 const si=Math.sin(p.yaw),co=Math.cos(p.yaw);
 const [side,fw]=radialClamp(i.side||0,i.forward||0);
 const dx=si*fw-co*side,dz=co*fw+si*side,m=Math.hypot(dx,dz);
 advanceCut(p);
 chargeTick(p,i);
 if(!i.evadeHeld)p.carryMask&=~2;
 if(m<.18||(!p.autoJet&&p.stepOpen&&dx*p.stepDir[0]+dz*p.stepDir[1]<.1))p.carryMask&=~1;
 if(!i.boostHeld)p.linked=false;
 // Transfer thrust before processing a same-tick release of the step input.
 if(p.autoJet&&i.boostHeld&&p.jetBuffer>0){
  p.linked=true;p.autoJet=false;p.carryMask=0;p.jetBuffer=0;
 }
 if(!p.carryMask)p.autoJet=false;
 if(p.refill<=0&&!p.lift&&!p.linked&&!p.carryMask)p.fuel=Math.min(1,p.fuel+dt*(p.air?airRecharge:groundRecharge));
 p.stepAge+=dt;p.stepBuffer-=dt;p.impulseAge+=dt;p.stopAge+=dt;
 // Let a buffered jump or a second step win through the last cancel tick.
 if(p.stepOpen&&p.stepAge>stepWindow){
  p.stepOpen=false;
  if(p.carryMask&&!p.linked&&p.fuel>0&&p.jumpBuffer<=0){
   p.autoJet=true;p.boostDir=p.stepDir.slice();p.arc='';
  }else p.carryMask=0;
 }
 if(canStartStep(p,p.stepAge,p.stepBuffer)){
  startStep(p,i,dx,dz);
 }else if(p.jetBuffer>0&&p.jetCool<=0&&p.fuel>=boostCost){
  cancelCut(p);p.jetBuffer=0;p.jetCool=.256;p.boost=.315;p.boostAge=0;p.fuel-=boostCost;p.refill=.32;
  p.linked=!!i.boostHeld;p.autoJet=false;p.carryMask=0;p.hotBrake=true;
  p.boostDir=p.nextBoost;p.arc='';p.stepOpen=false;p.stepBuffer=0;
  if(p.air){p.vy=Math.max(-4,p.vy*.66);p.airJet=0}
  kickFeedback(p,p.boostDir,1);
 }
 // A separate burst overlays cruise. Releasing its button never ends cruise.
 if(p.quickRequest&&p.quickAge>=quickCooldown&&p.fuel>=quickCost&&p.stepAge>rangeStep){
  cancelCut(p);p.quickDir=p.quickRequest;
  p.quickAge=0;p.quickCount++;p.fuel-=quickCost;p.refill=.275;p.hotBrake=true;
  p.stepOpen=false;if(!p.autoJet)p.carryMask=0;
  p.boostDir=p.quickDir.slice();p.arc='';
  kickFeedback(p,p.quickDir,1.18);
 }
 p.quickRequest=null;
 // One ignition. A held button feeds the same jets without replaying
 // the launch, recoil, smoke burst or jump impulse. A step takes priority.
 if(p.fuel<=0){p.linked=p.autoJet=false;p.carryMask=0}
 p.sustain=(p.linked||p.autoJet)&&p.boost<=0&&!p.stepOpen&&!(p.arc==='float'&&p.jumpAge<.235);
 if(p.sustain){
  p.fuel=Math.max(0,p.fuel-cruiseDrain*dt);
  p.refill=.16;
 }
 if(p.jumpBuffer>0&&p.stepOpen&&p.fuel>=hopCost){
  // Even a same-frame step + jump gets a few ticks of lateral push.
  if(p.stepAge>=.058)floatStep(p);
 }else if(p.jumpBuffer>0&&!p.air&&p.pending<0&&p.land>.105){
  p.carryJump=p.quickAge<quickWindow||p.boost>0||p.sustain||p.v>=10.4;
  p.pending=p.carryJump?.052:.102;p.jumpBuffer=0;
 }
 if(p.pending>=0){
  p.pending-=dt;
  if(p.pending<=0){
   p.pending=-1;p.air=true;p.jumpAge=0;p.vy=launchSpeed;p.airUsed=false;
   p.arc=p.carryJump?'coast':'';
   rangeEmit(p,2,.72);
  }
 }
 const burst=p.quickAge<quickWindow,quick=burst||p.boost>0||p.sustain,step=p.stepOpen&&p.stepAge<stepThrust;
 const speed=i.run?fastHover:hoverSpeed;
 let goalX=dx*speed,goalZ=dz*speed;
 let acceleration=quick?486:p.air?(m>.05?29:11):m>.05?59:44;
 // Preserve a neutral glide. Deliberate reversal still gets full braking.
 if(!quick){
  if(p.hotBrake)acceleration*=2;
  if(m<.05)acceleration=p.air?(p.hotBrake?airStepDrag:7):(p.hotBrake?64:27);
  else if(!p.air&&p.hotBrake&&p.v>speed&&p.vx*dx+p.vz*dz>.78*p.v*m)acceleration=78;
  if(p.v>cruiseSpeed&&p.quickAge<.36)acceleration=Math.max(210,acceleration);
 }
 if(burst){
  goalX=p.quickDir[0]*quickSpeed;goalZ=p.quickDir[1]*quickSpeed;
  acceleration=1440;
 }else if(step){
  // Coast out of an established ground step instead of applying its hard
  // final brake to the discharge. Air steps retain their original fall.
  // Scale the acceleration as well as the target to keep the same onset.
  const gain=p.air?airTune(p).stepGain:1;
  const pace=isBraced(p.combat)&&!p.air&&p.stepAge>=.165?
   Math.max(stepPace(p.stepAge),p.v*Math.exp(-.65*dt)):stepPace(p.stepAge);
  goalX=p.stepDir[0]*pace*gain;goalZ=p.stepDir[1]*pace*gain;
  acceleration=stepAccel*gain;
 }else if(p.sustain){
  // Retain the last strafe angle at neutral. Turn with the pilot and
  // slew world velocity so a direction change has a finite braking arc.
  if(m>.08)p.boostDir=[dx/m,dz/m];
  else{
   const a=p.yaw-yaw0,c=Math.cos(a),s=Math.sin(a),[x,z]=p.boostDir;
   p.boostDir=[x*c+z*s,z*c-x*s];
  }
  goalX=p.boostDir[0]*cruiseSpeed;goalZ=p.boostDir[1]*cruiseSpeed;
  acceleration=224;
 }else if(quick){
  const [bx,bz]=p.boostDir;
  const bend=.33*gaitEase(p.boostAge/.31);
  goalX=bx*(58-14*bend)+dx*32*bend;goalZ=bz*(58-14*bend)+dz*32*bend;
 }else if(p.air&&p.arc){
  [goalX,goalZ,acceleration]=carryArc(p,dx,dz,m,dt);
 }else if(p.pending>0&&p.carryJump){
  goalX=p.vx;goalZ=p.vz;
 }else if(p.stepOpen&&!p.air){
  acceleration=130;
 }
 if(transit){
  // Forward pressure on the transfer lane spins up the boost. No new
  // binding, fuel cost or steering override. Braking is also continuous.
  const m=p.mission;
  m.press=fw>.54&&!step&&!quick?m.press+dt:0;
  const lane=gaitEase((m.press-.18)/.44)*gaitEase((m.distance-66)/54);
  if(lane>.001){
   const gain=lane*77;
   goalX=dx*(hoverSpeed+gain);goalZ=dz*(hoverSpeed+gain);acceleration=238;
  }else if(!step&&!quick&&p.v>26)acceleration=Math.max(acceleration,156);
  m.cruise=lane;
 }
 const firing=isBraced(p.combat);
 if(firing&&!quick&&!step&&!p.arc&&p.pending<0&&p.v>.05){
  const glide=beamGlide(p,dx,dz,m,dt,speed);
  if(glide)[goalX,goalZ,acceleration]=glide;
 }
 const cut=p.combat.blade;
 // Both comparison modes get the same headroom. Allow time for the
 // camera to settle before the rising hand reaches its highest point.
 const highCut=cut&&(cut.stage===2||cut.stage===3&&cut.tick<cut.hit-7);
 p.dynamics.framing=slew(p.dynamics.framing,highCut?1:0,dt*(highCut?4.5:3.8));
 if(cut)[goalX,goalZ,acceleration]=cutDrive(p,cut);
 const [ax,az]=radialClamp(goalX-p.vx,goalZ-p.vz,acceleration*dt);
 const v0=p.v,oldX=p.vx,oldZ=p.vz;
 p.vx+=ax;p.vz+=az;
 moveInField(p,cut?(kiteLive(p,cut.target)?kiteGuide(p,cut.target):null):target,dt);
 if(!step&&!quick&&!p.air&&p.v<=speed*m+.001)p.hotBrake=false;
 p.rightSpeed=-co*p.vx+si*p.vz;p.frontSpeed=si*p.vx+co*p.vz;
 p.lift=!!(p.air&&i.jumpHeld&&p.jumpAge>(p.arc==='float'?.235:.155)&&p.fuel>.003);
 if(p.impact){
  const x=p.x,z=p.z;
  advanceImpact(p,i,dt);
  if(p.site&&(p.x!==x||p.z!==z))siteMove(p,x,z);
  if(p.front&&(p.x!==x||p.z!==z))frontMove(p,x,z);
 }
 if(p.air&&cut){
  p.lift=false;
  const q=dronePoint(p,cut.target);
  p.vy=slew(p.vy,Math.max(-23,Math.min(14,(q.y-p.y-7.6)*6)),140*dt);
  const level=p.front?streetLevel(p):null;
  p.y=Math.min(level?level.ceiling:flightCeiling,Math.max(.01,level?level.floor:p.site?siteFloor(p):0,p.y+p.vy*dt));
 }else if(p.air)advanceFlight(p,dt,quick);
 // Keep the HUD continuous at the fixed tick where the paid burst ends.
 if(p.fuel<=0){p.linked=p.autoJet=p.sustain=false;p.carryMask=0}
 if(p.boost>0&&p.boost<=dt&&p.linked)p.sustain=true;
 p.boost=Math.max(0,p.boost-dt);
 p.needsRelease=!!i.boostHeld&&!p.linked&&!p.boost&&p.jetBuffer<=0;
 p.run=slew(p.run,gaitSat((p.v-hoverSpeed)/(fastHover-hoverSpeed)),dt*6);
 p.bank=slew(p.bank,Math.max(-1,Math.min(1,p.rightSpeed/13)),dt*6.7);
 p.surge=slew(p.surge,Math.max(-1,Math.min(1,p.frontSpeed/14)),dt*6.7);
 driveAction(p,i,dt);
 const link=p.combat;
 const wide=link.wings.some(b=>b.fan&&!b.hit)||
  (link.support&&link.wasHeld&&p.focus>=0&&kiteRange(p)>=fanRange);
 link.fanView=slew(link.fanView,wide?1:0,dt*(wide?2.8:1.65));
 faceTravel(p,quick,dt);
 const stopping=!cut&&!firing&&!quick&&!step&&!p.air&&v0-p.v>.18;
 p.braking=slew(p.braking,stopping?1:0,dt*10);
 if(stopping&&v0>10&&p.stopAge>.44){
  p.stopAge=0;p.stopPower=gaitSat(v0/23);
  vaporEvent(p,1,p.x,p.z,p.front?p.y:0,-oldX/v0,-oldZ/v0,.65*p.stopPower);
 }
 trackImpulse(p,oldX,oldZ,ax,az);
 const damp=1-Math.exp(-dt*8);
 p.followX+=(p.vx-p.followX)*damp;p.followZ+=(p.vz-p.followZ)*damp;
 p.brace=p.stopPower*Math.sin(Math.PI*gaitSat(p.stopAge/.405))**2;
 p.stepLean=slew(p.stepLean,step?1:0,dt*10);
 p.floatPose=slew(p.floatPose,p.arc==='float'?1:0,dt*7);
 p.coastPose=slew(p.coastPose,p.arc==='coast'?1:0,dt*6);
 // Every ground translation is carried on the jets. While standing
 // still the pads settle together. No alternating foot contacts or taps.
 const moving=p.v>.001||Math.abs(p.yaw-yaw0)>1e-6||Math.abs(arcDelta(p.faceOffset))>.065||Math.abs(p.faceRate)>3;
 const thrust=moving?.245+.14*gaitSat(p.v/hoverSpeed)+.115*p.run:0;
 p.vent=slew(p.vent,step?.95:quick?1:transit&&p.mission.cruise>.05?.95:p.lift?.88:p.air?.13+.63*(1-gaitEase(p.jumpAge/.23)):thrust,dt*(quick||step?16:3.35));
 p.streak=slew(p.streak,quick||step?1:transit?p.mission.cruise:0,dt*6);
 p.glide=slew(p.glide,quick||step||moving?1:0,dt*(moving?6.1:4.9));
 if(p.smokeClock<=0&&(quick||step||p.vent>.32||p.lift)){
  rangeEmit(p,0,step?.81:quick?.96:p.lift?.61:.23+.26*p.run);p.smokeClock=quick||step?.057:.116;
 }
 if(v0>13&&p.v<=13&&!p.air)rangeEmit(p,1,.48);
 p.pose=rangePose(p,dt,(p.yaw-yaw0)/(dt||1));
 if(p.kitStep)p.kitStep(p,dt);
 sampleCut(p);
 if(firing)emitBeam(p);
 resolvePulses(p,i,dt);
 if(p.duel)resolveDuel(p,dt,priorCenter);
 if(p.mission)missionTick(p);
}
// Body response only. Resolve the difference between current velocity and
// the damped chase velocity in suit space, including an unlocked 180 turn.
// No extra wind-up in the controls. The leg pair catches up after the chest.
function flightResponse(p,dt,cmd,feet,free,lift,sink,squat){
 const a=bodyYaw(p),c=Math.cos(a),s=Math.sin(a);
 const dx=p.vx-p.followX,dz=p.vz-p.followZ;
 const signed=x=>Math.max(-1,Math.min(1,x));
 const cross=signed((-c*dx+s*dz)/44),push=signed((s*dx+c*dz)/42);
 const settle=1-Math.exp(-dt*13);
 p.lagSide+=(cross-p.lagSide)*settle;
 p.lagThrust+=(push-p.lagThrust)*settle;
 p.kneeLead+=(p.hullBank-p.kneeLead)*(1-Math.exp(-dt*9));
 p.poseMix=slew(p.poseMix,p.dynamicPose?1:0,dt*7);
 // A second jump can change vertical velocity in a single tick. Only
 // the chest follows that impulse directly; the legs ease through it.
 const catchUp=1-Math.exp(-dt*17);
 p.legLift+=(gaitSat(p.vy/21)*lift-p.legLift)*catchUp;
 p.legDrop+=(gaitSat(-p.vy/26)*lift-p.legDrop)*catchUp;
 p.legJet+=(gaitEase((p.v-15)/36)-p.legJet)*catchUp;
 p.flex+=(1-.94*gaitEase((squat-.045)/.102)-p.flex)*catchUp;
 const w=gaitEase(p.poseMix)*(p.combat.blade?0:1);
 if(!w)return [0,0,0,0];
 const rise=p.legLift,fall=p.legDrop;
 const launch=rise*(1-gaitEase((p.jumpAge-.13)/.32))*gaitEase(p.jumpAge/.09);
 const bank=p.lagSide,thrust=p.lagThrust,lead=p.kneeLead;
 const jet=p.legJet,brace=jet*Math.abs(lead);
 const turn=signed(lead*.55+bank),shoot=gaitEase(p.combat.raise);
 p.legSweep+=(rise*(1-gaitEase((p.jumpAge-.13)/.32))-p.legSweep)*catchUp;
 const snap=w*(.42*cross+.58*bank);
 const roll=6*snap+2*w*lead*jet,twist=w*(7.5*bank+5.5*lead*jet);
 // Bring the visor and firing arm back toward the sightline.
 cmd.lean+=roll*(1-.57*shoot);
 cmd.waist+=twist*(.78-.36*shoot);
 cmd.neck-=.58*twist;
 cmd.pitch+=w*(6*push+4*jet+5*fall-6*launch+5*sink)*(1-.7*shoot);
 cmd.nod-=w*(4*fall+3*push-4*launch);
 for(const side of [-1,1]){
  const unarmed=w*(side<0?1-shoot:1);
  cmd['shoulder'+side]+=unarmed*(-17*jet-12*thrust+14*side*turn+14*sink);
  cmd['spread'+side]+=unarmed*(8*rise+9*Math.max(0,-side*turn)+4*jet);
  cmd['elbow'+side]+=unarmed*(13*jet+8*rise+11*sink);
  const foot=feet[side],rear=side>0?1:0;
  const trail=gaitSat(.5+.5*side*turn),front=1-trail;
  // Retain extension when a step, landing and jump compression overlap.
  const flex=p.flex;
  const pull=.76*p.legSweep+.45*rise+.45*fall;
  const liftLeg=(.058*front+.014)*brace+.034*Math.abs(bank)+.066*rise*(1-rear)+.038*rear*fall;
  foot.stepX+=w*free*(.14*bank+.046*lead*jet+side*.038*brace);
  foot.step+=w*free*(.10*(front-trail)*brace-.11*thrust-.136*pull-.086*rear*jet);
  foot.pitch+=w*free*flex*(pull*(6+4*rear)+jet*(3+5*trail)+4*Math.abs(bank));
  foot.lift+=w*free*flex*liftLeg;
  foot.clearance=Math.max(0,foot.lift-p.y/p.scale);
  foot.heading=w*free*(.12*lead*jet+.11*bank);
  foot.anchorZ=foot.nextZ=foot.step;
 }
 // Rebound happens after the existing IK compression, without lifting a pad.
 const rebound=p.hit*gaitSat(1-heightAboveDeck(p)/2)*Math.sin(Math.PI*gaitSat((p.land-.14)/.29));
 return [-.044*snap, w*(.023*rebound-.014*sink-.014*brace+.016*launch),-twist,3.6*snap+1.8*w*lead*jet];
}
// Direction and timing stay on the 120 Hz simulation clock. The shoulders
// lead the pelvis and the boots trail both. No offsets feed back into travel.
function actionForm(p,dt,cmd,feet,body,lift,sink){
 const m=p.form, b=p.combat.blade, aim=gaitEase(p.combat.raise);
 const mix=(a,b,w)=>a+(b-a)*w;
 const smooth=(key,x,hz,rate=Infinity)=>{
  const old=m[key]??x;
  return m[key]=dt?slew(old,mix(old,x,1-Math.exp(-dt*hz)),rate*dt):x;
 };
 const blend=smooth('mode',+(p.actionPose&&p.dynamicPose),16);
 if(blend<.0001){p.form={mode:0};return}
 const air=smooth('air',gaitEase(lift),23),idle=1-gaitEase(p.glide),rear=1-p.lockMix;
 const burst=1-gaitEase((Math.min(p.quickAge,p.stepAge,p.boostAge)-.09)/.21);
 const jet=smooth('lead',Math.max(p.legJet*.68,burst),19,11),bank=p.hullBank;
 const rush=smooth('jet',jet,22),side=bank*jet,flight=Math.max(air,rush);
 const stand=idle*(1-air),guard=stand*(1-aim),off=guard*(.68+.32*rear);
 const chest=jet*(1-.73*aim);
 const set=(key,x,w=1)=>cmd[key]=mix(cmd[key]||0,x,blend*w);
 // Low guard. The forward pad and the firing shoulder oppose each other.
 set('waist',-13,off);set('neck',27,off);set('pitch',6,guard);
 set('lean',-5,off);set('nod',-4,off);
 set('shoulder-1',5,off);set('elbow-1',65,off);set('spread-1',5,off);
 set('shoulder1',-15,off);set('elbow1',26,off);set('spread1',9,off);
 set('twist-1',-21,off);set('grip-1',88,off);
 set('pitch',19,chest);set('nod',-15,chest);
 set('lean',13*bank,chest);
 set('waist',-16+19*bank,chest);
 set('neck',13-20*bank-(p.focus>=0?42*Math.sin(p.faceOffset):0),chest);
 set('shoulder1',-34+17*bank,flight);
 set('spread1',23+14*Math.abs(side),flight);set('elbow1',27+18*air,flight);
 set('shoulder-1',11+21*air-18*bank,flight*(1-aim));
 set('elbow-1',78,flight*(1-aim));set('spread-1',21,flight*(1-aim));
 let yaw=-15*stand+jet*(11-21*bank)+8*air*(1-jet);
 let roll=2*stand+jet*(5+10*bank)-5*air*(1-jet);
 let pitch=chest*(15+7*p.hullDrive)+4*air*p.legDrop;
 let shift=-.074*stand-.066*side,drop=-.041*stand+.056*jet+.037*sink;
 // The third tap can stay held. Coil into the charged return as the
 // last downward stroke recovers, so there is no idle pose in the combo.
 const coil=p.combat.kind==='blade'&&p.combat.wasHeld?gaitEase((p.combat.chargeTicks-52)/125):0;
 let swing=0,wind=0,power=0,down=0;
 cmd['arc-1']=cmd.arc1=cmd.overhead=0;
 if(coil){
  set('arc-1',-31,coil);set('shoulder-1',-24,coil);set('spread-1',32,coil);
  set('elbow-1',27,coil);set('grip-1',100,coil);set('waist',-22,coil);
  set('pitch',16,coil);set('neck',37,coil);set('lean',9,coil);
  set('shoulder1',46,coil);set('elbow1',27,coil);
  yaw=mix(yaw,-22,coil);drop=mix(drop,.081,coil);
 }
 if(b){
  // Each following windup starts at the preceding finish. Overshoot the
  // strike, then let the elbow fold during the return. Keep contact at t=.5.
  const {stroke:t,weight,release}=cutPhase(b);
  const finish=b.heavy||b.stage===3,back=b.stage===2;
  wind=b.stage>1?release:weight;
  const raise=b.heavy?t:back?t:1-t;
  swing=(back?-1:1)*(2*t-1);
  power=finish?1:0;down=finish?t:0;
  const arc=Math.sin(t*Math.PI);
  set('waist',27*swing,wind);set('neck',-41*swing,wind);
  set('pitch',-7+24*(1-raise)+9*arc,wind);set('nod',11*raise-10*t,wind);
  set('lean',-13*swing,wind);
  set('arc-1',39*swing,wind);
  set('shoulder-1',10+67*raise+24*arc-(b.heavy?34*(1-t):0),wind);
  set('elbow-1',11+46*(1-arc)+12*raise,wind);
  set('spread-1',27-19*swing-10*arc,wind);
  set('twist-1',-22*swing,wind);set('wrist-1',-26*swing,wind);
  set('roll-1',19*swing,wind);set('grip-1',100,wind);
  set('shoulder1',-8-34*swing,wind);set('spread1',27+13*t,wind);
  set('elbow1',53-31*swing,wind);set('twist1',22*swing,wind);set('grip1',85,wind);
  // Retract from the rising return into a vertical guard. Open the
  // shoulder above the head only for this stroke, clear of the backpack.
  const high=b.stage===3?1-gaitEase((t-.08)/.49):0;
  if(high){
   const w=high*wind;
   set('overhead',68,w);set('arc-1',5,w);
   set('elbow-1',31,w);set('spread-1',4,w);set('twist-1',-12,w);
   set('lean',-6,w);set('waist',-8,w);set('neck',17,w);
  }
  yaw=mix(yaw,mix(29*swing,-12,high),wind);
  roll=mix(roll,mix(-9*swing,-4,high),wind);
  pitch=mix(pitch,2+10*arc+(finish?16:5)*(1-raise),wind);
  shift=mix(shift,.105*swing,wind);drop=mix(drop,.052+.049*arc+.054*down,wind);
 }
 const free=Math.max(air,rush);
 for(const s of [-1,1]){
  const shoe=feet[s];
  // Swap the tucked knee across a reversal through a continuous split.
  const lead=gaitEase(1-1.3*p.kneeLead);
  const knee=s<0?lead:1-lead,tail=1-knee;
  const moving=p.glide;
  let step=mix(s*.145,.10*(-s)-.066,moving);
  let across=s*mix(.071,.062,moving);
  let up=.066*moving,tip=(s>0?12:3)*moving;
  step=mix(step,.32*knee-(.42+.13*rush)*tail,free);
  across=mix(across,s*(.118+.043*knee)+.122*p.lagSide,free);
  up=mix(up,.021+(.083+.157*air)*knee,free);
  tip=mix(tip,9*knee+(18+10*air)*tail,free);
  step=mix(step,-s*(.34*swing+.08*power),wind);
  across=mix(across,s*(.15+.035*power),wind);
  up=mix(up,.018+.092*(1-s*swing)*.5*(1-down),wind);
  tip=mix(tip,9+7*s*swing,wind);
  // Filter local motion only. Both soles follow the altitude in the same tick.
  const local=(k,v,rate)=>smooth(k+s,v,24,rate);
  const pad=local('pad',up,2.8);
  shoe.step=mix(shoe.step,local('step',step,5.4),blend);
  shoe.stepX=mix(shoe.stepX,local('x',across,2.6),blend);
  shoe.pitch=mix(shoe.pitch,local('toe',tip,285),blend);
  shoe.lift=mix(shoe.lift,p.y/p.scale+pad,blend);
  shoe.heading=mix(shoe.heading,local('dir',s*.043+.14*side+.19*swing*wind,4),blend);
  if(!p.air&&!moving&&!b&&pad<.0004&&blend>.99999){
   // IK solves in world space. A planted foot on a roof must retain
   // its elevation even once the landing blend has settled completely.
   shoe.lift=p.front?p.y/p.scale:0;shoe.pitch=0;shoe.step=s*.145;shoe.stepX=s*.071;shoe.heading=s*.043;
   shoe.stage='flat';
  }else shoe.stage='swing';
  shoe.anchorZ=shoe.nextZ=shoe.step;
  shoe.clearance=Math.max(0,shoe.lift-p.y/p.scale);
 }
 body[0]=mix(body[0],smooth('shift',shift,23,1.9),blend);
 body[1]=mix(body[1],-smooth('drop',drop,25),blend);
 body[2]=mix(body[2],smooth('yaw',yaw,24,b?325:112),blend);
 body[3]=mix(body[3],smooth('roll',roll,22,b?185:95),blend);
 body[4]=smooth('pitch',pitch,25,b?210:125)*blend;
}
// Key poses for the normal combo. One unit of travel is the leg length.
// Each key is timed from contact, so a hit stop also freezes the weight shift.
//   pelvis [lateral, height, forward, pitch, yaw, bank], spine [pitch, yaw, bank, nod]
//   arms   [raise, spread, elbow, sweep, high reach], right hand first
//   boots  [lateral from track, height, forward, toe pitch, heading in radians]
function strikeKey(tick,pelvis,spine,right,left,front,back){
 const [x,y,z,rx,ry,rz]=pelvis,[pitch,waist,lean,nod]=spine;
 const commands={pitch,waist,lean,nod,neck:Math.max(-51,Math.min(51,-.81*(ry+waist))),
  overhead:right[4]||0,'grip-1':100,grip1:89};
 for(const side of [-1,1]){
  const [raise,spread,elbow,arc]=side<0?right:left;
  commands['shoulder'+side]=raise;commands['spread'+side]=spread;
  commands['elbow'+side]=elbow;commands['arc'+side]=arc;
  commands['twist'+side]=side*arc*.44;commands['wrist'+side]=-arc*.42;
 }
 const boot=([stepX,lift,step,pitch,heading])=>({stepX,lift,step,pitch,heading});
 return {tick,commands,offset:[x,y,z],pelvisAngles:[rx,ry,rz],targets:{'-1':boot(front),1:boot(back)}};
}
const normalStrikes=[null,[
 // Load over the rear hip, skate under the guard, plant the right boot.
 strikeKey(-14,[ .14,-.14,-.15,  8,-37, -3],[12,-26, 5,-10],
  [ -26,35,24,-41],[ 44,16,60,-21],[-.14,.12, .13, 5,-.06],[.09,0,-.37,0,.23]),
 strikeKey(  0,[-.12,-.20, .22, 21, 22,  7],[16, 12, 6,-16],
  [  68,14,18, 12,21],[-34,38,20, 20],[-.14,0,.56,0,-.12],[.09,0,-.37,0,.23]),
 strikeKey( 11,[-.17,-.22, .27, 17, 40,  5],[17, 27, 6,-16],
  [  55, 0,27, 40],[-31,34,18, 26],[-.14,0,.56,0,-.12],[.11,0,-.39,11,.28])
],[
 // Start at the preceding finish. Uncoil across the other hip, driving
 // the free knee upward while the other leg pushes clear of the floor.
 strikeKey(-12,[ .02,-.23,.09,  9, 33,-10],[14, 21,-10,-12],
  [   0, 5,30, 41],[-21,27,58, 30],[-.14,0,.56,0,-.12],[.10,0,-.22,0,.16]),
 strikeKey(  0,[ .16, .10,.13,-12, -8, -9],[-5, -6, -8,  9],
  [  41,14,16,  4],[ -9,34,19, 40],[-.05,.39,.37,12,-.05],[.10,.11,-.22,15,.16]),
 strikeKey( 11,[ .08, .28,.03,-15,-34,-11],[-6,-26, -7, 16],
  [  68,21,24,-23,46],[ 10,38,20, 35],[-.13,.54,.34,13,-.24],[.12,.35,-.39,23,.25])
],[
 // Gather in the air. Cross the lead leg, drive the hips past the planted
 // leg and hold the low finish for the hit before easing into charge guard.
 strikeKey(-15,[ .00, .38,-.09, -6,-20,-5],[ -4,-13,-5, 11],
  [68, 9,46,  2,61],[ 56, 7,64,-29],[-.14,.54,-.41,24,-.17],[.12,.61,.24,11,.20]),
 strikeKey( -7,[ .02, .27, .03,  8, -9, 0],[  5,  3, 3, -7],
  [68,10,32,  5,59],[ 42,17,38,-18],[-.19,.34,-.44,23,-.26],[.18,.38,.44, 5,.22]),
 strikeKey(  0,[ .09,-.17, .18, 20, -3,-7],[ 17,  7,-9,-16],
  [68, 6,12, 16,15],[ 10,21,33, -7],[-.22,.01,-.40,24,-.33],[.18,0,.45,0,.24]),
 strikeKey( 10,[ .18,-.27, .27, 27,  4,-9],[ 18, 22,-9,-16],
  [37, 9,10, 12],[-25,38,15, 30],[-.20,0,-.43,30,-.28],[.18,0,.45,0,.24])
]];
function carryPose(pose,alt){
 // A snapshot is independent of world altitude, including after an air cancel.
 const copy={commands:{...pose.commands},offset:pose.offset.slice(),pelvisAngles:pose.pelvisAngles.slice(),targets:{}};
 copy.offset[1]-=alt;
 for(const s of [-1,1]){
  const t=pose.targets[s];copy.targets[s]={...t,lift:Math.max(0,t.lift-alt)};
 }
 return copy;
}
function applyStrike(p,pose){
 const m=p.dynamics,b=p.combat.blade,alt=p.y/p.scale;
 const play=p.fullMotion&&p.actionPose&&p.dynamicPose;
 const cut=play&&b&&!b.heavy;
 let a,z,u,w;
 if(cut){
  if(b.id!==m.id){
   m.id=b.id;m.start=carryPose(p.pose,m.alt);m.start.tick=Math.min(b.tick-b.hit-1,-b.hit);
  }
  const keys=normalStrikes[b.stage],t=b.tick-b.hit;
  a=m.start;
  for(const key of keys){z=key;if(t<=z.tick)break;a=z}
  u=a===z?1:gaitEase((t-a.tick)/(z.tick-a.tick));
  w=1-gaitEase((b.tick-b.chain)/(b.life-b.chain));
  m.lastWeight=w;m.returnTick=0;
 }else if(m.lastWeight>0&&!b?.heavy){
  // Cancel movement on the input tick. Only the visual follow-through decays.
  if(!m.returnTick)m.tail=carryPose(p.pose,m.alt);
  a=z=m.tail;u=0;w=1-gaitEase(++m.returnTick/13);
  if(!w){m.tail=null;m.lastWeight=0}
 }else m.lastWeight=0;
 m.alt=alt;
 if(!w)return;
 const blend=(cur,x,y)=>cur+w*(x+(y-x)*u-cur);
 for(const key of Object.keys(z.commands)){
  pose.commands[key]=blend(pose.commands[key]||0,a.commands[key]||0,z.commands[key]);
 }
 for(let j=0;j<3;j++){
  const h=j===1?alt:0;
  pose.offset[j]=h+blend(pose.offset[j]-h,a.offset[j],z.offset[j]);
  pose.pelvisAngles[j]=blend(pose.pelvisAngles[j],a.pelvisAngles[j],z.pelvisAngles[j]);
 }
 for(const s of [-1,1]){
  const foot=pose.targets[s],start=a.targets[s],end=z.targets[s];
  for(const key of ['stepX','step','pitch','heading'])foot[key]=blend(foot[key],start[key],end[key]);
  foot.lift=alt+Math.max(0,blend(foot.lift-alt,start.lift,end.lift));
  foot.anchorZ=foot.nextZ=foot.step;
  foot.clearance=foot.lift-alt;
  foot.stage=foot.lift>1e-6?'swing':foot.pitch>.01?'toe':'flat';
 }
 pose.walk.inAir||=pose.targets[1].lift>.001||pose.targets[-1].lift>.001;
}
// Inertial reaction is resolved against the suit, including when the lock
// points away from travel. Input and acceleration are never delayed.
function trackImpulse(p,x,z,ax,az){
 const m=p.dynamics,v=Math.hypot(x,z);
 if(v<18)return;
 if(!p.stopAge){
  m.brakeX=x/v;m.brakeZ=z/v;m.brakeSpeed=v;
 }
 const a=Math.hypot(ax,az);
 if(a<1.25||p.time-(m.pivotAt??-1)<.29||p.combat.blade)return;
 const oppose=-(x*ax+z*az)/(a*v);
 const counter=p.quickAge===0||p.stepAge===0||p.boostAge===0||p.sustain;
 if(oppose>.68&&counter){
  m.pivotAt=p.time;m.pivotSpeed=v;
  const across=-Math.cos(p.yaw)*ax+Math.sin(p.yaw)*az;
  m.turn=across>=0?1:-1;
 }
}
function loadTransfer(p,dt,cmd,feet,body,boost){
 const m=p.dynamics,b=p.combat.blade;
 const active=p.fullMotion&&p.dynamicPose&&p.actionPose&&!b;
 const follow=(key,target,rate,max)=>{
  const old=m[key]||0;
  return m[key]=slew(old,old+(target-old)*(1-Math.exp(-dt*rate)),max*dt);
 };
 const t=p.time-(m.pivotAt??-1),age=p.stopAge;
 const envelope=(t,peak,hold,end)=>gaitEase(t/peak)*(1-gaitEase((t-hold)/(end-hold)));
 const stop=active&&!p.air?gaitEase(((m.brakeSpeed||0)-19)/26)*envelope(age,.14,.19,.43):0;
 const turn=active?(m.turn||0)*gaitEase(((m.pivotSpeed||0)-15)/26):0;
 // The lower half catches the new vector before the torso.
 const swivel=turn*envelope(t,.094,.13,.29);
 const chase=turn*envelope(t,.17,.20,.355);
 const rot=bodyYaw(p),c=Math.cos(rot),s=Math.sin(rot);
 const ahead=stop*((m.brakeX||0)*s+(m.brakeZ||0)*c);
 const across=stop*((m.brakeX||0)*c-(m.brakeZ||0)*s);
 // Extend the lead heel just before touchdown, absorb the impact in two
 // legs, then lift the torso out of the squat without a second bounce.
 const hit=p.air?gaitEase((-p.vy-5)/15)*gaitEase(1-heightAboveDeck(p)/Math.max(.001,-p.vy*.28)):
  gaitSat(p.hit)*(1-gaitEase((p.land-.04)/.22));
 const crouch=active&&!p.air?gaitSat(p.hit)*envelope(p.land,.109,.143,.42):0;
 const land=follow('plant',active?hit:0,24,8);
 const brake=follow('stop',stop,24,9),fw=follow('ahead',ahead,24,8),out=follow('out',across,24,8);
 const pelvis=follow('lead',swivel,30,10),chest=follow('trail',chase,24,9);
 const settle=follow('sink',crouch,32,11);
 if(b||brake+Math.abs(pelvis)+Math.abs(chest)+land+settle<.0001)return;
 const free=1-.76*gaitEase(p.combat.raise);
 const set=(key,x,w)=>cmd[key]+=w*(x-cmd[key]);
 const pivot=Math.abs(pelvis),lean=Math.max(brake,settle);
 body[0]-=.084*out+.053*pelvis;
 body[1]-=.046*brake+.053*settle+.022*pivot;
 body[2]+=14*fw+18*pelvis;
 body[3]+=9*out+4*pelvis-4*settle;
 body[4]+=(-body[4]*brake-11*fw)*free+8*settle;
 set('pitch',-8,Math.max(0,fw)*free);
 cmd.waist+=free*(15*chest-21*pelvis-15*fw);
 cmd.neck-=5*fw+10*chest;
 cmd.lean+=free*(8*out+8*(chest-pelvis));
 for(const dir of [-1,1]){
  const arm=dir<0?free:1;
  const foot=feet[dir],front=dir<0?1:0;
  set('shoulder'+dir,dir<0?41:-23,arm*lean);
  cmd['spread'+dir]+=arm*(11*lean+15*pivot);
  cmd['elbow'+dir]+=arm*(17*brake+10*settle);
  // Give the outgoing leg a delayed catch on a reversal, independently of
  // the lead knee in the aerial pose. Keep soles separated at all times.
  const lead=gaitSat(.5+dir*.5*chest);
  const release=Math.max(brake,land*.83);
  foot.step+=release*((front?.29:-.16)+.20*fw-foot.step);
  foot.stepX+=.185*out+dir*(.086*lean+.063*pivot+.067*land);
  foot.step+=.13*dir*chest;
  foot.pitch+=release*((front?-6:10)-foot.pitch);
  foot.lift=p.y/p.scale+Math.max(0,(foot.lift-p.y/p.scale)*(1-.86*land)+.047*pivot*lead);
  foot.clearance=Math.max(0,foot.lift-p.y/p.scale);
  foot.anchorZ=foot.nextZ=foot.step;
 }
 boost.brake=Math.max(brake,boost.brake);
 boost.counterX=out;boost.counterZ=fw;
}
// Vertical flight. Feet rotate about the free ankle in the air, then
// transfer back to the contact edge before the landing rig takes over.
// Do not sample a camera angle here. The pose must read from every side.
function verticalLine(p,dt,cmd,feet,body){
 const m=p.dynamics;
 const valid=p.verticalPose&&p.dynamicPose&&p.fullMotion&&p.actionPose&&!p.combat.blade;
 const direct=p.air&&!p.arc&&!p.stepOpen&&p.quickAge>.24&&!p.sustain;
 const goal=valid&&direct?1-gaitEase((p.v-3)/13):0;
 // A boost cancel may change vertical speed in a single tick. Limit
 // only the animation phase, never the actual step or its velocity.
 m.line=p.air?slew(m.line||0,goal,dt*3.68):0;
 m.lineV=p.jumpAge<=dt?p.vy:slew(m.lineV??p.vy,p.vy,dt*94);
 if(!m.line||!valid||!p.air)return;
 const fall=gaitEase((-m.lineV+4)/23),rise=gaitEase((m.lineV-2)/22);
 const apex=1-rise-fall,ready=gaitEase(heightAboveDeck(p)/Math.max(2.6,-m.lineV*.258));
 const w=gaitEase(m.line)*ready;
 const arm=1-gaitEase(p.combat.raise);
 const mix=(x,y,f=w)=>x+(y-x)*f;
 const set=(key,q,f=1)=>cmd[key]=mix(cmd[key]||0,q,w*f);
 // Unwind the takeoff shoulder as the free heel drifts up. Lead with
 // the other shoulder on descent, retaining the sightline under fire.
 body[0]=mix(body[0],.012+.013*rise-.047*fall);
 body[1]=mix(body[1],.035+.025*rise-.017*fall);
 body[2]=mix(body[2],-12-6*rise+20*fall);
 body[3]=mix(body[3],5+3*rise-9*fall);
 body[4]=mix(body[4],2+4*fall);
 set('waist',-4-7*rise+17*fall,arm);
 set('pitch',2-6*rise+10*fall,arm);
 set('lean',3-10*fall,arm);
 set('nod',-6*rise+9*fall,arm);
 set('neck',16+8*rise-28*fall,arm);
 set('shoulder-1',-7-14*rise+25*fall,arm);
 set('elbow-1',45+9*apex+10*fall,arm);
 set('spread-1',8+6*fall,arm);
 set('shoulder1',-23-9*rise+13*fall);
 set('elbow1',20+9*fall);
 set('spread1',7+9*apex+14*fall);
 for(const s of [-1,1]){
  const a=feet[s],lead=s<0;
  // Tuck one heel behind the knee. The opposite shin draws a long
  // uninterrupted line out of the hip, including at zero vertical speed.
  const alt=p.y/p.scale;
  a.step=mix(a.step,lead?-.146-.108*rise+.197*fall:-.389-.035*rise-.032*fall);
  a.stepX=mix(a.stepX,lead?.009-.012*apex+.043*fall:-.033+.044*fall);
  a.pitch=mix(a.pitch,lead?41+4*rise-16*fall:42+4*rise-9*fall);
  a.heading=mix(a.heading,lead?-.36+.13*fall:-.065+.17*fall);
  a.lift=alt+mix(a.lift-alt,lead?.195+.066*apex-.118*fall:.038+.012*rise+.05*fall);
  a.anklePivot=w;
  a.swivel=w*s*(lead?.411-.135*fall:.208);
  a.clearance=Math.max(0,a.lift-alt);a.anchorZ=a.nextZ=a.step;
 }
}
function heightAboveDeck(p){
 return p.front?Math.max(0,p.y-streetLevel(p).floor):p.y;
}
function rangePose(p,dt,omega){
 const k=p.scale;
 const gait=gaitSat(p.v/4),slide=p.glide||0,air=p.air;
 const lift=gaitEase(heightAboveDeck(p)/3.44),free=Math.max(lift,slide);
 // Unload the previous landing as the next jump tucks the knees.
 const sink=(1-lift)*p.hit*gaitSat(p.land/.132)*(2-gaitSat(p.land/.132))*(1-gaitEase((p.land-.13)/.43));
 const pre=p.arc==="float"?0:p.pending>=0?1-p.pending/.108:1-gaitEase(p.jumpAge/.153);
 p.angular=slew(p.angular,Math.max(-1,Math.min(1,omega/3)),dt*8);
 const yawRate=p.angular;
 const strafe=p.hullBank,drive=p.hullDrive;
 const brace=p.brace,skid=p.stepLean,hover=p.floatPose,coast=p.coastPose;
 const twist=7*strafe+6*yawRate+4*skid*strafe;
 const pitch=4+12*drive-7*p.braking+10*sink+6*pre-4*brace+5*coast+4*skid-5*hover;
 const cmd={waist:twist*1.5,pitch,lean:(7+6*skid+3*hover)*strafe-4*yawRate,neck:-twist*.77+7*yawRate,nod:2-.63*pitch};
 // The head leads a turn. In an orbit the shoulders and visor keep a
 // partial sightline on the contact, fading out naturally when flying aft.
 const sweep=p.tuck=slew(p.tuck,gaitEase((1-Math.cos(p.faceOffset))*1.35)*p.streak*gaitEase(p.v/32),dt*6.8);
 const lead=p.faceRate/16,track=p.focus<0?0:-Math.sin(p.faceOffset);
 cmd.waist+=4*lead+12*track;
 cmd.neck+=13*lead+26*track;
 cmd.lean-=3.5*lead;cmd.pitch+=3*sweep;
 const targets={};
 for(const s of [-1,1]){
  cmd['shoulder'+s]=2-13*drive+19*p.braking+12*s*strafe+lift*(18*s-4)+8*brace-9*coast+9*s*skid-6*sweep;
  cmd['spread'+s]=7+6*gait+12*lift+8*sink+5*hover+4*skid+Math.max(0,-10*s*strafe);
  cmd['elbow'+s]=25+15*gait+12*lift+7*sink;
  cmd['twist'+s]=-8-9*gait;cmd['grip'+s]=44+32*gait+14*lift;
  cmd['roll'+s]=-8*s*strafe;cmd['wrist'+s]=-6;
  const ride=slide*(.068+.009*p.run+.0025*Math.sin(p.time*4.6));
  const up=p.y/k+ride+(s>0?.042:.013)*sweep*(1-lift)+lift*(s<0?.136+.043*hover:.068+.034*coast);
  const step=free*(s<0?.135+.038*hover:-.211-.036*coast)+s*strafe*.038*free-(s>0?.17:.055)*sweep;
  targets[s]={step,stepX:s*(skid*.072+brace*.039)*free,heading:0,lift:up,pitch:free*(s<0?2:16)+(s>0?8:3)*sweep,
   stage:up>1e-8?'swing':'flat',anchorZ:step,nextZ:step};
 }
 firingPose(p,cmd);
 // Bound overlapping landing, braking and takeoff compression before IK.
 const squat=Math.min(.159,.065+.016*gait+.061*pre+.105*sink-.042*slide+.047*brace+.048*skid);
 const [shift,heave,yaw,roll]=flightResponse(p,dt,cmd,targets,free,lift,sink,squat);
 const swing=p.combat.blade&&!(p.actionPose&&p.dynamicPose)?cutPose(p,p.combat.blade,cmd,targets):0;
 const body=[-.044*strafe+shift,heave,-twist*.52+14*swing+yaw,4*strafe+3*swing+roll,0];
 actionForm(p,dt,cmd,targets,body,lift,sink);
 const hit=p.hit*Math.exp(-4.5*p.land);
 const boost={drive:p.vent,glide:0,brake:p.braking*.7,impact:hit,heat:Math.max(p.vent,hit),accel:0,wake:0,
  lateral:strafe,forward:drive,climb:p.air?gaitSat(p.vy/18):0};
 verticalLine(p,dt,cmd,targets,body);
 loadTransfer(p,dt,cmd,targets,body,boost);
 if(p.sky&&!p.cpu&&p.fullMotion){
  // Keep the feet clear of the imaginary altitude datum. Retain the
  // original apex, firing arc, and blade poses at their full weights.
  const level=(1-gaitEase(p.y/4.7))*(1-gaitEase(p.combat.raise||0))*(p.combat.blade?0:1);
  const fast=gaitEase(p.v/48),sway=.5+.5*Math.sin(2.37*p.time);
  cmd.pitch+=level*(6+3*fast);cmd.nod-=level*4;
  body[1]+=level*(.023*sway+.016);
  body[2]+=level*7;
  for(const s of [-1,1]){
   const f=targets[s],lead=s<0;
   cmd['shoulder'+s]-=level*(lead?14:9);
   cmd['spread'+s]+=level*(lead?7:12);
   f.step+=level*((lead?.12-.18*fast:-.187-.166*fast)-.52*f.step);
   f.stepX+=level*.049*s;
   f.lift+=level*(lead?.149+.092*fast+.014*sway:.095+.048*fast);
   f.pitch+=level*((lead?21:33)-f.pitch*.57);
   f.stage='swing';f.anchorZ=f.nextZ=f.step;
  }
  boost.drive=Math.max(boost.drive,.22+.055*sway);
  boost.heat=Math.max(boost.heat,.32+.09*sway);
 }
 if(p.cpu?.plan)carminePose(p,dt,cmd,targets,body);
 // The longer S links amplify the tips in fast, grounded reversals.
 // Regulate only the unplanted pads and free arms. Never delay a shot.
 const trim=p.slim&&dt&&!p.air&&p.glide>.05&&!p.combat.blade&&p.pose;
 if(trim)for(const s of [-1,1]){
  const shoe=targets[s];
  shoe.step=slew(p.pose.targets[s].step,shoe.step,dt*7.84);
  shoe.nextZ=shoe.anchorZ=shoe.step;
 }
 // Shape the upper body response independently from the controls.
 if(p.pose?.commands&&dt){
  for(const key of Object.keys(cmd)){
   const prev=p.pose.commands[key];
   if(Number.isFinite(prev))cmd[key]=prev+(cmd[key]-prev)*(1-Math.exp(-dt*(p.actionPose&&p.dynamicPose?(p.combat.blade?48:17):29)));
   if(trim&&Number.isFinite(prev)&&key.startsWith('shoulder')&&!p.combat.raise)cmd[key]=slew(prev,cmd[key],dt*284);
  }
 }
 const jump={height:p.y,vy:p.vy,age:p.land,bank:strafe,wave:0,radius:0};
 const pose={commands:cmd,targets,offset:[body[0],
   p.y/k-squat+body[1]+.003*Math.sin(2.2*p.time),-.032+.04*drive],
   pelvisAngles:[body[4],body[2],body[3]],walk:{jump,boost,travel:0,speed:p.v/k,dir:1,total:0,stepLength:0,inAir:air||slide>.01}};
 applyStrike(p,pose);
 if(p.impact?.enabled)return impactPose(p,pose);
 if(p.duel)pilotFlinch(p,pose);
 return pose;
}
function rangeAdvance(p,input,dt){
 if(p.mission&&(p.mission.brief||p.mission.report))return p.pose;
 if(p.duel?.down>=0||p.ace?.result||p.titan&&p.mission.result)input={};
 if(input.focus!==undefined)selectKite(p,input.focus,input.snap);
 if(input.jump)p.jumpBuffer=.26;
 attackEdge(p,input);
 if(input.quick){
  const x=input.quickSide??input.side??0,z=input.quickForward??input.forward??0;
  p.quickRequest=Math.hypot(x,z)>.08?kick(p,x,z):
   (p.boost>0||p.sustain)?p.boostDir.slice():kick(p,0,1);
 }
 if(input.evade){
  p.stepBuffer=.128;
  p.nextStep=kick(p,input.stepSide??input.side??0,input.stepForward??input.forward??0);
 }
 if(input.boost){
  p.jetBuffer=.21;p.nextBoost=kick(p,input.boostSide??input.side??0,input.boostForward??input.forward??0);
 }
 p.steer+=input.look||0;
 p.carry+=Math.max(0,dt);
 while(p.carry+1e-10>=rangeStep){
  if(!p.ace||finishTick(p)){rangeTick(p,input);p.recordWake?.(p)}
  p.carry-=rangeStep;
 }
 return p.pose;
}
function rangeStatus(p){
 if(p.combat.blade)return 'blade';
 if(isBraced(p.combat))return 'beam';
 if(p.quickAge<quickWindow)return 'quick';
 if(p.stepOpen&&p.stepAge<stepThrust)return 'step';
 if(p.sustain)return p.air?'dash':'boost';
 if(p.air&&p.arc==='float'&&!p.lift)return 'float';
 if(p.air&&p.arc==='coast'&&!p.lift&&p.jumpAge>.07)return 'coast';
 return p.boost>0?p.air?'dash':'boost':p.lift?'lift':p.air?p.vy>1?'rise':p.vy< -1?'fall':'apex':
  p.land<.28?'land':p.pending>=0?'launch':p.braking>.58?'brake':p.v>hoverSpeed+.25?'glide':p.v>.001?'hover':Math.abs(p.turn)>.2?'turn':'idle';
}
function rangeTape(i){
 return {
  focus:i===0?0:undefined,snap:i===0,
  side:i<155?1:i<362?-1:0,evade:i===8||i===173,
  jump:i===22||i===212,jumpHeld:i>=212&&i<410
 };
}
// A separate input recording keeps the earlier climb regression intact.
function facingTape(i){
 const back=i>=197&&i<262,left=i>=344&&i<455;
 return {
  focus:i===0?0:undefined,snap:i===0,
  side:i>=6&&i<124?1:left?-1:0,evade:i===6,
  forward:back?-1:0,boost:i===197||i===344,boostHeld:back||left
 };
}
// Input for the side-by-side checks, offline reel and sound bounce.
function pulseTape(i){
 const left=i>=244&&i<446;
 return {
  focus:i===0?0:undefined,snap:i===0,
  side:i>=26&&i<206?1:left?-1:0,evade:i===26,quick:i===154,
  boost:i===244,boostHeld:left,jump:i===305,
  attackHeld:i>=0&&(i<135||i>=211&&i<499)
 };
}

// The same recording drives the WebGL capture, sound and input legend.
function beamTape(i){
 const right=i>=16&&i<192,left=i>=286&&i<477;
 return {focus:i===0?0:undefined,snap:i===0,
  side:right?1:left?-1:0,evade:i===169||i===454,boost:i===286,boostHeld:left&&i<454,
  jump:i===82||i===321,jumpHeld:i>=321&&i<400,attackHeld:i>=0&&i<191||i>=286&&i<477};
}

// Live inputs only. The charge crosses the threshold during the approach.
// The three taps in the second pass also demonstrate aerial follow-through.
function bladeTape(i){
 const approach=i>=140&&i<205;
 const attackHeld=i>=0&&i<211||i>=363&&i<370||
  i>=397&&i<405||i>=436&&i<443;
 return {focus:i===0?0:undefined,snap:i===0,
  forward:approach?1:i>=318&&i<356?-1:0,side:i>=502&&i<542?1:0,
  boost:i===140,boostHeld:approach,jump:i===343,evade:i===502,attackHeld};
}

// Approach on held fire, release into melee. Open the gap and charge again,
// carry the strafe into the beam, step across the target and jump mid-beam.
function flowTape(i){
 const approach=i>=144&&i<201,back=i>=257&&i<284,strafe=i>=366&&i<469;
 return {focus:i===0?0:undefined,snap:i===0,forward:approach?1:back?-1:0,
  side:strafe?-1:i>=492&&i<512?1:0,
  boost:i===144||i===257,boostHeld:approach||back,
  attackHeld:i>=0&&i<193||i>=285&&i<469,
  evade:i===492,jump:i===513,jumpHeld:i>=513&&i<545};
}

// 4.8 s of actual controls. Two passes contrast step-to-boost and step-to-jump.
function skyTape(i){
 const right=i>=80&&i<102,left=i>=190&&i<285,second=i>=394&&i<416;
 return {focus:i===0?0:undefined,snap:i===0,
  side:right||second||i>=489&&i<507?1:left?-1:0,
  boost:i===80||i===394,boostHeld:right||second,
  jump:i===103||i===417||i===507,
  jumpHeld:i>=103&&i<141||i>=417&&i<446||i>=507&&i<559,
  evade:i===190||i===489,
  attackHeld:i>=0&&i<204||i>=307&&i<495};
}

// One continuous trigger hold: high and low arcs, approach, shoulder bursts,
// then open the distance, move beneath the second volley and release.
function relayTape(i){
 const back=i>=300&&i<344,strafe=i>=448&&i<555;
 return {focus:i===0?0:undefined,snap:i===0,forward:i>=136&&i<226?1:back?-1:0,
  side:strafe?1:0,boost:i===300,boostHeld:back,evade:i===448,
  attackHeld:i>=0&&i<495};
}

// Start on the moving contact at the left of the deck. Keep the trigger
// through an airborne reversal. Release over the dive and leave the echoes.
function fanTape(i){
 const west=i>=75&&i<100,east=i>=192&&i<236,right=i>=315&&i<339;
 return {focus:i===0?2:undefined,snap:i===0,side:east||right?1:west||i>=421&&i<442?-1:0,
  quick:i===421,
  evade:i===75||i===192||i===315,jump:i===99||i===380,jumpHeld:i>=99&&i<144||i>=380&&i<404,
  attackHeld:i>=0&&i<206};
}

// Real inputs, including the brief free camera before reacquisition.
function actionTape(i){
 return {focus:i===0?-1:i===72?0:undefined,assist:i>=72,
  side:i>=77&&i<106?-1:0,evade:i===77,jump:i===98,
  forward:i>=178&&i<218?1:0,quick:i===178,
  attackHeld:i>=224&&i<232||i>=265&&i<272||i>=301&&i<491};
}

// A separate take for counterthrust, left/right reversal and heavy contact.
function inertiaTape(i){
 const front=i>=12&&i<42,left=i>=187&&i<214,right=i>=243&&i<261;
 return {focus:i===0?0:undefined,snap:i===0,
  forward:front?1:0,quick:i===12,side:left?-1:right?1:0,
  evade:i===187||i===243,jump:i===207||i===334,
  jumpHeld:i>=334&&i<371};
}
