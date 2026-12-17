// Operation 04. ORRERY is one moving assembly. Both picking and impact tests
// use the same three local socket positions as the mechanical model.
const orreryNames=['SOL','LUNA','CORE'];
// The results screen freezes the simulation, including the wreck and the sea.
const orreryAftermath=3.92;
function openEclipse(p,brief=true,fracture=true){
 p.bound=320;p.depth=480;p.x=0;p.z=130;p.autoFocus=true;
 if(p.front)p.bound=p.depth=600;
 openDrill(p);openDuel(p);
 const a=p.arena,d=p.duel;
 a.scrap=[];
 p.mission={wide:true,rush:false,brief,phase:'siege',limit:42,total:2,entry:0,group:0,
  offset:0,kills:0,best:0,chain:0,last:-10,opening:0,linkUntil:-1,linkStage:0,relays:0,pierced:0,
  gunNear:0,spread:0,peak:0,distance:0,cruise:0,deadline:0,result:'',report:null};
 const h=p.titan={fracture,x:0,y:28,z:6,yaw:0,clock:0,broken:0,opened:-10,finish:-10,stage:0,
  next:1.18,turn:0,fallen:[null,null],waves:[],rays:[],blasts:[],fired:[0,0,0],jumped:0,
  gaze:Math.PI,lean:0,state:'wings',lastBolt:-10,lastWave:-10,lastRay:-10,hit:-10,peak:0};
 for(const [i,hp] of [147,147,255].entries())a.units[i].cap=a.units[i].hp=hp;
 placeOrrery(p,0);selectKite(p,0,true);
 d.lead=-1;
}
function orrerySocket(h,index){
 if(index===2)return {x:0,y:0,z:9.35};
 const s=index===0?-1:1,v=h.clock*.93+s;
 return {x:s*(26+1.45*Math.sin(v)),y:-5.6+3.55*Math.sin(v*1.34)+s*h.lean*3,z:8+3.22*Math.cos(v)};
}
function orreryWorld(h,u){
 const c=Math.cos(h.yaw),s=Math.sin(h.yaw);
 return {x:h.x+c*u.x+s*u.z,y:h.y+u.y,z:h.z+c*u.z-s*u.x};
}
function placeOrrery(p,dt){
 const h=p.titan,t=p.time,core=h.broken===2;
 if(h.finish>=0||p.mission.result)return;
 const intro=gaitEase(t/2.25),open=core?gaitEase((t-h.opened)/1.8):0;
 const x=p.x-h.x,z=p.z-h.z,dist=Math.max(.1,Math.hypot(x,z));
 // Keep a broadside while circling. Limit angular speed so neither wing
 // teleports through the pilot when crossing the nose.
 const delta=arcDelta(Math.atan2(x,z)-h.yaw),turn=slew(0,delta,dt*(core?1.21:.59));
 h.yaw+=turn;h.lean+=((turn/Math.max(dt,.001))-h.lean)*dt*3.5;
 const dock=core?55+16*Math.cos((t-h.opened)*.56):87+10*Math.sin(.51*t);
 const advance=Math.max(-6,Math.min(23,(dist-dock)*.52));
 const side=(core?10:6.8)*Math.sin(.56*t)*intro;
 h.x=Math.max(-242,Math.min(242,h.x+dt*(x*advance+z*side)/dist));
 h.z=Math.max(-388,Math.min(388,h.z+dt*(z*advance-x*side)/dist));
 h.clock=t;
 const slam=p.duel.warning?.kind==='quake'?gaitEase((t-p.duel.warning.birth)/1.05):gaitEase(1-(t-h.lastWave)/.7);
 h.y=25.5+15*(1-intro)+2.2*Math.sin(t*.95)-open*(7.1+2.7*Math.sin((t-h.opened)*.91))-slam*3.6;
 for(let id=0;id<3;id++){
  const u=p.arena.units[id],q=orreryWorld(h,orrerySocket(h,id)),r=p.duel.pilots[id];
  if(u.dead)continue;
  for(const k of ['x','y','z']){
   r['v'+k]=dt?(q[k]-r[k])/dt:0;
   r[k]=q[k];
  }
  r.bank=0;
 }
 const bearing=Math.atan2(h.x-p.x,h.z-p.z);
 h.gaze+=slew(0,arcDelta(bearing-h.gaze),dt*3.35);
}
function orreryClearance(p){
 const h=p.titan;
 if(h.finish>=0)return;
 const keep=(q,min)=>{
  const x=p.x-q.x,z=p.z-q.z,l=Math.hypot(x,z);
  if(l>=min)return;
  const dx=l>.001?x/l:Math.sin(h.yaw),dz=l>.001?z/l:Math.cos(h.yaw);
  const loss=Math.min(0,dx*p.vx+dz*p.vz);
  p.x=q.x+dx*min;p.z=q.z+dz*min;p.vx-=dx*loss;p.vz-=dz*loss;
 };
 keep(h,17);
 for(let i=0;i<3;i++)if(!p.arena.units[i].dead)keep(p.duel.pilots[i],i===2?9.6:10.3);
}
function orreryBurst(p,q,size){
 const a=p.arena,t=p.time;
 drillEvent(a,'blast',t,a.kills,q,87+Math.floor(t*91));
 const e=a.events.at(-1);e.size=size;
 if(size>6)e.role=3;
 a.lastBlast=t;
}
function strikeOrrery(p,id,kind,power){
 const h=p.titan,a=p.arena,u=a.units[id],t=p.time,d=p.duel,m=p.mission;
 if(!kiteLive(p,id)||m.result)return;
 const b=kind==='heavy'||kind==='cut'||kind==='smash';
 const amount=b?Math.ceil(power*1.45):power;
 u.hp=Math.max(0,u.hp-amount);u.hit=t;u.contact=kind;
 if(u.hp>0)return;
 const q=dronePoint(p,id);
 u.dead={...q,birth:t,blast:t,burst:true};
 a.kills++;a.victim=id;
 if(d.warning?.id===id){d.warning=null;d.stops++;d.lastStop=t;h.next=t+1.03}
 const stamp={...q,yaw:h.yaw,birth:t,id};
 if(id<2){
  if(p.front)districtBlast(p,stamp,54,33,'wreck');
  h.fallen[id]=stamp;
  h.broken++;m.kills=h.broken;m.last=t;
  orreryBurst(p,stamp,9.3);
  if(h.broken===2){
   h.opened=t;h.state='core';h.turn=0;h.next=t+1.44;m.phase='exposed';
   d.warning=null;d.lastStop=t;
  }
 }else{
  if(p.front)districtBlast(p,stamp,112,128,'wreck');
  h.finish=t;h.state='burst';m.result='win';m.phase='clear';m.end=t;
  d.warning=null;d.bolts=[];h.waves=[];h.rays=[];a.transfer=-1;
  orreryBurst(p,stamp,12);
 }
 if(p.focus===id){
  selectKite(p,-1);
  if(p.autoFocus&&id!==2)a.transfer=t+.27;
 }
}
function orreryTick(p){
 const h=p.titan,m=p.mission,t=p.time,a=p.arena,d=p.duel;
 if(!m.result&&d.down>=0){
  m.result='loss';m.end=t;m.phase='failed';d.warning=null;a.transfer=-1;
 }
 if(a.transfer>=0&&t>=a.transfer){
  a.transfer=-1;
  if(p.autoFocus&&p.focus<0)selectKite(p,nearestKite(p));
 }
 // A detached nacelle reaches the deck at its own ballistic impact time.
 for(const [i,f] of h.fallen.entries()){
  if(!f||f.landed)continue;
  if(p.sky){f.air=1.75;continue}
  f.air??=(4+Math.sqrt(16+80*Math.max(0,f.y-3)))/40;
  if(t-f.birth>=f.air){
   f.landed=true;
   orreryBurst(p,{...fallingPod(f,f.air),y:2},5.9);
  }
 }
 if(h.finish>=0){
  const elapsed=t-h.finish;
  while(h.stage<9&&elapsed>=[.16,.34,.55,.71,.87,1.04,1.24,1.51,2.07][h.stage]){
   const i=h.stage++,k=i%2?1:-1,v=[9,12,15,21,14,7,3,0,0][i];
   const q=orreryWorld(h,{x:k*v,y:i>=7?-h.y+6:4+9*Math.sin(i*2.55)-6*elapsed,z:5});
   q.y=p.sky&&i>=7?keelInFlight(h,elapsed):Math.max(1.2,q.y);
   orreryBurst(p,q,i===7?19:i===8?11:6+i*.68);
  }
 }
 while(a.events.length&&t-a.events[0].birth>4.95)a.events.shift();
 if(m.result&&t-m.end>=(m.result==='win'?orreryAftermath:1.31)){
  m.best=h.jumped;m.report=missionReport(p);
 }
}
// Clouds never hold a wreck. Use a single gravity clock for the hull,
// late detonations and fragment release poses, including on a replay seek.
function keelInFlight(h,t){return h.y-10*t*t}
function fallingPod(f,t){
 const s=f.id===0?-1:1,d=(1-Math.exp(-t*1.7))/1.7;
 return {x:f.x+d*(s*18*Math.cos(f.yaw)-12*Math.sin(f.yaw)),
 z:f.z+d*(-s*18*Math.sin(f.yaw)-12*Math.cos(f.yaw)),y:f.y+4*t-20*t*t};
}
function orreryResolve(p,prev){
 const t=p.time,h=p.titan,d=p.duel,w=d.warning;
 if(p.mission.result||d.down>=0)return;
 const c=cockpitCenter(p);
 for(const v of h.waves){
  const r=(t-v.birth)*v.speed,dist=Math.hypot(p.x-v.x,p.z-v.z);
  if(!v.hit&&dist-r<=2.7&&v.last>=-2.7){
   v.hit=true;
   if(p.y<4.3)pilotImpact(p,{x:p.x,y:2,z:p.z},34,1);
   else h.jumped++;
  }
  v.last=dist-r;
 }
 h.waves=h.waves.filter(v=>t-v.birth<3.8);
 h.rays=h.rays.filter(v=>t-v.birth<.79);
 if(!w){
  if(t<h.next)return;
  const core=h.broken===2;
  const turns=core?['quake','flare','ray','quake','ray']:['flare','ray','quake'];
  let kind,id;
  do{
   kind=turns[h.turn++%turns.length];id=core||kind==='quake'?2:kind==='flare'?0:1;
  }while(p.arena.units[id].dead);
  d.warning={birth:t,kind,id,cut:false,duration:kind==='quake'?1.3:kind==='ray'?(core?.98:1.25):1.13};
  d.lead=id;d.lastCue=t;return;
 }
 if(t-w.birth<w.duration)return;
 const a=w.aim||c,q=dronePoint(p,w.id),s=h.broken===2;
 if(w.kind==='quake'){
  h.fired[2]++;h.lastWave=t;
  h.waves.push({x:h.x,z:h.z,y:.65,birth:t,speed:s?72:62,last:Infinity,hit:false});
  duelSpark(p,'floor',{x:h.x,y:.4,z:h.z},1);
 }else if(w.kind==='ray'){
  h.fired[1]++;h.lastRay=t;
  const x=a.x-q.x,y=a.y-q.y,z=a.z-q.z,len=Math.max(1,Math.hypot(x,y,z));
  const width=s?[-1,0,1]:[0];
  let hit=false;
  for(const lane of width){
   const k=Math.min(230/len,y<0?(q.y-.15)/-y:999);
   const end={x:q.x+(x-lane*12*z/len)*k,y:q.y+y*k,z:q.z+(z+lane*12*x/len)*k};
   const contact=flaredContact(q,end,prev,c);
   const block=p.front&&frontRound(p,q,end,'cover',contact<0?1:contact,.74);
   if(block){end.x=block.x;end.y=block.y;end.z=block.z}
   else if(!hit&&contact>=0){pilotImpact(p,c,s?36:29,1);hit=true}
   h.rays.push({from:q,to:end,birth:t});
   duelSpark(p,'floor',end,1);
  }
 }else{
  h.fired[0]++;h.lastBolt=t;
  flarePair(p,{...w,role:3});
  if(s)flarePair(p,{...w,echo:true});
 }
 if(w.kind!=='flare'){d.volleys++;d.lastLaunch=t}
 h.next=t+(s?.87:1.21)+(w.kind==='quake'?.6:0);d.warning=null;
}
function eclipseInput(p){
 const t=p.time,h=p.titan,w=p.duel.warning;
 if(p.mission.result)return {};
 const n=Math.round(t*120),early=w&&w.kind!=='quake'&&!w.cut&&t-w.birth>w.duration-.238;
 const wave=h.waves.some(v=>!v.hit&&v.last/v.speed<.51&&v.last>0);
 const rise=wave||p.air&&p.vy>0&&p.y<8;
 const s=Math.floor(t/5)%2?1:-1;
 return {attackHeld:t>.63&&n%311<244,evade:!!early,stepSide:p.duel.cutCount%2?-1:1,
  jump:wave&&!p.air,jumpHeld:rise,side:t>2&&t<16?.49*s:0};
}
