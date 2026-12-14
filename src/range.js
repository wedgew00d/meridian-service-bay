// The camera looks along the nose. +strafe goes screen right, independent
// of facing. Positions, event origins and velocities are in metres.
const fieldLimit=104,rangeStep=1/120;
const hoverSpeed=12,fastHover=16,groundRecharge=1.65,airRecharge=.26;
const boostCost=.213,cruiseDrain=.285,cruiseSpeed=29;
const radialClamp=(x,z,max=1)=>{const k=Math.min(1,max/(Math.hypot(x,z)||1));return [x*k,z*k]};
const slew=(a,b,d)=>a+Math.max(-d,Math.min(d,b-a));
function rangeState(scale=5.624,focus=-1){
 const p=pilotState(scale);
 Object.assign(p,{field:true,focus:-1,lastFocus:0,lockMix:0,nearFocus:0,panBias:0,aimPitch:0,x:0,z:43,y:0,vx:0,vz:0,vy:0,yaw:Math.PI,turn:0,steer:0,
  fuel:1,refill:0,boost:0,linked:false,sustain:false,needsRelease:false,boostDir:[0,-1],boostAge:5,jumpAge:4,
  pending:-1,air:false,lift:false,
  bank:0,surge:0,camYaw:Math.PI,arc:'',carryJump:false,
  stepAge:4,stepOpen:false,stepBuffer:0,stepDir:[0,0],nextStep:[0,0],nextBoost:[0,0],
  impulseAge:4,kickX:0,kickZ:0,impulse:0,stopAge:4,stopPower:0,brace:0,
  followX:0,followZ:0,stepLean:0,floatPose:0,coastPose:0,
  tiltCam:0,frontSpeed:0,rightSpeed:0,vent:0,glide:0,angular:0,braking:0,streak:0});
 if(focus>=0)selectKite(p,focus,true);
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
// Step impulse and jump-cancel use separate windows. Direction belongs to
// the button edge, even if the stick has already returned to neutral.
const stepCost=.118,hopCost=.048,stepWindow=.296,stepThrust=.248;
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
function startStep(p){
 p.stepBuffer=p.jetBuffer=p.boost=0;p.stepAge=0;p.stepOpen=true;
 p.jetCool=.12;p.fuel-=stepCost;p.refill=.27;p.arc='';
 p.stepDir=p.nextStep;p.pending=-1;
 if(p.air)p.vy=Math.max(-2.7,p.vy*.38);
 kickFeedback(p,p.stepDir,.78);
}
function floatStep(p){
 const [ux,uz]=p.stepDir,ground=!p.air;
 const speed=Math.max(22,Math.min(26.8,p.vx*ux+p.vz*uz));
 p.vx=ux*speed;p.vz=uz*speed;
 p.stepOpen=false;p.jumpBuffer=0;p.air=true;p.jumpAge=0;
 p.arc='float';p.vy=8.15+Math.max(0,p.vy)*.34;p.airUsed=false;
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
 let next=v*Math.exp(-dt*(soft?.49:.43));
 if(dot<0)next=Math.max(0,next+dot*steer*dt*32);
 if(next<7.9&&m>.05)return [dx*8.15,dz*8.15,24];
 return [(nx*ca-nz*sa)*next,(nz*ca+nx*sa)*next,55];
}
function rangeTick(p,i){
 const dt=rangeStep;
 p.time+=dt;p.footAge+=dt;p.land+=dt;p.jetCool-=dt;p.jumpBuffer-=dt;p.jetBuffer-=dt;
 p.refill-=dt;p.airJet+=dt;p.boostAge+=dt;p.jumpAge+=dt;p.smokeClock-=dt;
 p.history=p.history.filter(e=>p.time-e.birth<e.life);
 const yaw0=p.yaw;
 p.lockMix=slew(p.lockMix,p.focus>=0?1:0,dt*2.9);
 const target=p.focus>=0?trackKite(p,i,dt):null;
 if(!target){
  p.turn=slew(p.turn,(i.turn||0)*2.38,dt*19);
  p.yaw-=dt*p.turn;
  // Consume pointer rotation over fixed ticks. Keep some angular lag on the chase mount.
  const delta=Math.max(-.036,Math.min(.036,p.steer*(1-Math.exp(-dt*31))));
  p.yaw-=delta;p.steer-=delta;
  p.camYaw+=(p.yaw-p.camYaw)*(1-Math.exp(-dt*12));
 }
 const si=Math.sin(p.yaw),co=Math.cos(p.yaw);
 const [side,fw]=radialClamp(i.side||0,i.forward||0);
 const dx=si*fw-co*side,dz=co*fw+si*side,m=Math.hypot(dx,dz);
 if(!i.boostHeld)p.linked=false;
 if(p.refill<=0&&!p.lift&&!p.linked)p.fuel=Math.min(1,p.fuel+dt*(p.air?airRecharge:groundRecharge));
 p.stepAge+=dt;p.stepBuffer-=dt;p.impulseAge+=dt;p.stopAge+=dt;
 if(p.stepAge>stepWindow)p.stepOpen=false;
 if(p.stepBuffer>0&&p.stepAge>=.245&&p.jetCool<.16&&p.fuel>=stepCost){
  startStep(p);
 }else if(p.jetBuffer>0&&p.jetCool<=0&&p.fuel>=boostCost){
  p.jetBuffer=0;p.jetCool=.256;p.boost=.315;p.boostAge=0;p.fuel-=boostCost;p.refill=.32;
  p.linked=!!i.boostHeld;
  p.boostDir=p.nextBoost;p.arc='';p.stepOpen=false;p.stepBuffer=0;
  if(p.air){p.vy=Math.max(-2,p.vy*.66);p.airJet=0}
  kickFeedback(p,p.boostDir,1);
 }
 // One ignition. A held button feeds the same jets without replaying
 // the launch, recoil, smoke burst or jump impulse. A step takes priority.
 if(p.fuel<=0)p.linked=false;
 p.sustain=p.linked&&p.boost<=0&&!p.stepOpen&&!(p.arc==='float'&&p.jumpAge<.235);
 if(p.sustain){
  p.fuel=Math.max(0,p.fuel-cruiseDrain*dt);
  p.refill=.16;
 }
 if(p.jumpBuffer>0&&p.stepOpen&&p.fuel>=hopCost){
  // Even a same-frame step + jump gets a few ticks of lateral push.
  if(p.stepAge>=.058)floatStep(p);
 }else if(p.jumpBuffer>0&&!p.air&&p.pending<0&&p.land>.105){
  p.carryJump=p.boost>0||p.sustain||p.v>=10.4;
  p.pending=p.carryJump?.052:.102;p.jumpBuffer=0;
 }
 if(p.pending>=0){
  p.pending-=dt;
  if(p.pending<=0){
   p.pending=-1;p.air=true;p.jumpAge=0;p.vy=11.9;p.airUsed=false;
   p.arc=p.carryJump?'coast':'';
   rangeEmit(p,2,.72);
  }
 }
 const quick=p.boost>0||p.sustain,step=p.stepOpen&&p.stepAge<stepThrust;
 const speed=i.run?fastHover:hoverSpeed;
 let goalX=dx*speed,goalZ=dz*speed;
 let acceleration=quick?243:p.air?(m>.05?29:11):m>.05?59:44;
 if(step){
  const pace=29.2-5.2*gaitEase((p.stepAge-.165)/.09);
  goalX=p.stepDir[0]*pace;goalZ=p.stepDir[1]*pace;
  acceleration=448;
 }else if(p.sustain){
  // Retain the last strafe angle at neutral. Turn with the pilot and
  // slew world velocity so a direction change has a finite braking arc.
  if(m>.08)p.boostDir=[dx/m,dz/m];
  else{
   const a=p.yaw-yaw0,c=Math.cos(a),s=Math.sin(a),[x,z]=p.boostDir;
   p.boostDir=[x*c+z*s,z*c-x*s];
  }
  goalX=p.boostDir[0]*cruiseSpeed;goalZ=p.boostDir[1]*cruiseSpeed;
  acceleration=112;
 }else if(quick){
  const [bx,bz]=p.boostDir;
  const bend=.33*gaitEase(p.boostAge/.31);
  goalX=bx*(29-7*bend)+dx*16*bend;goalZ=bz*(29-7*bend)+dz*16*bend;
 }else if(p.air&&p.arc){
  [goalX,goalZ,acceleration]=carryArc(p,dx,dz,m,dt);
 }else if(p.pending>0&&p.carryJump){
  goalX=p.vx;goalZ=p.vz;
 }else if(p.stepOpen&&!p.air){
  acceleration=65;
 }
 const [ax,az]=radialClamp(goalX-p.vx,goalZ-p.vz,acceleration*dt);
 const v0=p.v,oldX=p.vx,oldZ=p.vz;
 p.vx+=ax;p.vz+=az;
 if(target)orbitClearance(p,target,dt);
 // A soft fence kills only the normal component. Tangential speed survives.
 for(const axis of ['x','z']){
  const key='v'+axis;
  const safe=Math.sqrt(2*86*Math.max(0,fieldLimit-Math.sign(p[key])*p[axis]));
  p[key]=Math.sign(p[key])*Math.min(safe,Math.abs(p[key]));
  p[axis]=Math.max(-fieldLimit,Math.min(fieldLimit,p[axis]+p[key]*dt));
 }
 p.v=Math.hypot(p.vx,p.vz);
 p.rightSpeed=-co*p.vx+si*p.vz;p.frontSpeed=si*p.vx+co*p.vz;
 p.lift=!!(p.air&&i.jumpHeld&&p.jumpAge>(p.arc==='float'?.235:.155)&&p.fuel>.003);
 if(p.air){
  if(p.lift){p.fuel=Math.max(0,p.fuel-.33*dt);p.refill=.22}
  const gravity=p.arc==='float'?12.7+6*gaitEase((p.jumpAge-.56)/.38):19.1;
  p.vy=Math.max(-19,Math.min(11.9,p.vy+(p.lift?(p.arc==='float'?7.4:1.35):-gravity)*dt));
  p.y+=p.vy*dt;
  if(p.y>=14){p.y=14;p.vy=0}
  if(p.y<=0&&p.vy<0){
   p.hit=Math.min(1.2,Math.abs(p.vy)/12);p.air=false;p.land=0;p.landings++;p.y=p.vy=0;
   p.arc='';p.stepOpen=false;
   if(!quick)p.refill=Math.min(p.refill,.05);
   rangeEmit(p,2,p.hit);
  }
 }
 // Keep the HUD continuous at the fixed tick where the paid burst ends.
 if(p.fuel<=0)p.linked=p.sustain=false;
 if(p.boost>0&&p.boost<=dt&&p.linked)p.sustain=true;
 p.boost=Math.max(0,p.boost-dt);
 p.needsRelease=!!i.boostHeld&&!p.linked&&!p.boost&&p.jetBuffer<=0;
 p.run=slew(p.run,gaitSat((p.v-hoverSpeed)/(fastHover-hoverSpeed)),dt*6);
 p.bank=slew(p.bank,Math.max(-1,Math.min(1,p.rightSpeed/13)),dt*6.7);
 p.surge=slew(p.surge,Math.max(-1,Math.min(1,p.frontSpeed/14)),dt*6.7);
 const stopping=!quick&&!step&&!p.air&&v0-p.v>.18;
 p.braking=slew(p.braking,stopping?1:0,dt*10);
 if(stopping&&v0>10&&p.stopAge>.44){
  p.stopAge=0;p.stopPower=gaitSat(v0/23);
  vaporEvent(p,1,p.x,p.z,0,-oldX/v0,-oldZ/v0,.65*p.stopPower);
 }
 const damp=1-Math.exp(-dt*8);
 p.followX+=(p.vx-p.followX)*damp;p.followZ+=(p.vz-p.followZ)*damp;
 p.brace=p.stopPower*Math.sin(Math.PI*gaitSat(p.stopAge/.405))**2;
 p.stepLean=slew(p.stepLean,step?1:0,dt*10);
 p.floatPose=slew(p.floatPose,p.arc==='float'?1:0,dt*7);
 p.coastPose=slew(p.coastPose,p.arc==='coast'?1:0,dt*6);
 // Every ground translation is carried on the jets. While standing
 // still the pads settle together. No alternating foot contacts or taps.
 const moving=p.v>.001||Math.abs(p.yaw-yaw0)>1e-6;
 const thrust=moving?.245+.14*gaitSat(p.v/hoverSpeed)+.115*p.run:0;
 p.vent=slew(p.vent,step?.95:quick?1:p.lift?.74:p.air?.13:thrust,dt*(quick||step?16:3.35));
 p.streak=slew(p.streak,quick||step?1:0,dt*6);
 p.glide=slew(p.glide,quick||step||moving?1:0,dt*(moving?6.1:4.9));
 if(p.smokeClock<=0&&(quick||step||p.vent>.32||p.lift)){
  rangeEmit(p,0,step?.81:quick?.96:p.lift?.61:.23+.26*p.run);p.smokeClock=quick||step?.057:.116;
 }
 if(v0>13&&p.v<=13&&!p.air)rangeEmit(p,1,.48);
 p.pose=rangePose(p,dt,(p.yaw-yaw0)/(dt||1));
}
function rangePose(p,dt,omega){
 const k=p.scale;
 const gait=gaitSat(p.v/4),slide=p.glide||0,air=p.air;
 const lift=gaitEase(p.y/1.72),free=Math.max(lift,slide);
 const sink=p.hit*gaitSat(p.land/.132)*(2-gaitSat(p.land/.132))*(1-gaitEase((p.land-.13)/.43));
 const pre=p.arc==="float"?0:p.pending>=0?1-p.pending/.108:1-gaitEase(p.jumpAge/.153);
 p.angular=slew(p.angular,Math.max(-1,Math.min(1,omega/3)),dt*8);
 const yawRate=p.angular;
 const strafe=p.bank,drive=p.surge;
 const brace=p.brace,skid=p.stepLean,hover=p.floatPose,coast=p.coastPose;
 const twist=7*strafe+6*yawRate+4*skid*strafe;
 const pitch=4+12*drive-7*p.braking+10*sink+6*pre-4*brace+5*coast+4*skid-5*hover;
 const cmd={waist:twist*1.5,pitch,lean:(7+6*skid+3*hover)*strafe-4*yawRate,neck:-twist*.77+7*yawRate,nod:2-.63*pitch};
 const targets={};
 for(const s of [-1,1]){
  cmd['shoulder'+s]=2-13*drive+19*p.braking+12*s*strafe+lift*(18*s-4)+8*brace-9*coast+9*s*skid;
  cmd['spread'+s]=7+6*gait+12*lift+8*sink+5*hover+4*skid+Math.max(0,-10*s*strafe);
  cmd['elbow'+s]=25+15*gait+12*lift+7*sink;
  cmd['twist'+s]=-8-9*gait;cmd['grip'+s]=44+32*gait+14*lift;
  cmd['roll'+s]=-8*s*strafe;cmd['wrist'+s]=-6;
  const ride=slide*(.068+.009*p.run+.0025*Math.sin(p.time*4.6));
  const up=p.y/k+ride+lift*(s<0?.136+.043*hover:.068+.034*coast);
  const step=free*(s<0?.135+.038*hover:-.211-.036*coast)+s*strafe*.038*free;
  targets[s]={step,stepX:s*(skid*.072+brace*.039)*free,heading:0,lift:up,pitch:free*(s<0?2:16),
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
 return {commands:cmd,targets,offset:[-.044*strafe,
   p.y/k-.065-.016*gait-.061*pre-.105*sink+.042*slide-.047*brace-.048*skid+.003*Math.sin(2.2*p.time),-.032+.04*drive],
   pelvisAngles:[0,-twist*.52,4*strafe],walk:{jump,boost,travel:0,speed:p.v/k,dir:1,total:0,stepLength:0,inAir:air||slide>.01}};
}
function rangeAdvance(p,input,dt){
 if(input.focus!==undefined)selectKite(p,input.focus,input.snap);
 if(input.jump)p.jumpBuffer=.26;
 if(input.evade){
  p.stepBuffer=.128;
  p.nextStep=kick(p,input.stepSide??input.side??0,input.stepForward??input.forward??0);
 }
 if(input.boost){
  p.jetBuffer=.21;p.nextBoost=kick(p,input.boostSide??input.side??0,input.boostForward??input.forward??0);
 }
 p.steer+=input.look||0;
 p.carry+=Math.max(0,dt);
 while(p.carry+1e-10>=rangeStep){rangeTick(p,input);p.carry-=rangeStep}
 return p.pose;
}
function rangeStatus(p){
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
  side:i<142?1:i<245?-1:i<428?1:0,forward:i>=255&&i<290?.62:0,
  evade:i===36||i===142,boost:i===250,boostHeld:i>=250&&i<425,
  jump:i===55||i===158||i===352,jumpHeld:false
 };
}
