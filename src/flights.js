// SKYWAY / mixed squadrons. Slot indices remain stable for all 96 contacts.
// All times, including travelling overloads and collision checks, are in pilot seconds.
const wingRoles=['KITE','SWIFT','IRIS','WARDEN'];
function assignWing(p){
 const m=p.mission,g=m.group,a=p.arena,d=p.duel;
 const wing=m.flight;
 wing.packets=[];wing.rays=[];wing.leaders=[];wing.relink=-1;wing.cursor=0;
 const roster=[
  [[1,2,10,16],[5],[0]],
  [[7,8,13,14],[9,15],[4]],
  [[1,2,7,13,19,25,37,40],[5,10,16,43],[6,12]]
 ][g];
 for(const [id,u] of a.units.entries()){
  const r=d.pilots[id],role=roster.findIndex(ids=>ids.includes(id))+1;
  u.role=role;u.link=-1;
  if(!role)continue;
  u.cap=u.hp=role===3?[50,52,56][g]:role===2?10:6;
  r.bank=0;r.flank=(m.waves[g][id][1]>=0?1:-1);
  r.lastMove=-20;
  if(role===3){
   wing.leaders.push(id);
   r.y=g===1?13:11.4;r.station=50;
   r.vx*=.3;r.vz*=.3;r.vy=0;
  }else if(role===2){
   r.y=Math.min(30,22.5+id%4*2.1);r.station=82;
  }else r.y=6.8+(id%3)*1.32;
 }
 joinEscorts(p);
 d.next=p.time+[.52,1.18,.34][g];
}
// Links are persistent. Refill a free slot only at the next beat, never the
// instant a formation rotates. Two command hulls cannot claim the same escort.
function joinEscorts(p){
 const a=p.arena.units,ps=p.duel.pilots,f=p.mission.flight;
 f.relink=p.time+.42;
 for(const id of f.leaders){
  if(a[id].dead)continue;
  const q=ps[id],pool=[];
  for(let j=0;j<a.length;j++){
   const u=a[j],r=ps[j];
   if(u.dead||u.role||u.link!==-1&&u.link!==id)continue;
   const dist=Math.hypot(q.x-r.x,q.y-r.y,q.z-r.z);
   if(dist<=(u.link===id?60:46))pool.push({id:j,cost:dist-(u.link===id?60:0)});
   u.link=-1;
  }
  pool.sort((x,y)=>x.cost-y.cost);
  for(const e of pool.slice(0,4))a[e.id].link=id;
 }
}
function wardOpen(p,id){
 const u=p.arena.units[id],w=p.duel.warning;
 const ready=w?.id===id?gaitEase((p.time-w.birth)/.31):0;
 return Math.max(ready,gaitEase((u.until-p.time)/.35),gaitEase((p.duel.pilots[id].lastMove+1.53-p.time)/.4)*gaitEase((p.time-p.duel.pilots[id].lastMove)/.31));
}
function dischargeWing(p,id,at){
 const f=p.mission.flight,units=p.arena.units;
 f.destroyed++;f.burst=p.time;
 let n=0;
 for(let j=0;j<units.length;j++){
  const u=units[j];
  if(u.link!==id)continue;
  u.link=-1;
  if(u.dead)continue;
  const q=dronePoint(p,j),span=Math.hypot(at.x-q.x,at.y-q.y,at.z-q.z);
  f.packets.push({from:at,id:j,to:q,birth:p.time,travel:.16+Math.min(.22,span/210)+.076*n++,end:0});
 }
}
function tickWing(p){
 const m=p.mission,f=m.flight,t=p.time;
 if(p.ace||m.result||m.nav)return;
 if(t>=f.relink)joinEscorts(p);
 for(const b of f.packets){
  if(b.end)continue;
  const u=p.arena.units[b.id];
  if(!u.dead)b.to=dronePoint(p,b.id);
  if(t-b.birth<b.travel)continue;
  b.end=t;
  if(!u.dead){
   strikeKite(p,b.id,'overload',u.hp);
   f.shock=t;f.chained++;
  }
 }
 while(f.packets.length&&f.packets[0].end&&t-f.packets[0].end>.44)f.packets.shift();
 while(f.rays.length&&t-f.rays[0].birth>.44)f.rays.shift();
}
// Local drive in radial and tangent directions, before the common separation,
// airspace bounds, terrain clearance and stagger response.
function flyRole(p,r,u,id,nx,nz,dist,elapsed,charging){
 const t=p.time,h=p.y,role=u.role;
 let along,side,height;
 const error=arcDelta(r.bearing-Math.atan2(nx,nz)),steer=Math.min(14,Math.max(-14,error*dist));
 const s=r.flank,phase=elapsed*1.78+id*2.41;
 if(role===1){
  // A weaving pass, followed by a brief opening. The lead only commits
  // to the last seen position when its bright red cue completes.
  const v=r.pass;
  if(v&&t<v.end){
   const dy=(v.goal.y-r.y)*6;
   return {vx:v.dx*v.speed,vz:v.dz*v.speed,vy:Math.min(18,Math.max(-18,dy)),bank:s*.42,run:true};
  }
  if(v)r.pass=null;
  const chase=elapsed<1.15||Math.cos(phase*.44)>.34;
  along=Math.min(15,Math.max(-36,((chase?19:39)-dist)*1.65));
  side=steer*.51+s*(chase?19:10)*Math.cos(phase*.61);
  height=6.5+1.1*Math.sin(phase)+Math.min(8,h*.4);
 }else if(role===2){
  along=Math.max(-23,Math.min(15,(r.station-dist)*.86));
  side=steer*.36+Math.cos(phase*.47)*7.5;
  height=24+4.2*Math.cos(phase*.44)+Math.min(3,h*.14);
 }else{
  along=Math.min(6,Math.max(-19,(r.station-dist)*.68));
  side=steer*.37+Math.sin(phase*.38)*3.8;
  height=10.8+1.24*Math.cos(phase*.61)+Math.min(10,h*.46);
 }
 if(charging)side*=.13;
 return {vx:nx*along+nz*side,vz:nz*along-nx*side,vy:(height-r.y)*2.6,bank:side*(role===1?.031:.012)};
}
function attackRole(p,dt,r,u,id,prev){
 const b=r.pass;
 if(!b||p.time>b.end||b.hit||u.dead||u.until>p.time)return;
 const hit=flaredContact(prev,r,cockpitCenter(p),cockpitCenter(p));
 if(hit<0||p.front&&streetSight(p,r))return;
 b.hit=true;
 pilotImpact(p,r,16,r.flank);
}
function assignThreat(p){
 const m=p.mission,f=m.flight,d=p.duel,t=p.time;
 if(t<d.next||p.arena.transfer>=0||d.down>=0||m.deadline||m.nav||m.result)return;
 const order=[[3,1,2,0],[2,3,1,0],[1,3,2,0]][m.group];
 let pick=-1,score=Infinity;
 for(let i=0;i<d.pilots.length;i++){
  const r=d.pilots[i],u=p.arena.units[i],role=u.role;
  if(u.dead||u.until>t||t-r.lastMove<3||r.stage==='evade')continue;
  const x=r.x-p.x,z=r.z-p.z,dist=Math.hypot(x,z);
  if(dist>[89,72,142,125][role]||role===1&&Math.abs(r.y-p.y-6.34)>11)continue;
  const angle=Math.abs(arcDelta(Math.atan2(x,z)-p.yaw));
  const weight=dist*.38+angle*19+((4+order.indexOf(role)-f.cursor)%4)*38;
  if(weight<score){pick=i;score=weight}
 }
 if(pick<0)return;
 const role=p.arena.units[pick].role;
 f.cursor=(order.indexOf(role)+1)%4;
 d.warning={id:pick,birth:t,cut:false,role,kind:['pair','dash','iris','fan'][role],duration:[cueSeconds,.82,1.12,1.06][role]};
 d.pilots[pick].lastMove=t;d.lastCue=t;
}
function releaseThreat(p,w){
 const d=p.duel,t=p.time,r=d.pilots[w.id],f=p.mission.flight;
 const q=dronePoint(p,w.id),a=w.aim||cockpitCenter(p),x=a.x-q.x,z=a.z-q.z;
 const l=Math.max(.1,Math.hypot(x,z));
 f.fired[w.role]++;
 if(w.role===2){
  // IRIS fires along the same visible line as its cue, including after a step.
  const y=a.y-q.y,k=Math.min(185/l,y<0?q.y/-y:100);
  let end={x:q.x+k*x,y:q.y+k*y,z:q.z+k*z};
  const c=cockpitCenter(p),hit=flaredContact(q,end,c,c);
  const wall=p.front?frontRound(p,q,end,'cover',hit<0?1:hit,.35):p.site&&siteRound(p,q,end,8,'cover',hit<0?1:hit,.35);
  if(wall)end={x:wall.x,y:wall.y,z:wall.z};
  else if(hit>=0){
   end={x:q.x+hit*k*x,y:q.y+hit*k*y,z:q.z+hit*k*z};
   pilotImpact(p,end,24,r.flank);
  }
  f.rays.push({from:q,to:end,birth:t});
  duelSpark(p,'floor',end,r.flank);duelSpark(p,'cast',q,r.flank);
 }else if(w.role===1){
  const speed=Math.max(70,Math.min(117,2.1*l));
  r.pass={dx:x/l,dz:z/l,goal:a,end:t+(l+16)/speed,speed};
  duelSpark(p,'cast',q,r.flank);
 }else{
  flarePair(p,w);return;
 }
 d.lastLaunch=t;d.volleys++;
}
function wingInfo(p){
 const f=p.mission.flight;
 return {destroyed:f.destroyed,overloads:f.chained,fired:f.fired.slice(),cue:p.duel.warning?.kind,
  roles:p.ace?[]:p.arena.units.map(u=>u.dead?'':wingRoles[u.role]),
  links:p.ace?[]:p.arena.units.map(u=>u.link)};
}
