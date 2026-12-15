// Sortie 01. Only the three current attackers need rigs. This state belongs
// to one pilot, not the scene, so replays and retries have separate clocks.
const formations=[
 // forward, starboard, altitude, HP
 [[48,0,8,15],[62,23,12,14],[65,-24,9,14]],
 [[78,-19,19,19],[90,8,23,18],[72,-43,13,17]],
 [[70,22,10,22],[83,46,17,20],[65,-12,24,22]]
];
const missionCount=formations.reduce((n,group)=>n+group.length,0);
function contactName(p,id){
 return p.mission?'KITE '+String(1+3*p.mission.group+id).padStart(2,'0'):kiteNames[id];
}
function openMission(p,brief=true,impact=true){
 p.bound=arenaLimit;
 p.x=0;p.z=76;p.autoFocus=true;
 p.mission={phase:'sweep',brief,group:0,entry:0,deadline:0,opening:-1,
  kills:0,best:0,last:-10,chain:0,result:'',report:null,impact,gunNear:1};
 openDrill(p);openDuel(p);sendFormation(p,0);
}
// Try the pilot's sight line first. Near a side or corner, turn the entire
// formation to the closest free bearing rather than stacking hulls on a wall.
function arrival(p,pattern){
 const base=p.camYaw;
 for(let n=0;n<=24;n++){
  const yaw=base+Math.ceil(n/2)*(n%2?-1:1)*Math.PI/12;
  const x=Math.sin(yaw),z=Math.cos(yaw);
  const points=pattern.map(([a,b,y])=>({x:p.x+x*a-z*b,z:p.z+z*a+x*b,y}));
  if(points.every(q=>Math.max(Math.abs(q.x),Math.abs(q.z))<=p.bound-3))return points;
 }
 // A near-corner player can have only a narrow sector open to a wide wave.
 const shrink=pattern.map(([a,b,y])=>[a*.8,b*.65,y]);
 const yaw=Math.atan2(-p.x,-p.z),x=Math.sin(yaw),z=Math.cos(yaw);
 return shrink.map(([a,b,y])=>({x:p.x+x*a-z*b,z:p.z+z*a+x*b,y}));
}
function retireFormation(p){
 const a=p.arena,f=p.combat;
 // No live guidance or pending contact may inherit a recycled slot.
 for(const b of f.wings)if(!b.hit){b.retired=true;b.lost=dronePoint(p,b.target)}
 f.wingFollow=f.hipFollow=null;
 f.stops.fill(-10);f.flash.fill(-10);
 a.watch=a.transfer=-1;a.lastKill=-10;
 p.duel.warning=null;p.duel.lead=-1;
}
function sendFormation(p,index){
 const m=p.mission,a=p.arena,d=p.duel,t=p.time;
 if(index)retireFormation(p);
 m.phase=index?'reinforce':'sweep';m.entry=t;m.deadline=0;m.group=index;
 const group=formations[index],points=arrival(p,group);
 a.units=group.map(([,,,cap])=>({...newKite(index),cap,hp:cap}));
 d.pilots=points.map((q,i)=>{
  const r=rivalState(i,t,index),v=Math.hypot(q.x-p.x,q.z-p.z);
  return Object.assign(r,q,{vx:36*(p.x-q.x)/v,vz:36*(p.z-q.z)/v,vy:index?-7:0});
 });
 d.next=t+(index?.85:1.37);
 if(p.autoFocus){selectKite(p,0,!index);p.farPick=kiteRange(p)>92}
}
function intercept(p){
 const m=p.mission,t=p.time,d=p.duel;
 retireFormation(p);
 m.phase='boss';m.opening=m.entry=t;m.deadline=0;
 p.arena.units=kiteNames.map(()=>newKite());
 // The player keeps position, EN, shield recharge, hull damage and inputs.
 // The opponent starts its own decision timers relative to the intrusion.
 openRival(p,m.impact,true);
 const a=p.ace,e=a.unit,plan=e.cpu.plan,q=arrival(p,[[63,-12,18]])[0];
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
 const merits=+(time<=45)+ +(health>=90)+ +(cuts>=2);
 return {time,rank:win?['C','B','A','S'][merits]:'—',health,cuts,kills:m.kills,best:m.best,win};
}
function missionTick(p){
 const m=p.mission,a=p.arena,d=p.duel,t=p.time;
 // Filter just the range-dependent shoulder offset, never the lock itself.
 // Keep its last value on a kill while the normal firing pose eases out.
 if(p.focus>=0){
  const near=1-gaitEase((kiteRange(p)-48)/55);
  m.gunNear=slew(m.gunNear,near,rangeStep*4);
 }else{
  p.panBias*=Math.exp(-rangeStep*6);
  if(m.deadline){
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
 if(a.kills>m.kills){
  const n=a.kills-m.kills;
  m.chain=t-m.last<=2.45?m.chain+n:n;
  m.best=Math.max(m.best,m.chain);
  m.kills=a.kills;m.last=t;
 }
 if(!m.deadline&&a.units.every(u=>u.dead)){
  // There will be no respawn in these slots. Stop watching the wreck now.
  // Only the next wave's arrival can acquire a target during this gap.
  a.watch=a.transfer=-1;
  const clear=Math.max(...a.units.map(u=>u.dead.blast));
  m.deadline=clear+(m.kills===missionCount?2.65:1.27);
  m.entry=t;m.phase=m.kills===missionCount?'alarm':'inbound';
  // Keep the breakup and its tail. Incoming warning ownership ends here.
  d.warning=null;
 }
 if(m.deadline&&t>=m.deadline){
  if(m.phase==='alarm')intercept(p);
  else sendFormation(p,m.group+1);
 }
}
// A demo issues ordinary pilot commands only, and can be taken over mid-flight.
function missionInput(p){
 const m=p.mission,d=p.duel,w=d.warning;
 if(m.deadline||m.result)return {};
 const n=Math.round((p.time-m.entry)/rangeStep);
 const evade=w&&!w.cut&&p.time-w.birth>(w.duration||cueSeconds)-.21;
 if(p.ace){
  return {attackHeld:n%291<245,evade,stepSide:d.cutCount%2?1:-1};
 }
 const jump=n===108&&m.group===1;
 return {attackHeld:n>28,evade,stepSide:m.group===1?-1:1,
  jump,jumpHeld:jump||m.group===1&&n>108&&n<149,
  side:n<114&&n>59?(m.group===1?-1:1):0};
}
function missionInfo(p){
 const m=p.mission;
 return m?{phase:m.brief?'brief':m.phase,group:m.group,kills:m.kills,best:m.best,
  report:m.report,opening:m.opening,entry:m.entry,next:m.deadline}:null;
}
