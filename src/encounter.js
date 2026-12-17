// Finite KITE drill. Everything, including hand-off and debris, runs on the
// fixed flight clock. A pilot without an arena has the original training rules.
const kiteHP=72,kiteLimit=26,breakWindow=2.25,rebuildTime=5.6;
function newKite(life=0){
 return {hp:kiteHP,strain:0,broken:0,life,heat:0,lag:0,recoil:0,roll:0,nod:0,
  hit:-10,until:-10,guard:-10,dead:null,drift:null,contact:null,landed:-10};
}
function openDrill(p){
 p.arena={units:kiteNames.map(()=>newKite()),kills:0,breaks:0,transfer:-1,watch:-1,watchYaw:0,
  lastKill:-10,lastBreak:-10,lastCrash:-10,lastBlast:-10,events:[]};
}
// Compute a collision with the deck on the continuous arc, not the first
// frame below the ground. Same evaluation for aiming, impact and rendering.
function launchKite(p,id,q,kind,lethal){
 const x=q.x-p.x,z=q.z-p.z,len=Math.hypot(x,z)||1;
 const heavy=kind==='heavy',smash=kind==='smash',beam=kind==='beam';
 const speed=heavy?34:smash?26:beam?15:6.8;
 const vy=heavy?4.3:smash?-5.8:beam?-2.7:2.1;
 const g=lethal||smash||heavy?42:0;
 const floor=1.96;
 return {x:q.x,y:q.y,z:q.z,birth:p.time,dx:x/len,dz:z/len,speed,vy,g,floor,
  ground:g?(vy+Math.sqrt(vy*vy+2*g*Math.max(0,q.y-floor)))/g:Infinity,
  yaw:Math.atan2(-x,-z),bank:q.bank,kind,seed:(id+1)*151+p.arena.kills*53};
}
function throwPoint(d,t){
 const a=Math.max(0,t-d.birth),land=a-d.ground;
 const r=d.kind==='beam'?d.speed*Math.min(a,.62):
  d.speed*(1-Math.exp(-1.36*a))/1.36;
 const y=land<0?Math.max(d.floor,d.y+d.vy*a-.5*d.g*a*a):d.floor+Math.max(0,land*(7.35-21*land));
 return {x:d.x+d.dx*r,y,z:d.z+d.dz*r,bank:d.bank};
}
function drillPoint(p,id,t){
 if(p.titan)return rivalPoint(p,id,t);
 if(p.ace)return id===0?rivalCentre(p,t):kiteAt(id,t);
 const u=p.arena.units[id];
 if(u.dead)return throwPoint(u.dead,Math.min(t,u.dead.blast));
 const a=p.duel?rivalPoint(p,id,t):kiteAt(id,(p.time<u.until?t:kiteClock(p,id,t))-u.lag);
 const fall=gaitEase((t-u.guard)/.23)*gaitEase((u.until+.4-t)/.4);
 a.y-=Math.min(3.25,a.y-2.65)*fall;
 a.bank+=.41*fall*(id===1?-1:1);
 if(u.drift){
  const d=u.drift,age=t-d.birth;
  const b=throwPoint(d,t);
  // Follow through, bounce on a heavy cut, then ease back to the route.
  const w=1-gaitEase((age-(d.g?1.08:.62))/(d.g?1.48:1.13));
  a.x+=(b.x-a.x)*w;a.y+=(b.y-a.y)*w;a.z+=(b.z-a.z)*w;
  a.bank+=Math.sin(age*6)*w*.72;
 }
 return a;
}
function drillEvent(a,kind,t,id,q,seed){
 a.events.push({kind,birth:t,id,x:q.x,y:q.y,z:q.z,seed});
}
// Single contact path. HIT statistics still report base power; only the
// current life receives the reward for a heavy follow-up during BREAK.
function strikeKite(p,id,kind,power,side=1){
 if(p.titan)return strikeOrrery(p,id,kind,power);
 if(p.ace)return strikeRival(p,kind,power,side);
 const a=p.arena,u=a.units[id],t=p.time;
 if(u.dead)return;
 const q=dronePoint(p,id),fx=kind==='pulse',aux=kind==='link',beam=kind==='beam';
 const finisher=kind==='heavy'||kind==='smash',cut=finisher||kind==='cut';
 const broken=t<u.until;
 const open=u.role===3&&wardOpen(p,id)>.72;
 const damage=open?power*2:power+(broken&&(finisher||beam)?Math.round(power*.625):0);
 u.hp=Math.max(0,u.hp-damage);
 u.hit=t;u.contact=kind;
 u.recoil=fx?.045:aux?.106:beam?.29:finisher?.63:.38;
 u.roll=side*(cut?1.32:aux?.92:.62);u.nod=beam?1.1:cut&&side<0?-.85:.68;
 u.heat=Math.min(1,u.heat+(beam?.95:cut?.29:.027));
 if(!u.hp){
  const d=u.dead=launchKite(p,id,q,kind,true);
  if(u.role){
   d.role=u.role;d.open=u.role===3?wardOpen(p,id):0;
   if(u.role===3){d.speed*=.46;d.vy=3.9;d.g=26;d.ground=(d.vy+Math.sqrt(d.vy*d.vy+2*d.g*Math.max(0,q.y-d.floor)))/d.g}
  }
  d.blast=t+(finisher?d.ground+.047:beam?.37:.226);
  if(u.role===3)d.blast=t+.48;
  if(p.mission?.rush){
   // Queue only the visible breakup, never damage or control. Even when
   // six hulls go down on one tick the flash is a travelling beat.
   for(const other of a.units)if(other.dead&&other!==u)
    d.blast=Math.max(d.blast,other.dead.blast+.092);
   const m=p.mission;
   d.order=(t-m.last<=3.15?m.chain:0)+a.kills-m.kills+1;
   if(cut){
    p.mission.linkUntil=t+.82;
    p.mission.linkStage=(p.combat.blade?.stage||0)%3+1;
   }
  }
  if(a.scrap)a.scrap.push(d);
  d.yaw=Math.atan2(p.x-q.x,p.z-q.z);
  d.bank=q.bank+u.roll*.17;
  a.kills++;a.lastKill=t;a.victim=id;
  drillEvent(a,'finish',t,id,q,d.seed);
  // Don't select a new opponent in the middle of a finishing stroke.
  if(p.focus===id){
   selectKite(p,-1);
   if(p.autoFocus){
    a.transfer=p.mission?t+(p.mission.rush?(cut?.105:.075):finisher?.31:.135):d.blast+.41;
    // Short mission hand-offs keep the current bearing instead of orbiting debris.
    a.watch=p.mission?-1:id;
   }
   p.farPick=false;
  }
  const f=p.combat;
  if(f.wingFollow?.id===id&&!p.mission?.rush)f.wingFollow=null;
  if(f.hipFollow?.id===id)f.hipFollow=null;
  if(f.blade?.target===id&&(!cut||!p.mission?.rush))f.buffer=0;
  if(f.beam?.lock===id)f.beam.echo=false;
  return;
 }
 if(!broken){
  u.strain=Math.min(kiteLimit,u.strain+(cut?power*1.72:beam?26:power));
  if(u.strain>=kiteLimit){
   u.until=t+breakWindow;u.guard=t;u.broken++;
   a.lastBreak=t;a.breaks++;
   drillEvent(a,'break',t,id,q,id*167+a.breaks*33);
  }
 }
 if(finisher||beam){
  u.drift=launchKite(p,id,q,kind,false);
 }
}
function tickDrill(p,dt){
 const a=p.arena,t=p.time;
 for(let id=0;id<a.units.length;id++){
  const u=a.units[id],d=u.dead||u.drift;
  if(d){
   const impact=d.birth+d.ground;
   if(t>=impact&&(!u.dead||impact<=d.blast)&&!d.landed){
    d.landed=true;a.lastCrash=u.landed=t;
    drillEvent(a,'deck',impact,id,{...throwPoint(d,impact),y:.24},d.seed);
   }
  }
  if(u.dead){
   if(t>=d.blast&&!d.burst){
    d.burst=true;a.lastBlast=t;a.beat=d.order;
    const q=throwPoint(d,d.blast);
    drillEvent(a,'blast',d.blast,id,q,d.seed);
    a.events.at(-1).role=d.role;
    if(p.front)districtBlast(p,q,d.role===3?24:16,d.role===3?17:7,'wreck');
    if(p.site)siteShock(p,q,d.role===3?16:8.5,'wreck');
    if(d.role===3)dischargeWing(p,id,q);
   }
   if(!p.mission&&t>=d.blast+rebuildTime){
    a.units[id]=newKite(u.life+1);
    drillEvent(a,'return',t,id,kiteAt(id,t),d.seed);
    p.combat.stops[id]=p.combat.flash[id]=-10;
   }
   continue;
  }
  if(d&&t-d.birth>2.57)u.drift=null;
  if(t<u.until)u.lag+=dt*.92;
  else if(u.strain>=kiteLimit)u.strain=0;
  else if(t-u.hit>.84)u.strain=Math.max(0,u.strain-dt*9);
  u.heat=Math.max(0,u.heat-dt*(u.contact==='beam'?.63:.32));
 }
 while(a.events.length&&t-a.events[0].birth>(a.events[0].kind==='blast'?1.85:.75))a.events.shift();
 // During a side slide the pilot can travel another hull length while
 // the target is already out. Steer the view only, never the next input.
 let bearing=0;
 if(a.transfer>t&&a.watch>=0){
  const d=a.units[a.watch].dead;
  if(d){
   const q=throwPoint(d,Math.min(d.blast,t));
   const distance=Math.hypot(q.x-p.x,q.z-p.z);
   const delta=arcDelta(Math.atan2(q.x-p.x,q.z-p.z)-p.yaw);
   bearing=gaitEase((distance-6)/12)*Math.max(-.72,Math.min(.72,delta));
  }
 }
 a.watchYaw+=(bearing-a.watchYaw)*(1-Math.exp(-dt*14));
 if(a.transfer>=0&&t>=a.transfer){
  a.transfer=-1;
  if(!p.autoFocus||p.focus>=0)return;
  let best=-1,cost=Infinity;
  for(let j=0;j<a.units.length;j++){
   if(!kiteLive(p,j))continue;
   const q=drillPoint(p,j,t),range=Math.hypot(q.x-p.x,q.z-p.z);
   const angle=Math.abs(arcDelta(Math.atan2(q.x-p.x,q.z-p.z)-p.yaw));
   const relay=p.mission?.linkUntil>t&&range<=38&&Math.abs(q.y-p.y-7.6)<=9;
   // A lethal pair already on final approach makes a poor automatic
   // hand-off. Prefer another live hull. Explicit selection stays literal.
   let reserved=0;
   if(p.mission?.rush&&!relay)for(const b of p.combat.wings)
    if(!b.hit&&!b.retired&&!b.lost&&b.target===j&&b.birth+b.wait+b.flight<=t+.19)
     reserved+=wingPower(p,b);
   const role=a.units[j].role;
   const stalled=p.mission?.flight?.packets.some(b=>b.id===j&&!b.end);
   const score=range+(p.mission?.rush?33:24)*angle-(relay?42:0)
    +(stalled?200:0)-(role===3&&angle<.95?26:0)
    +(reserved>=a.units[j].hp?140:0)+(p.front&&streetSight(p,q)?400:0);
   if((range<110||p.mission)&&score<cost){best=j;cost=score}
  }
  if(best>=0){
   selectKite(p,best);p.farPick=kiteRange(p,best)>92;
  }else if(!p.mission&&!a.units.some(u=>!u.dead))a.transfer=t+.1;
 }
}
function drillInfo(p){
 const a=p.arena;
 if(!a)return null;
 return {kills:a.kills,breaks:a.breaks,transfer:a.transfer,units:a.units.map(u=>({
  hp:u.hp,strain:u.strain,window:u.dead?0:Math.max(0,u.until-p.time),life:u.life,
  state:u.dead?u.dead.burst?'out':'fall':p.time<u.until?'break':'live',hit:u.contact,
  blast:u.dead?.blast,ground:u.landed
 }))};
}
function breakTape(n){
 return {attackHeld:n>=12&&n<220,forward:n>=170&&n<211?1:0,
  boost:n===170,boostHeld:n>=170&&n<211,side:n>=387&&n<434?1:0,evade:n===387};
}
// Second replay holds its range and slides sideways through the beam.
function burnTape(n){
 return {attackHeld:n>=12&&n<247,side:n>=235&&n<266?-1:0,evade:n===235};
}
