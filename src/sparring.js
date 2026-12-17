// KITE live exercise. AI and contacts share the existing 120 Hz pilot clock.
const hullCap=120,screenCap=60,screenDelay=3,screenRate=15;
const cueSeconds=.87,boltPower=14;
function rivalState(id,t,life){
 const q=kiteAt(id,t);
 return {...q,vx:0,vy:0,vz:0,life,sign:id===1?-1:1,stage:'orbit',
  side:id===2?-1:1,jink:-10,ready:t+.23,entry:t,tail:[]};
}
function openDuel(p){
 if(!p.arena)openDrill(p);
 p.duel=defenceState(p.arena.units,p.time);
}
function defenceState(units,t){
 return {hp:hullCap,shield:screenCap,regen:false,down:-10,
  pilots:units.map((u,i)=>rivalState(i,t,u.life)),
  warning:null,bolts:[],events:[],next:t+1.16,serial:0,lead:0,
  lastHot:-10,lastCue:-10,lastLaunch:-10,lastHit:-10,lastOff:-10,lastFull:-10,lastCut:-10,lastStop:-10,
  hitDir:1,cutCount:0,cutBolts:0,contacts:0,evades:0,stops:0,volleys:0,stepSerial:0};
}
function rivalPoint(p,id,t){
 const r=p.duel.pilots[id],dt=Math.max(0,Math.min(.38,t-p.time));
 return {x:r.x+r.vx*dt,y:r.y+r.vy*dt,z:r.z+r.vz*dt,bank:r.bank};
}
function moveRivals(p,dt){
 if(p.titan)return placeOrrery(p,dt);
 if(p.cpu)return;
 if(p.ace)return moveAce(p,dt);
 const d=p.duel,t=p.time,bound=p.bound-5,depth=(p.depth??p.bound)-5;
 if(d.down>=0)return;
 // A single attacker owns the warning. Other units stay in motion on the flanks.
 let next=-1,best=Infinity;
 for(let i=0;i<d.pilots.length;i++){
  const u=p.arena.units[i];
  if(u.dead)continue;
  if(d.pilots[i].life!==u.life)d.pilots[i]=rivalState(i,t,u.life);
  const r=d.pilots[i],x=r.x-p.x,z=r.z-p.z,dist=Math.hypot(x,z);
  const angle=Math.abs(arcDelta(Math.atan2(x,z)-p.yaw));
  const weight=dist+21*angle-(p.focus===i?54:0);
  if(weight<best){best=weight;next=i}
 }
 d.lead=d.warning?.id??next;
 for(let i=0;i<d.pilots.length;i++){
  const r=d.pilots[i],u=p.arena.units[i];
  if(u.dead)continue;
  const x=r.x-p.x,z=r.z-p.z,dist=Math.hypot(x,z);
  const nx=dist>.01?x/dist:Math.sin(p.yaw),nz=dist>.01?z/dist:Math.cos(p.yaw);
  const phase=1.32*t+i*2.1,lead=i===d.lead;
  const disabled=u.until>t||!!(u.drift&&t-u.drift.birth<.68);
  const charging=d.warning?.id===i;
  const rush=p.mission?.rush,group=p.mission?.group,elapsed=t-r.entry;
  // The second flight holds its column on entry. Displacing the pilot still
  // changes the shot angle. The final close flight tries to envelop the pilot.
  const wide=!!p.mission?.wide;
  const column=rush&&group===1&&i<(wide?5:3)&&elapsed<2.35;
  const close=rush&&group===2&&(!wide||i<6&&elapsed>1.15);
  if(!u.role&&!column&&!disabled&&!charging&&t>=r.ready&&dist>16&&u.strain>=4&&t-u.hit<.14){
   // Break away after sustained pressure, never read a player's pending input.
   r.jink=t;r.ready=t+3.45;r.sign=-r.sign;d.evades++;
   if(Math.abs(r.x+nz*r.sign*12)>bound||Math.abs(r.z-nx*r.sign*12)>depth)r.sign*=-1;
  }
  const age=t-r.jink,surge=age<.37&&!disabled&&!charging?Math.sin(Math.PI*age/.37):0;
  const gap=lead?32+3*Math.sin(phase*.58):wide?r.station:48+i*3;
  const radial=Math.min(lead?6.8:10,Math.max(p.mission&&dist>68?-39:-17,(gap-dist)*.87));
  const orbit=(lead?4.3:8.4)*Math.sin(.93*t+i*1.7+.7);
  const side=orbit*(charging?.29:1)+surge*r.sign*44;
  // Lift on a lateral jink, settle while gathering light. Ascend to follow a high pilot.
  const level=(lead?7.8:wide?6.7+(i%5)*4.4:10)+1.64*Math.sin(phase)+Math.min(22,p.y*.78);
  let vx=nx*radial+nz*side,vz=nz*radial-nx*side,vy=Math.max(-12,Math.min(13,(level-r.y)*2.1))+surge*12;
  if(column){vx=-nx*8;vz=-nz*8;vy=(9+i-r.y)*2}
  if(close){
   const approach=Math.max(-14,Math.min(5,(15-dist)*.75));
   vx=nx*approach+nz*side*.44;vz=nz*approach-nx*side*.44;
  }
  if(wide&&!lead&&!column&&!close){
   // Reopen lanes after converging or evading. Give the current attacker
   // and the front rank room to close without towing every escort inwards.
   const error=arcDelta(r.bearing-Math.atan2(x,z));
   const steer=Math.max(-18,Math.min(18,error*dist*.95));
   const drift=(steer+3.1*Math.sin(elapsed*.9+i*1.63))*(1-surge);
   vx+=nz*drift;vz-=nx*drift;
  }
  let course;
  if(u.role){
   course=flyRole(p,r,u,i,nx,nz,dist,elapsed,charging);
   vx=course.vx;vz=course.vz;vy=course.vy;
  }
  if(r.flyIn&&elapsed<r.flyIn&&!course?.run&&!disabled){
   // Incoming flight still has live, hittable geometry. Descend in echelons
   // and ease into the normal tactical AI with no near-camera alpha trick.
   const w=1-gaitEase(elapsed/r.flyIn);
   const pace=column?27:u.role===3?16:Math.min(26,15+dist*.067);
   vx-=w*(vx+nx*pace);vz-=w*(vz+nz*pace);
   vy-=w*(vy+(u.role===2?2:9));
  }
  const space=course?.run?0:u.role===3?21:wide?(column?13:close?13.5:19):close?10:17;
  for(let j=0;j<d.pilots.length;j++){
   const b=d.pilots[j];
   if(i===j||p.arena.units[j].dead)continue;
   const dx=r.x-b.x,dz=r.z-b.z;
   if(dx*dx+dz*dz>=space*space)continue;
   const gap=Math.hypot(dx,dz);
   if(gap<space){const f=(wide?1.45:1)*(space-gap)/Math.max(1,gap);vx+=dx*f;vz+=dz*f}
  }
  const origin=course?.run?{x:r.x,y:r.y,z:r.z}:null;
  const blend=course?.run?1:1-Math.exp(-dt*(disabled?18:surge?25:5.7));
  const load=disabled?.032:charging?.47:1;
  r.vx+=(vx*load-r.vx)*blend;r.vz+=(vz*load-r.vz)*blend;r.vy+=(vy*load-r.vy)*blend;
  r.x=Math.max(-bound,Math.min(bound,r.x+r.vx*dt));r.z=Math.max(-depth,Math.min(depth,r.z+r.vz*dt));
  r.y=Math.max(5.6,Math.min(31,r.y+r.vy*dt));
  if(p.site&&r.y<15.4)flyPastSite(p,r);
  if(p.front)frontDrone(r,bound,p.district);
  if(origin)attackRole(p,dt,r,u,i,origin);
  r.bank+=((disabled?0:course?course.bank:.025*side+.045*Math.sin(phase))-r.bank)*(1-Math.exp(-dt*9));
  r.stage=disabled?'reel':charging?'charge':course?.run?'pass':surge?'evade':radial< -6?'close':radial>3?'retreat':'orbit';
  if(surge>0||u.role===1||p.mission&&t-r.entry<(r.flyIn||.69))r.tail.push({x:r.x,y:r.y,z:r.z,t});
  while(r.tail.length&&t-r.tail[0].t>.34)r.tail.shift();
 }
}
function cockpitCenter(p){return {x:p.x,y:p.y+(p.slim?6.34:6.06),z:p.z}}
function duelSpark(p,kind,q,side=1){
 const d=p.duel;
 const e={kind,x:q.x,y:q.y,z:q.z,side,birth:p.time,id:++d.serial};
 d.events.push(e);
 return e;
}
// Cut only a lock that exists when a paid step starts. No protective timer,
// no change to the pilot's selected target and no bending back after a cancel.
function severGuidance(p){
 const d=p.duel;
 if(d.down>=0)return;
 d.stepSerial++;
 let n=0;
 for(const b of d.bolts)if(b.guided&&!b.end){
  b.guided=false;b.cut=p.time;n++;d.cutBolts++;
  duelSpark(p,'sever',b,b.side);
 }
 if(d.warning&&!d.warning.cut&&d.warning.kind!=='quake'){
  d.warning.cut=true;
  d.warning.aim=cockpitCenter(p);
  n++;
 }
 if(n){
  d.lastCut=p.time;d.cutCount++;
  duelSpark(p,'slip',cockpitCenter(p));
 }
}
function flarePair(p,w,muzzle){
 const d=p.duel,t=p.time,q=dronePoint(p,w.id),a=w.aim||cockpitCenter(p);
 const dx=a.x-q.x,dz=a.z-q.z,L=Math.hypot(dx,dz)||1;
 const nx=dz/L,nz=-dx/L;
 const duration=Math.max(.63,Math.min(1.26,.425+L*.0106));
 if(!muzzle){d.volleys++;d.lastLaunch=t}
 const heavy=w.role===3;
 for(const side of heavy?[-1,1,-.5,.5]:[-1,1]){
  const origin=muzzle?{...muzzle}:{x:q.x+nx*side*(heavy?7.6:2.3)+dx/L,y:q.y+(heavy?(Math.abs(side)===1?1.1:-1.5):.25),z:q.z+nz*side*(heavy?7.6:2.3)+dz/L};
  const arc=heavy?side*17:side*(w.echo?Math.min(12,6.6+L*.11):Math.min(8,3.4+L*.077));
  const rise=heavy?Math.abs(side)===1?7.8:-2:w.echo?(side>0?1.32:.55):(side>0?4.55:2.8);
  const b={...origin,origin,goal:{...a},side,nx,nz,arc,rise,birth:t,duration:duration+(heavy&&Math.abs(side)<1?.12:0),heavy,
   owner:w.id,guided:!w.cut,cut:w.cut?t:-10,end:0,path:[{...origin,t}],
   vx:(a.x-origin.x)/duration,vy:(a.y-origin.y)/duration,vz:(a.z-origin.z)/duration};
  // Derivative of the authored arc also covers a step on the very next tick.
  if(b.guided){
   b.vx=(a.x-origin.x+Math.PI*nx*arc)/b.duration;b.vz=(a.z-origin.z+Math.PI*nz*arc)/b.duration;b.vy=(a.y-origin.y+Math.PI*rise)/b.duration;
  }
  d.bolts.push(b);duelSpark(p,'cast',origin,side);
 }
}
// Two moving endpoints. A skim between ticks is still a hit, including after a step.
function flaredContact(a,b,c0,c1){
 const x=a.x-c0.x,y=(a.y-c0.y)*.57,z=a.z-c0.z;
 const dx=b.x-c1.x-x,dy=(b.y-c1.y)*.57-y,dz=b.z-c1.z-z;
 const f=dx*dx+dy*dy+dz*dz,g=x*dx+y*dy+z*dz,h=x*x+y*y+z*z-2.82**2;
 if(h<=0)return 0;
 const disc=g*g-f*h;
 if(disc<0||g>=0||f<1e-12)return -1;
 const k=(-g-Math.sqrt(disc))/f;
 return k>=0&&k<=1?k:-1;
}
function pilotImpact(p,q,amount,side,kind='volley',source=p.ace?.unit){
 const d=p.duel;
 if(d.down>=0)return;
 const before=d.shield,absorbed=Math.min(amount,before);
 d.shield=before-absorbed;d.hp=Math.max(0,d.hp-(amount-absorbed));
 d.regen=false;d.lastHit=p.time;d.contacts++;d.hitDir=side;
 if(before>0){
  // Capture both hits in the pilot's frame at contact, before the next turn or step.
  const e=duelSpark(p,'guard',q,side),yaw=bodyYaw(p),c=Math.cos(yaw),s=Math.sin(yaw);
  const x=q.x-p.x,z=q.z-p.z;
  e.anchor=[x*c-z*s,q.y-p.y,x*s+z*c];
  if(!d.shield)d.lastOff=p.time;
 }
 if(amount>absorbed){d.lastHull=p.time;duelSpark(p,'hull',q,side)}
 if(p.impact)impactContact(p,source,kind,before,side);
 if(!d.hp){d.down=p.time;d.warning=null;clearCharge(p.combat)}
}
function advanceFlares(p,dt,prev){
 const d=p.duel,t=p.time,a=cockpitCenter(p);
 for(const b of d.bolts){
  if(b.end)continue;
  const age=t-b.birth,u=age/b.duration,from={x:b.x,y:b.y,z:b.z};
  if(b.guided&&u<=1){
   const g=b.goal,dx=a.x-g.x,dy=a.y-g.y,dz=a.z-g.z;
   const k=Math.min(1,dt*24,dt*30/Math.max(.001,Math.hypot(dx,dy,dz)));
   g.x+=dx*k;g.z+=dz*k;g.y+=dy*k;
   const o=b.origin,arc=Math.sin(Math.PI*u);
   b.x=o.x+(g.x-o.x)*u+arc*b.arc*b.nx;
   b.y=o.y+(g.y-o.y)*u+arc*b.rise;
   b.z=o.z+(g.z-o.z)*u+arc*b.arc*b.nz;
   b.vx=(b.x-from.x)/dt;b.vy=(b.y-from.y)/dt;b.vz=(b.z-from.z)/dt;
  }else{
   b.guided=false;
   b.x+=b.vx*dt;b.y+=b.vy*dt;b.z+=b.vz*dt;
  }
  const contact=flaredContact(from,b,prev,a);
  const guard=p.front?frontRound(p,from,b,'cover',contact>=0?contact:1,.24):p.site&&siteRound(p,from,b,2,'cover',contact>=0?contact:1,.24);
  if(guard){
   b.x=guard.x;b.y=guard.y;b.z=guard.z;b.end=t;
   duelSpark(p,'floor',b,b.side);
  }else if(contact>=0&&d.down<0){
   for(const k of ['x','y','z'])b[k]=from[k]+(b[k]-from[k])*contact;
   pilotImpact(p,b,b.heavy?9:boltPower,b.side);b.end=t;
  }else if(b.y<=0||age>b.duration+.68||d.down>=0){
   if(b.y<=0)duelSpark(p,'floor',b,b.side);
   b.end=t;
  }
  b.path.push({x:b.x,y:b.y,z:b.z,t});
  while(b.path.length&&t-b.path[0].t>.24)b.path.shift();
 }
 d.bolts=d.bolts.filter(b=>!b.end||t-b.end<.24);
}
function resolveDuel(p,dt,prev){
 const d=p.duel,t=p.time;
 while(d.events.length&&t-d.events[0].birth>.84)d.events.shift();
 if(d.down<0&&d.shield<screenCap&&t-d.lastHit>=screenDelay){
  d.shield=Math.min(screenCap,d.shield+dt*screenRate);
  d.regen=d.shield<screenCap;
  if(!d.regen)d.lastFull=t;
 }
 if(p.cpu)return;
 advanceFlares(p,dt,prev);
 if(p.titan)return orreryResolve(p,prev);
 if(p.ace)return resolveAce(p,prev);
 if(d.down>=0)return;
 const w=d.warning;
 if(w){
  const u=p.arena.units[w.id];
  if(u.dead||u.until>t){
   d.warning=null;d.lastStop=t;d.stops++;d.next=t+1.32;
  }else if(t-w.birth>=(w.duration||cueSeconds)){
   if(p.mission?.flight)releaseThreat(p,w);else flarePair(p,w);
   d.warning=null;d.next=t+(p.mission?.flight?1.05:2.19);
  }
  return;
 }
 if(p.mission?.flight){assignThreat(p);return}
 if(t<d.next||p.arena.transfer>=0||d.lead<0)return;
 const id=d.lead,u=p.arena.units[id],r=d.pilots[id];
 if(!u.dead&&u.until<=t&&t-r.entry>.82&&r.stage!=='evade'&&kiteRange(p,id)<84){
  d.warning={id,birth:t,cut:false};d.lastCue=t;
 }
}
function pilotFlinch(p,pose){
 const d=p.duel,age=p.time-d.lastHit;
 if(age>.39&&d.down<0)return;
 const down=d.down>=0?gaitEase((p.time-d.down)/.55):0;
 const kick=Math.sin(21*age)*Math.exp(-age*9)*(d.lastHit===d.lastHull?1:.48);
 pose.pelvisAngles[0]+=9*kick-13*down;
 pose.pelvisAngles[2]+=5.2*d.hitDir*kick+4*down;
 pose.commands.pitch+=11*kick;
}
function duelInfo(p){
 const d=p.duel;
 if(!d)return null;
 return {hp:d.hp,shield:d.shield,regen:d.regen,down:d.down>=0,lead:d.lead,
  cue:d.warning?.id??-1,cutCue:!!d.warning?.cut,shots:d.volleys,hits:d.contacts,
  cuts:d.cutCount,deflected:d.cutBolts,cancels:d.stops,evades:d.evades,steps:d.stepSerial,
  rivals:d.pilots.map(r=>r.stage),bullets:d.bolts.filter(b=>!b.end).map(b=>({
   x:b.x,y:b.y,z:b.z,vx:b.vx,vy:b.vy,vz:b.vz,guided:b.guided,owner:b.owner}))};
}
function dodgeTape(n){
 return {attackHeld:n>=266&&n<482,side:n>=273&&n<289?1:0,evade:n===273,
  jump:n===285,forward:n>=424&&n<471?1:0,boost:n===424,boostHeld:n>=424&&n<471};
}
function guardTape(n){
 return {side:n>=646&&n<673?-1:0,evade:n===646};
}
