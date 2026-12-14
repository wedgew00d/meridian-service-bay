// Flight-deck training drones in world metres. The same clock drives the
// guidance, the meshes, the map and the recording, including during replay.
const kiteNames=['KITE 01','KITE 02','KITE 03'];
const arcDelta=a=>Math.atan2(Math.sin(a),Math.cos(a));
function kiteAt(id,t){
 if(id===0)return {x:0,z:9,y:7.6+.68*Math.sin(1.61*t),bank:.06*Math.sin(t*1.75)};
 if(id===1)return {x:42+14*Math.sin(.55*t),z:-19+21*Math.cos(.55*t),y:9+3.7*Math.sin(.85*t+.61),bank:.24*Math.cos(.55*t)};
 return {x:-47-14*Math.cos(.68*t),z:-12+19*Math.sin(.51*t),y:10+4.4*Math.cos(.92*t),bank:-.26*Math.sin(.68*t)};
}
function kiteRange(p,id=p.focus){
 const a=kiteAt(id,p.time);
 return Math.hypot(a.x-p.x,a.z-p.z);
}
function selectKite(p,id,snap=false){
 p.focus=id;p.steer=p.turn=p.panBias=0;
 if(id<0)return;
 p.lastFocus=id;
 if(snap){
  const a=kiteAt(id,p.time);
  p.yaw=p.camYaw=Math.atan2(a.x-p.x,a.z-p.z);
  p.lockMix=1;
 }
}
function trackKite(p,i,dt){
 const a=kiteAt(p.focus,p.time),x=a.x-p.x,z=a.z-p.z;
 const d=Math.hypot(x,z),heading=d>.01?Math.atan2(x,z):p.yaw;
 const err=arcDelta(heading-p.yaw);
 // Shortest-arc acquisition even across the -PI / PI cut. Once caught up,
 // match bearing exactly so holding a lateral input has no radial leakage.
 const delta=slew(0,err,4.85*dt);
 p.yaw+=delta;p.turn=slew(p.turn,-delta/dt,dt*24);
 p.panBias=Math.max(-.115,Math.min(.13,p.panBias+p.steer*.42-(i.turn||0)*dt*.82));
 p.steer=0;p.panBias*=Math.exp(-dt*3);
 p.camYaw+=(p.yaw-p.camYaw)*(1-Math.exp(-dt*15));
 const height=Math.atan2(5.6+.86*p.y-a.y,Math.max(16,d));
 p.nearFocus+=(gaitEase((28-d)/15)-p.nearFocus)*(1-Math.exp(-dt*7));
 p.aimPitch+=(height-p.aimPitch)*(1-Math.exp(-dt*6));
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
 const limit=d<13?-Math.min(14,(13-d)*5):Math.sqrt(2*88*(d-13));
 const inward=Math.min(rad,limit);
 // A straight Euler step follows a tangent and slowly spirals outside.
 // Correct the chord before integration. Do not bend coasting jumps.
 const correction=d>1&&(!p.air||p.arc!=='coast'||p.sustain)?side*side*dt/(2*d):0;
 // The chord belongs to displacement only. Feeding it back as velocity
 // would accumulate a radial component on every airborne tick.
 p.vx+=(inward-rad)*nx;p.vz+=(inward-rad)*nz;
 p.x+=nx*correction*dt;p.z+=nz*correction*dt;
}
