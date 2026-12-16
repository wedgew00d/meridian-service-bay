// Flight-deck training drones in world metres. The same clock drives the
// guidance, the meshes, the map and the recording, including during replay.
const kiteNames=['KITE 01','KITE 02','KITE 03'];
const kiteLights=6;
const kiteSlots=Array.from({length:48},(_,i)=>'KITE '+String(i+1).padStart(2,'0'));
function contactCount(p){return p.cruise?0:p.ace||p.cpu?1:p.arena?.units.length??kiteNames.length}
const arcDelta=a=>Math.atan2(Math.sin(a),Math.cos(a));
function kiteAt(id,t){
 if(id===0)return {x:0,z:9,y:7.6+.68*Math.sin(1.61*t),bank:.06*Math.sin(t*1.75)};
 if(id===1)return {x:42+14*Math.sin(.55*t),z:-19+21*Math.cos(.55*t),y:9+3.7*Math.sin(.85*t+.61),bank:.24*Math.cos(.55*t)};
 return {x:-47-14*Math.cos(.68*t),z:-12+19*Math.sin(.51*t),y:10+4.4*Math.cos(.92*t),bank:-.26*Math.sin(.68*t)};
}
function kiteLive(p,id){return id>=0&&id<contactCount(p)&&!p.arena?.units[id].dead&&(!p.titan||id!==2||p.titan.broken===2)}
function kiteGuide(p,id){return p.cpu?p.cpu.mark:p.arena?drillPoint(p,id,p.time):kiteAt(id,p.time)}
function nextKite(p,id){
 for(let n=1;n<=contactCount(p);n++){
  const i=(id+n)%contactCount(p);
  if(kiteLive(p,i))return i;
 }
 return -1;
}
function kiteRange(p,id=p.focus){
 const a=kiteGuide(p,id);
 return Math.hypot(a.x-p.x,a.z-p.z);
}
// One-click acquisition uses the same horizontal range as the HUD.
// Explicit input can reach contacts behind the player or beyond auto range.
function nearestKite(p){
 let best=-1,min=Infinity;
 for(let id=0;id<contactCount(p);id++){
  if(!kiteLive(p,id))continue;
  const distance=kiteRange(p,id);
  if(distance<min){best=id;min=distance}
 }
 return best;
}
function selectKite(p,id,snap=false){
 if(id>=0&&!kiteLive(p,id))return;
 if(p.arena)p.arena.transfer=-1;
 // Let the pilot read a new contact before turning back into a long dash.
 if(id!==p.focus)p.faceHold=(id>=0&&!snap) ? .42 : 0;
 p.focus=id;p.steer=p.turn=0;
 if(!p.mission||snap)p.panBias=0;
 p.lostTime=p.searchTime=0;p.contact=-1;
 if(id<0)return;
 p.lastFocus=id;
 if(snap){
  const a=kiteGuide(p,id);
  p.yaw=p.camYaw=Math.atan2(a.x-p.x,a.z-p.z);
  p.lockMix=1;
 }
}
function trackKite(p,i,dt){
 const a=kiteGuide(p,p.focus),x=a.x-p.x,z=a.z-p.z;
 const d=Math.hypot(x,z),heading=d>.01?Math.atan2(x,z):p.yaw;
 const err=arcDelta(heading-p.yaw);
 if(p.faceHold>0&&Math.abs(err)>.18)p.faceHold=Math.max(p.faceHold,.19);
 // Shortest-arc acquisition even across the -PI / PI cut. Once caught up,
 // match bearing exactly so holding a lateral input has no radial leakage.
 const delta=slew(0,err,4.85*dt);
 p.yaw+=delta;p.turn=slew(p.turn,-delta/dt,dt*24);
 p.panBias=Math.max(-.115,Math.min(.13,p.panBias+p.steer*.42-(i.turn||0)*dt*.82));
 p.steer=0;p.panBias*=Math.exp(-dt*3);
 p.camYaw+=(p.yaw-p.camYaw)*(1-Math.exp(-dt*15));
 const height=Math.atan2(5.6+.94*p.y-a.y,Math.max(13,d));
 p.nearFocus+=(gaitEase((28-d)/15)-p.nearFocus)*(1-Math.exp(-dt*7));
 p.aimPitch+=(height-p.aimPitch)*(1-Math.exp(-dt*(6+5*gaitSat(Math.abs(p.vy)/24))));
 if(Math.abs(err)<.075){
  const c=Math.cos(delta),s=Math.sin(delta);
  const rotate=([x,z])=>[x*c+z*s,z*c-x*s];
  if(p.stepBuffer>0)p.nextStep=rotate(p.nextStep);
  if(p.jetBuffer>0)p.nextBoost=rotate(p.nextBoost);
  // Stepping, sliding and powered travel follow the local tangent. A
  // coasting jump retains its departure vector for a deliberate fly-by.
  if(!p.air||p.arc!=='coast'||p.boost>0||p.sustain){
   [p.vx,p.vz]=rotate([p.vx,p.vz]);
   if(p.stepOpen)p.stepDir=rotate(p.stepDir);
   if(p.quickAge<quickWindow)p.quickDir=rotate(p.quickDir);
   if(p.boost>0)p.boostDir=rotate(p.boostDir);
  }
 }
 return a;
}
function orbitClearance(p,a,dt){
 // Resolve the inward velocity only. Keep the tangential component at
 // close range. Never teleport the pilot when the lock is changed.
 const x=a.x-p.x,z=a.z-p.z,d=Math.hypot(x,z);
 const nx=d>.01?x/d:Math.sin(p.yaw),nz=d>.01?z/d:Math.cos(p.yaw);
 const rad=nx*p.vx+nz*p.vz,side=-nz*p.vx+nx*p.vz;
 const gap=p.combat?.blade?10:13;
 const limit=d<gap?-Math.min(14,(gap-d)*5):Math.sqrt(2*(p.combat?.blade?.relay?1440:p.combat?.blade?.heavy?1110:p.combat?.blade?566:88)*(d-gap));
 const inward=Math.min(rad,limit);
 // A straight Euler step follows a tangent and slowly spirals outside.
 // Correct the chord before integration. Do not bend coasting jumps.
 const correction=d>1&&(!p.air||p.arc!=='coast'||p.sustain)?side*side*dt/(2*d):0;
 // The chord belongs to displacement only. Feeding it back as velocity
 // would accumulate a radial component on every airborne tick.
 p.vx+=(inward-rad)*nx;p.vz+=(inward-rad)*nz;
 p.x+=nx*correction*dt;p.z+=nz*correction*dt;
}

