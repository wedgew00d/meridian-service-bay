// Flight plans belong to one pilot. Replays and retries run independent clocks.
// All sorties reuse the hull pool. SKYWAY keeps detached parts across sectors.
const formations=[
 // forward, starboard, altitude, HP
 [[48,0,8,15],[62,23,12,14],[65,-24,9,14]],
 [[78,-19,19,19],[90,8,23,18],[72,-43,13,17]],
 [[70,22,10,22],[83,46,17,20],[65,-12,24,22]]
];
// RIPTIDE. A shallow crescent, a line of three with escorts, and a close pack.
const rushFormations=[
 [[53,0,8,11],[57,-15,12,6],[57,15,12,6],[67,-29,9,6],[67,29,9,6],[77,5,16,9]],
 [[64,0,9,25],[83,1,10,13],[102,-1,11,13],[76,-19,15,6],[72,22,14,6],[89,-31,10,6]],
 [[19,0,7,7],[32,-12,8,7],[33,13,7,7],[48,-19,9,7],[49,19,9,7],[63,0,8,7]]
];
// SKYWAY / three encounters across a single, continuous rectangular deck.
// Stations B and C are actual destinations in metres. No position reset.
const skyStations=[{x:0,z:315},{x:-72,z:44},{x:68,z:-303}];
function skyFlight(index){
 const wave=[];
 if(index===1){
  // The column and its staggered outriders share the same physical space.
  for(let j=0;j<5;j++)wave.push([64+16*j,0,9+j, j?6:25]);
  wave.push([141,12,17,6]);
 }else{
  wave.push([index?51:57,0,9,8],[58,14,12,6],[58,-14,11,6],
   [69,27,8,6],[69,-27,9,6],[76,2,20,6]);
 }
 const groups=index===2?8:4;
 for(let g=1;g<groups;g++){
  const side=g%2?1:-1,k=(g-1)>>1;
  for(let i=0;i<6;i++){
   // Independent echelons spread across the horizon instead of hiding
   // behind the same silhouettes in a single file.
   const rear=g===groups-1;
   const x=rear?(i<3?-1:1)*(9+19*(i%3)):side*(35+29*k+15*(i%3)+5*(i>=3));
   const z=rear?123+9*(i%3)+(index===1?19:0):
    80+4*k+Math.floor(i/3)*27-7*(i%3)+(g%2?5:0);
   wave.push([z,x,7+((i*2+g)%5)*4+(k===1?3:0),i===5&&k===1?8:6]);
  }
 }
 return wave;
}
const skyFlights=[0,1,2].map(skyFlight);
function contactName(p,id){
 if(p.titan)return orreryNames[id];
 const type=p.mission?.flight&&!p.ace?wingRoles[p.arena.units[id]?.role]:'KITE';
 return p.mission?(type||'KITE')+' '+String(1+p.mission.offset+id).padStart(2,'0'):kiteNames[id];
}
function openMission(p,brief=true,impact=true,rush=false,wide=false,structures=true,mixed=false,ingress=false){
 rush=rush||wide;
 const waves=wide?skyFlights:rush?rushFormations:formations;
 p.bound=wide?320:arenaLimit;p.depth=wide?480:arenaLimit;
 p.x=0;p.z=wide?386:76;
 if(wide&&p.front){p.x=frontAxis;p.bound=p.depth=600}
 p.autoFocus=true;
 p.mission={wide,rush,ingress,waves,nav:null,lookUntil:0,press:0,cruise:0,distance:0,
  limit:wide?70:45,total:waves.reduce((n,g)=>n+g.length,0),offset:0,
  linkUntil:-1,linkStage:0,relays:0,pierced:0,spread:0,peak:0,
  phase:'sweep',brief,group:0,entry:0,deadline:0,opening:-1,
  kills:0,best:0,last:-10,chain:0,result:'',report:null,impact,gunNear:1};
 if(rush){
  const f=p.combat;
  for(const key of ['power','stops','flash','kicks'])
   while(f[key].length<kiteSlots.length)f[key].push(key==='stops'||key==='flash'?-10:0);
 }
 openDrill(p);openDuel(p);
 p.site=wide&&structures?serviceYard():null;
 if(wide)p.arena.scrap=[];
 if(wide&&mixed)p.mission.flight={destroyed:0,chained:0,shock:-10,burst:-10,fired:[0,0,0,0]};
 sendFormation(p,0);
}
// Try the pilot's sight line first. Near a side or corner, turn the entire
// formation to the closest free bearing rather than stacking hulls on a wall.
function arrival(p,pattern){
 const base=p.mission?.wide&&p.mission.nav?
  Math.atan2(p.mission.nav.x-p.x,p.mission.nav.z-p.z):p.camYaw;
 for(let n=0;n<=24;n++){
  const yaw=base+Math.ceil(n/2)*(n%2?-1:1)*Math.PI/12;
  const x=Math.sin(yaw),z=Math.cos(yaw);
  const points=pattern.map(([a,b,y])=>({x:p.x+x*a-z*b,z:p.z+z*a+x*b,y}));
  if(points.every(q=>Math.abs(q.x)<=p.bound-3&&Math.abs(q.z)<=(p.depth??p.bound)-3))return points;
 }
 // A very wide wing may not fit the open angle at a corner. Move it
 // inwards as one group to preserve spacing and the shooting lane.
 const x=(p.x>0?-1:1)*Math.SQRT1_2,z=(p.z>0?-1:1)*Math.SQRT1_2;
 const points=pattern.map(([a,b,y])=>({x:p.x+x*a-z*b,z:p.z+z*a+x*b,y}));
 const shift=(axis,limit)=>{
  const values=points.map(q=>q[axis]);
  return Math.max(3-limit-Math.min(...values),Math.min(0,limit-3-Math.max(...values)));
 };
 const dx=shift('x',p.bound),dz=shift('z',p.depth??p.bound);
 for(const q of points){q.x+=dx;q.z+=dz}
 return points;
}
function retireFormation(p){
 const a=p.arena,f=p.combat;
 // Carry only world-space breakup data across the slot reset. Its lifetime
 // is independent from the new wave's guidance and collision state.
 if(p.mission.rush&&!p.mission.wide)a.debris={at:p.time,parts:a.units.map(u=>u.dead)};
 // No live guidance or pending contact may inherit a recycled slot.
 for(const b of f.wings)if(!b.hit){b.retired=true;b.lost=dronePoint(p,b.target)}
 f.wingFollow=f.hipFollow=null;
 if(p.kit)p.kit.waistLock=-1;
 f.stops.fill(-10);f.flash.fill(-10);
 a.watch=a.transfer=-1;a.lastKill=-10;
 p.duel.warning=null;p.duel.lead=-1;
}
function sendFormation(p,index){
 const m=p.mission,a=p.arena,d=p.duel,t=p.time;
 if(index)retireFormation(p);
 m.phase=index?'reinforce':'sweep';m.entry=t;m.deadline=0;m.group=index;
 m.offset=m.kills;m.linkUntil=-1;
 const group=m.waves[index];
 // Offset every row by the same amount. A longer runway must not collapse
 // the B-sector column or make the wings converge in the centre.
 const lead=m.ingress?(m.wide?[98,108,116]:m.rush?[81,88,84]:[78,91,88])[index]:0;
 const push=Math.max(0,lead-Math.min(...group.map(q=>q[0])));
 const points=arrival(p,push?group.map(([a,b,y])=>[a+push,b,y]):group);
 m.nav=null;m.cruise=m.press=m.distance=0;
 a.units=group.map(([,,,cap])=>({...newKite(index),cap,hp:cap}));
 d.pilots=points.map((q,i)=>{
  const r=rivalState(i,t,index),v=Math.hypot(q.x-p.x,q.z-p.z);
  if(m.wide){
   // Each wing keeps its own approach bearing in the world. A lock change
   // turns the pilot without spinning the whole formation along with it.
   const lateral=group[i][1],rear=i>=group.length-6;
   const wing=Math.floor((i+6)/12);
   r.bearing=Math.atan2(q.x-p.x,q.z-p.z)-Math.sign(lateral)*
    (rear?.14:i<6?.04:.16+.105*wing);
   r.station=rear?89+5*(i%3):i<6?42+4*i:46+6*wing+19*(i%6>=3)+5*(i%3);
  }
  return Object.assign(r,q,{vx:36*(p.x-q.x)/v,vz:36*(p.z-q.z)/v,vy:index?-7:0});
 });
 d.next=t+(index?.85:1.37);
 if(m.flight)assignWing(p);
 if(m.ingress){
  m.arrivalRange=Infinity;
  for(const [i,r] of d.pilots.entries()){
   const x=r.x-p.x,z=r.z-p.z,h=Math.hypot(x,z);
   m.arrivalRange=Math.min(m.arrivalRange,h);
   const wing=i%6,height=8+wing*1.6+Math.floor(i/6)%3*3;
   r.y=Math.min(31,r.y+height);
   const speed=(a.units[i].role===3?13:21)+wing*1.22;
   r.vx=-x/h*speed;r.vz=-z/h*speed;r.vy=-4.8;
   r.flyIn=.66+wing*.061+(i>=6?.21:0);
  }
 }
 if(p.front)for(const r of d.pilots)frontDrone(r,p.bound,p.district);
 if(p.autoFocus){selectKite(p,0,!index);p.farPick=kiteRange(p)>92}
}
// Entry uses the same clock as movement. The visible flight precedes the
// duel; it cannot own a warning, a hit box, or an automatic lock.
const approachLead=2.14,brakeLead=.84;
function updateApproach(p,gap){
 const m=p.mission,t=p.time;
 if(gap>approachLead)return;
 const q=arrival(p,[[63,-12,18]])[0];
 const heading=Math.atan2(q.x-p.x,q.z-p.z);
 const h=m.approach??={yaw:heading,trail:[],touch:null,at:m.deadline-brakeLead};
 // Limit changes of arrival bearing near a fence while the player dashes.
 const delta=arcDelta(heading-h.yaw);
 h.yaw+=Math.max(-.024,Math.min(.024,delta));
 const sn=Math.sin(h.yaw),cs=Math.cos(h.yaw);
 const forward=(d,r,y)=>({x:p.x+sn*d-cs*r,z:p.z+cs*d+sn*r,y});
 const target=Math.abs(delta)<.024?q:forward(Math.hypot(63,12),0,18);
 target.x=Math.max(3-p.bound,Math.min(p.bound-3,target.x));
 const depth=p.depth??p.bound;
 target.z=Math.max(3-depth,Math.min(depth-3,target.z));
 h.target=target;
 const u=gaitSat((approachLead-gap)/(approachLead-brakeLead));
 const dive=1-u,depart=gaitEase((brakeLead-gap-.17)/(brakeLead-.17));
 const flare=gaitEase((u-.64)/.36);
 const pass=forward(28+145*dive*(1-.87*flare),3+110*dive*dive-12*dive,
   1.05+73*dive**1.6*(1-.9*flare)+p.y*.48*dive);
 const mix=(a,b)=>a+(b-a)*depart;
 h.x=mix(pass.x,target.x);h.y=mix(pass.y,target.y);h.z=mix(pass.z,target.z);
 h.bank=(1-flare)*.73-depart*(1-depart)*1.7;
 h.drive=1-flare;h.recoil=flare*(1-depart);
 h.facing=Math.atan2(p.x-h.x,p.z-h.z)+.28*(1-flare);
 h.age=t-h.at;
 if(!h.touch&&h.age>=0){
  h.touch={x:h.x,y:.4,z:h.z};
  if(p.front)districtBlast(p,h.touch,24,34,'arrival');
  if(p.site)siteShock(p,h.touch,14,'arrival');
 }
 if(!h.trail.length||t-h.trail.at(-1).time>=.015){
  h.trail.push({x:h.x,y:h.y+8.2,z:h.z,sn,cs,time:t,bank:h.bank});
  while(h.trail.length>32)h.trail.shift();
 }
}
function intercept(p){
 const m=p.mission,t=p.time,d=p.duel;
 retireFormation(p);
 m.phase='boss';m.opening=m.entry=t;m.deadline=0;
 p.arena.units=kiteNames.map(()=>newKite());
 // The player keeps position, EN, shield recharge, hull damage and inputs.
 // The opponent starts its own decision timers relative to the intrusion.
 openRival(p,m.impact,true);
 const a=p.ace,e=a.unit,plan=e.cpu.plan,q=m.approach?.target??arrival(p,[[63,-12,18]])[0];
 e.site=p.site;e.front=p.front;e.district=p.district;
 Object.assign(e,q,{air:true,vy:-5,arc:'coast'});
 selectKite(e,0,true);
 e.vx=Math.sin(e.yaw)*28;e.vz=Math.cos(e.yaw)*28;
 e.pose=rangePose(e,0,0);
 a.ready=t+.36;a.nextMove=t+1.98;d.next=t+1.12;
 plan.since=plan.seen=t;plan.nextPass=t+1.35;
 a.slow=m.slow;
 if(p.autoFocus){selectKite(p,0);p.farPick=false}
}
function missionReport(p){
 const m=p.mission,d=p.duel,win=m.result==='win';
 const time=m.end,health=Math.ceil(d.hp),cuts=d.cutCount;
 const merits=+(time<=m.limit)+ +(health>=90)+ +(cuts>=2);
 return {time,rank:win?['C','B','A','S'][merits]:'—',health,cuts,kills:m.kills,best:m.best,win};
}
function missionTick(p){
 if(p.titan)return orreryTick(p);
 const m=p.mission,a=p.arena,d=p.duel,t=p.time;
 if(m.wide){
  // A freely aimed shot needs a clear lane past the right arm. Slew only
  // the view, not the chassis or the aim. Auto handoffs keep the old camera.
  m.freeSight=slew(m.freeSight||0,p.focus<0&&!p.autoFocus&&!m.nav?1:0,rangeStep*2.35);
 }
 if(p.site){
  const list=p.site.events;
  while(list.length&&t-list[0].birth>5.2)list.shift();
 }
 if(m.flight)tickWing(p);
 if(a.debris&&t-a.debris.at>1.08)a.debris=null;
 if(a.scrap)while(a.scrap.length&&t-a.scrap[0].blast>21)a.scrap.shift();
 // Filter just the range-dependent shoulder offset, never the lock itself.
 // Keep its last value on a kill while the normal firing pose eases out.
 m.heavySight=slew(m.heavySight||0,!p.ace&&m.flight&&a.units[p.focus]?.role===3?1:0,rangeStep*3.4);
 if(p.focus>=0){
  const near=1-gaitEase((kiteRange(p)-48)/55);
  m.gunNear=slew(m.gunNear,near,rangeStep*4);
 }else{
  p.panBias*=Math.exp(-rangeStep*6);
  if(m.deadline||m.nav){
   p.nearFocus*=Math.exp(-rangeStep*4);
   p.aimPitch*=Math.exp(-rangeStep*3);
  }
 }
 if(!m.result&&(p.ace?.result||d.down>=0)){
  m.result=p.ace?.result||'loss';m.end=t;
  m.phase=m.result==='win'?'clear':'failed';
  d.warning=null;
 }
 if(m.result){
  if(t-m.end>=(p.ace?rivalResultDelay(p):1.05))m.report=missionReport(p);
  return;
 }
 if(p.ace)return;
 if(m.nav){
  m.distance=Math.hypot(m.nav.x-p.x,m.nav.z-p.z);
  if(m.distance<=66)sendFormation(p,m.group+1);
  return;
 }
 if(a.kills>m.kills){
  const n=a.kills-m.kills;
  m.chain=t-m.last<=(m.rush?3.15:2.45)?m.chain+n:n;
  m.best=Math.max(m.best,m.chain);
  m.kills=a.kills;m.last=t;
 }
 if(!m.deadline&&a.units.every(u=>u.dead)){
  // There will be no respawn in these slots. Stop watching the wreck now.
  // Only the next wave's arrival can acquire a target during this gap.
  a.watch=a.transfer=-1;
  const clear=Math.max(...a.units.map(u=>u.dead.blast));
  m.deadline=clear+(m.kills===m.total?2.65:m.rush?.94:1.27);
  m.entry=t;m.phase=m.kills===m.total?'alarm':'inbound';
  // Keep the breakup and its tail. Incoming warning ownership ends here.
  d.warning=null;
 }
 if(m.phase==='alarm')updateApproach(p,m.deadline-t);
 if(m.deadline&&t>=m.deadline){
  if(m.phase==='alarm')intercept(p);
  else if(m.wide){
   m.phase='transit';m.entry=t;m.nav=(p.front?frontStations:skyStations)[m.group+1];
   m.distance=m.startDistance=Math.hypot(m.nav.x-p.x,m.nav.z-p.z);
   m.deadline=0;m.lookUntil=0;
  }else sendFormation(p,m.group+1);
 }
}
// A demo issues ordinary pilot commands only, and can be taken over mid-flight.
function missionInput(p){
 if(p.titan)return eclipseInput(p);
 const m=p.mission,d=p.duel,w=d.warning;
 if(m.result)return {};
 if(m.nav){
  const yaw=Math.atan2(m.nav.x-p.x,m.nav.z-p.z);
  return {forward:Math.abs(arcDelta(yaw-p.yaw))<.5?1:0};
 }
 if(m.deadline&&m.wide)return {};
 if(m.deadline)return m.rush&&!m.group?{attackHeld:true}:{};
 const n=Math.round((p.time-m.entry)/rangeStep);
 const evade=w&&!w.cut&&p.time-w.birth>(w.duration||cueSeconds)-.21;
 if(p.ace){
  return {attackHeld:n%291<245,evade,stepSide:d.cutCount%2?1:-1};
 }
 if(m.wide){
  const held=m.group===1?n<187||n>=284:n>24;
  const opening=m.flight&&!m.group&&d.cutCount===0;
  return {attackHeld:held,evade,stepSide:opening?-1:d.cutCount%2?-1:1,stepForward:opening?1:0,
   side:n>255&&n<354?(m.group===1?1:-1):0,
   jump:n===308&&m.group===2,jumpHeld:m.group===2&&n>=308&&n<355};
 }
 if(m.rush){
  if(!m.group)return {attackHeld:n>29,evade,stepSide:1};
  if(m.group===1)return {attackHeld:n<175||n>280,evade:n>230&&evade,stepSide:-1};
  const tap=n>=26&&n<366&&(n-26)%58<10;
  return {attackHeld:tap||n>=380,evade:n>380&&evade,stepSide:1};
 }
 const jump=n===108&&m.group===1;
 return {attackHeld:n>28,evade,stepSide:m.group===1?-1:1,
  jump,jumpHeld:jump||m.group===1&&n>108&&n<149,
  side:n<114&&n>59?(m.group===1?-1:1):0};
}
function missionInfo(p){
 const m=p.mission;
 return m?{wide:m.wide,titan:p.titan?{state:p.titan.state,fired:p.titan.fired,broken:p.titan.broken,leaps:p.titan.jumped,parts:p.arena.units.map(u=>u.hp),warning:p.duel.warning?.kind}:null,arrivalRange:m.arrivalRange,formation:m.flight?wingInfo(p):null,structures:p.site?{broken:p.site.broken,towers:p.site.towers,rams:p.site.rams,
  contact:p.site.wallHits,cover:p.site.blocked,last:p.site.events.at(-1)?.kind}:null,depth:(p.depth??p.bound)*2,station:m.nav?m.group+1:m.group,
  distance:m.distance,cruise:m.cruise,
  incoming:m.phase==='alarm'&&m.approach?{x:m.approach.x,y:m.approach.y,z:m.approach.z,brake:m.approach.age}:null,
  live:p.ace?0:p.arena.units.filter(u=>!u.dead).length,
  wrecks:p.arena.scrap?.filter(d=>p.time>=d.blast&&p.time-d.blast<20).length||0,
  rush:m.rush,total:m.total,relays:m.relays,pierced:m.pierced,spread:m.spread,peak:m.peak,phase:m.brief?'brief':m.phase,group:m.group,kills:m.kills,best:m.best,
  report:m.report,opening:m.opening,entry:m.entry,next:m.deadline}:null;
}
