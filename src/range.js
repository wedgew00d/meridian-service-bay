// The camera looks along the nose. +strafe goes screen right, independent
// of facing. Positions, event origins and velocities are in metres.
const fieldLimit=104,rangeStep=1/120,ankleDepth=.071;
const radialClamp=(x,z,max=1)=>{const k=Math.min(1,max/(Math.hypot(x,z)||1));return [x*k,z*k]};
const slew=(a,b,d)=>a+Math.max(-d,Math.min(d,b-a));
function rangeState(scale=5.624){
 const p=pilotState(scale);
 Object.assign(p,{field:true,x:0,z:43,y:0,vx:0,vz:0,vy:0,yaw:Math.PI,turn:0,steer:0,
  fuel:1,refill:0,boost:0,boostDir:[0,-1],boostAge:5,jumpAge:4,
  pending:-1,air:false,lift:false,footprints:{},heelLift:{1:0,[-1]:0},swing:null,sway:0,
  bank:0,surge:0,camYaw:Math.PI,
  tiltCam:0,frontSpeed:0,rightSpeed:0,vent:0,glide:0,angular:0,braking:0,streak:0});
 for(const s of [-1,1])p.footprints[s]={x:-s*1.49,z:p.z-ankleDepth,yaw:p.yaw};
 p.pose=rangePose(p,0,0);return p;
}
// Particles never inherit a pose after emission. Radius, motion and alpha
// are functions of age and the original impulse, including after a cancel.
function vaporEvent(p,type,x,z,h,dx,dz,power){
 p.history.push({id:++p.sequence,type,x,z,h,dx,dz,power,birth:p.time,
   life:type===2?2.05:type===1?1.58:1.19});
}
function rangeEmit(p,type,force){
 const dx=type===2?0:p.vx/(Math.abs(p.v)||1),dz=type===2?0:p.vz/(Math.abs(p.v)||1);
 vaporEvent(p,type,p.x,p.z,type===2?0:p.y,-dx,-dz,force);
}
function rangeTick(p,i){
 const dt=rangeStep;
 p.time+=dt;p.footAge+=dt;p.land+=dt;p.jetCool-=dt;p.jumpBuffer-=dt;p.jetBuffer-=dt;
 p.refill-=dt;p.airJet+=dt;p.boostAge+=dt;p.jumpAge+=dt;p.smokeClock-=dt;
 p.history=p.history.filter(e=>p.time-e.birth<e.life);
 const yaw0=p.yaw;
 p.turn=slew(p.turn,(i.turn||0)*2.38,dt*19);
 p.yaw-=dt*p.turn;
 // Consume pointer rotation over fixed ticks. Keep some angular lag on the chase mount.
 const delta=Math.max(-.036,Math.min(.036,p.steer*(1-Math.exp(-dt*31))));
 p.yaw-=delta;p.steer-=delta;
 p.camYaw+=(p.yaw-p.camYaw)*(1-Math.exp(-dt*12));
 const si=Math.sin(p.yaw),co=Math.cos(p.yaw);
 const [side,fw]=radialClamp(i.side||0,i.forward||0);
 const dx=si*fw-co*side,dz=co*fw+si*side,m=Math.hypot(dx,dz);
 if(p.refill<=0&&!p.lift)p.fuel=Math.min(1,p.fuel+dt*(p.air?.117:.38));
 if(p.jumpBuffer>0&&!p.air&&p.pending<0&&p.land>.105){
  p.pending=p.boost>0?.049:.102;p.jumpBuffer=0;
 }
 if(p.pending>=0){
  p.pending-=dt;
  if(p.pending<=0){
   p.pending=-1;p.air=true;p.jumpAge=0;p.vy=11.9;p.airUsed=false;
   rangeEmit(p,2,.72);
  }
 }
 if(p.jetBuffer>0&&p.jetCool<=0&&p.fuel>=.213){
  p.jetBuffer=0;p.jetCool=.256;p.boost=.315;p.boostAge=0;p.fuel-=.213;p.refill=.43;
  p.boostDir=m>.08?[dx/m,dz/m]:[si,co];
  if(p.air){p.vy=Math.max(-2,p.vy*.66);p.airJet=0}
  rangeEmit(p,1,1);p.smokeClock=.063;
 }
 const quick=p.boost>0;
 const speed=(i.run?16:8.15)*m;
 let goalX=(m?dx/m:0)*speed,goalZ=(m?dz/m:0)*speed;
 if(quick){
  const [bx,bz]=p.boostDir;
  const bend=.33*gaitEase(p.boostAge/.31);
  goalX=bx*(29-7*bend)+dx*16*bend;goalZ=bz*(29-7*bend)+dz*16*bend;
 }
 let acceleration=quick?243:p.air?(m>.05?29:11):m>.05?59:44;
 const [ax,az]=radialClamp(goalX-p.vx,goalZ-p.vz,acceleration*dt);
 const v0=p.v;
 p.vx+=ax;p.vz+=az;
 // A soft fence kills only the normal component. Tangential speed survives.
 for(const axis of ['x','z']){
  const key='v'+axis;
  const safe=Math.sqrt(2*86*Math.max(0,fieldLimit-Math.sign(p[key])*p[axis]));
  p[key]=Math.sign(p[key])*Math.min(safe,Math.abs(p[key]));
  p[axis]=Math.max(-fieldLimit,Math.min(fieldLimit,p[axis]+p[key]*dt));
 }
 p.v=Math.hypot(p.vx,p.vz);
 p.rightSpeed=-co*p.vx+si*p.vz;p.frontSpeed=si*p.vx+co*p.vz;
 p.lift=!!(p.air&&i.jumpHeld&&p.jumpAge>.155&&p.fuel>.003);
 if(p.air){
  if(p.lift){p.fuel=Math.max(0,p.fuel-.33*dt);p.refill=.38}
  p.vy=Math.max(-19,Math.min(11.9,p.vy+(p.lift?1.35:-19.1)*dt));
  p.y+=p.vy*dt;
  if(p.y>=14){p.y=14;p.vy=0}
  if(p.y<=0&&p.vy<0){
   p.hit=Math.min(1.2,Math.abs(p.vy)/12);p.air=false;p.land=0;p.landings++;p.y=p.vy=0;
   rangeEmit(p,2,p.hit);
  }
 }
 p.boost=Math.max(0,p.boost-dt);
 p.run=slew(p.run,gaitSat((p.v-3.3)/5.4),dt*5);
 p.bank=slew(p.bank,Math.max(-1,Math.min(1,p.rightSpeed/13)),dt*6.7);
 p.surge=slew(p.surge,Math.max(-1,Math.min(1,p.frontSpeed/14)),dt*6.7);
 p.braking=slew(p.braking,!quick&&v0-p.v>.18?1:0,dt*10);
 p.vent=slew(p.vent,quick?1:p.lift?.74:p.air?.13:i.run&&m>.1?.47:Math.abs(p.rightSpeed)>2.64?.27:gaitSat((p.v-6)/12)*.49,dt*(quick?14:3.35));
 p.streak=slew(p.streak,quick?1:0,dt*4);
 const drift=Math.abs(p.rightSpeed)>2.64||Math.abs(p.yaw-yaw0)>dt*2.67;
 const skating=quick||p.v>10||i.run&&m>.1;
 p.glide=slew(p.glide,skating?1:drift?.38:0,dt*6.1);
 if(p.smokeClock<=0&&(quick||p.vent>.32||p.lift)){
  rangeEmit(p,0,quick?.96:p.lift?.61:.49);p.smokeClock=quick?.057:.116;
 }
 if(v0>9&&p.v<=9&&!p.air)rangeEmit(p,1,.48);
 p.pose=rangePose(p,dt,(p.yaw-yaw0)/(dt||1));
}
function rangePose(p,dt,omega){
 const k=p.scale,sn=Math.sin(p.yaw),cs=Math.cos(p.yaw);
 const gait=gaitSat(p.v/4),slide=p.glide||0,air=p.air;
 const lift=gaitEase(p.y/1.72),free=Math.max(lift,slide);
 const sink=p.hit*gaitSat(p.land/.132)*(2-gaitSat(p.land/.132))*(1-gaitEase((p.land-.13)/.43));
 const pre=p.pending>=0?1-p.pending/.108:1-gaitEase(p.jumpAge/.153);
 p.angular=slew(p.angular,Math.max(-1,Math.min(1,omega/3)),dt*8);
 const yawRate=p.angular;
 const strafe=p.bank,drive=p.surge;
 const feet=p.footprints;
 // Footfall prediction in world space. A turn can request a step even at rest.
 const desired=(s,horizon)=>{
  const a=p.yaw+horizon*omega,r=1.49*s;
  return {x:p.x+p.vx*horizon+r*Math.cos(a)+ankleDepth*Math.sin(a),z:p.z+p.vz*horizon-r*Math.sin(a)+ankleDepth*Math.cos(a),yaw:a};
 };
 const err=s=>{const q=desired(s,0),f=feet[s];return Math.hypot(q.x-f.x,q.z-f.z)+Math.abs(f.yaw-p.yaw)*1.37};
 if(air||slide>.04){
  p.swing=null;
  for(const s of [-1,1]){
   const target=desired(s,0),f=feet[s];
   const blend=gaitSat(free*1.22+.062);
   for(const k of ['x','z','yaw'])f[k]+=(target[k]-f[k])*blend;
  }
 }else if(!p.swing&&(p.v>.25||Math.abs(omega)>.11||Math.max(err(-1),err(1))>.132)){
  const s=err(p.last)>err(-p.last)+1.35?p.last:-p.last;
  p.swing={s,t:0,d:.288-.095*gait,from:{...feet[s]},to:desired(s,.26)};
 }
 let leg=0,pulse=0;
 if(p.swing){
  const u=p.swing,s=u.s;
  u.t+=dt;
  const t=gaitSat(u.t/u.d),aim=desired(s,u.d*(1.37-t)),w=gaitEase(t);
  for(const n of ['x','z','yaw']){
   u.to[n]+=(aim[n]-u.to[n])*Math.min(1,dt*23);
   feet[s][n]=u.from[n]+(u.to[n]-u.from[n])*w;
  }
  pulse=Math.sin(Math.PI*t)**2;leg=s;
  if(t>=1){
   p.last=s;p.swing=null;p.stepCount++;p.footAge=0;
   if(p.v>4)vaporEvent(p,0,feet[s].x,feet[s].z,0,0,0,.15);
  }
 }
 p.sway+=(leg*pulse*(1-free)-p.sway)*Math.min(1,dt*19);
 const wave=p.sway;
 const twist=7*wave+7*strafe+6*yawRate;
 const pitch=4+12*drive-7*p.braking+10*sink+6*pre;
 const cmd={waist:twist*1.5,pitch,lean:7*strafe-4*yawRate,neck:-twist*.77+7*yawRate,nod:2-.63*pitch};
 const targets={};
 for(const s of [-1,1]){
  cmd['shoulder'+s]=2-34*s*wave-13*drive+19*p.braking+12*s*strafe+lift*(18*s-4);
  cmd['spread'+s]=7+6*gait+12*lift+8*sink+Math.max(0,-10*s*strafe);
  cmd['elbow'+s]=25+15*gait-16*s*wave+12*lift+7*sink;
  cmd['twist'+s]=-8-9*gait;cmd['grip'+s]=44+32*gait+14*lift;
  cmd['roll'+s]=-8*s*strafe;cmd['wrist'+s]=-6+4*s*wave;
  const f=feet[s],x=f.x-p.x,z=f.z-p.z;
  const strideX=(cs*x-sn*z-1.49*s)/k,strideZ=(sn*x+cs*z-ankleDepth)/k;
  p.heelLift[s]=Math.max(s===leg?.131*pulse*(1-.67*sink):0,p.heelLift[s]-dt*2.6);
  const up=p.y/k+slide*.077+lift*(s<0?.136:.068)+p.heelLift[s];
  const step=strideZ+free*(s<0?.135:-.211)+s*strafe*.038*free;
  targets[s]={step,stepX:strideX,heading:f.yaw-p.yaw,lift:up,pitch:free*(s<0?2:16),
   stage:up>1e-8?'swing':'flat',anchorZ:step,nextZ:step};
 }
 // Shape the upper body response independently from the controls.
 if(p.pose?.commands&&dt){
  for(const key of Object.keys(cmd)){
   const prev=p.pose.commands[key];
   if(Number.isFinite(prev))cmd[key]=prev+(cmd[key]-prev)*(1-Math.exp(-dt*29));
  }
 }
 const hit=p.hit*Math.exp(-4.5*p.land);
 const boost={drive:p.vent,glide:0,brake:p.braking*.7,impact:hit,heat:Math.max(p.vent,hit),accel:0,wake:0,
  lateral:strafe,forward:drive};
 const jump={height:p.y,vy:p.vy,age:p.land,bank:strafe,wave:0,radius:0};
 return {commands:cmd,targets,offset:[-.082*p.sway-.044*strafe,
   p.y/k-.065-.016*gait-.061*pre-.105*sink+.027*slide+.003*Math.sin(2.2*p.time),-.032+.04*drive],
   pelvisAngles:[0,-twist*.52,-3*p.sway+4*strafe],walk:{jump,boost,travel:0,speed:p.v/k,dir:1,total:0,stepLength:0,inAir:air||slide>.01}};
}
function rangeAdvance(p,input,dt){
 if(input.jump)p.jumpBuffer=.26;
 if(input.boost)p.jetBuffer=.21;
 p.steer+=input.look||0;
 p.carry+=Math.max(0,dt);
 while(p.carry+1e-10>=rangeStep){rangeTick(p,input);p.carry-=rangeStep}
 return p.pose;
}
function rangeStatus(p){
 return p.boost>0?p.air?'dash':'boost':p.lift?'lift':p.air?p.vy>1?'rise':p.vy< -1?'fall':'apex':
  p.land<.28?'land':p.pending>=0?'launch':p.braking>.58?'brake':p.glide>.5?'glide':p.v>4?'run':p.v>.25?'walk':Math.abs(p.turn)>.2?'turn':'idle';
}
function rangeTape(i){
 return {forward:i<12?0:i<290?1:i<420?.63:0,side:i>=128&&i<252?1:i>=294&&i<405?-1:0,
  turn:i>104&&i<180?.53:i>=294&&i<377?-.61:0,run:i>59&&i<285,
  boost:i===95||i===151||i===306,jump:i===204,jumpHeld:i>=204&&i<282};
}