// Order by bearing relative to the current target, not by drone number.
// Crossing the end of the visible set wraps to the other side of the pilot.
function kiteDirection(p,sign){
 const bearing=id=>{
  const a=kiteGuide(p,id);
  return Math.atan2(a.x-p.x,a.z-p.z);
 };
 const from=p.focus>=0?bearing(p.focus):p.yaw;
 let best=-1,angle=Infinity;
 for(let id=0;id<contactCount(p);id++){
  if(!kiteLive(p,id))continue;
  if(id===p.focus)continue;
  const delta=sign*arcDelta(from-bearing(id));
  const distance=delta<0?delta+2*Math.PI:delta;
  if(distance<angle){angle=distance;best=id}
 }
 return best<0?p.focus:best;
}
// Acquisition is intentionally sticky. Crossing a closer drone at speed
// cannot steal a valid lock. Use separate loss and reacquisition thresholds.
function assistKite(p,dt){
 if(p.arena?.transfer>=0||p.mission?.deadline)return;
 if(p.titan){if(p.focus<0&&!p.mission.result)selectKite(p,nearestKite(p));return}
 if(p.focus>=0){
  const far=kiteRange(p)>(p.mission?.wide?144:92);
  if(!far)p.farPick=false;
  if(p.farPick)return;
  p.lostTime=far?p.lostTime+dt:0;
  if(p.lostTime<.32)return;
 }
 let best=-1,score=Infinity;
 for(let id=0;id<contactCount(p);id++){
  if(!kiteLive(p,id))continue;
  const a=kiteGuide(p,id),dx=a.x-p.x,dz=a.z-p.z;
  const range=Math.hypot(dx,dz),angle=Math.abs(arcDelta(Math.atan2(dx,dz)-p.yaw));
  if(range>76||angle>.66)continue;
  const cost=angle+range*.006;
  if(cost<score){score=cost;best=id}
 }
 if(p.focus>=0){selectKite(p,best);return}
 if(p.contact!==best){p.contact=best;p.searchTime=0}
 if(best>=0&&(p.searchTime+=dt)>=.16)selectKite(p,best);
}
