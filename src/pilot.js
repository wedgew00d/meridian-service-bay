// One travel axis in the bay, +Z is the nose. Motion commands use the same
// normalised frame as the lab, but planted shoes stay in world metres.
const pilotStep=1/120,pilotLimit=9.4;
function pilotState(scale=5.624){
 const z=-6.4;
 const p={scale,z,v:0,time:0,carry:0,act:'ground',age:0,land:8,dir:1,run:0,
  jumpBuffer:0,jetBuffer:0,jetCool:0,airJet:8,airUsed:false,brake:0,step:null,
  foot:{'-1':z,1:z},last:1,footAge:9,hit:0,lean:0,tilt:0,phase:0,look:0,
  stepCount:0,landings:0,from:null,history:[],sequence:0,smokeClock:0};
 p.pose=pilotGround(p);Object.assign(p.pose.walk,{travel:z/scale,speed:0,dir:1,total:2*pilotLimit/scale,stepLength:0});return p;
}
function pilotGround(p){
 const k=p.scale,{v,z,step,run}=p;
 const move=gaitSat(Math.abs(v)/2.8),w=Math.sin(p.phase),t=p.time;
 const impact=p.hit*Math.exp(-4*p.land),bounce=Math.sin(14*p.land)*impact;
 const sink=p.hit*Math.min(1,p.land/.2)*(2-Math.min(1,p.land/.2))*(1-gaitEase((p.land-.2)/.6));
 const turn=9*w*move,lean=p.lean;
 const pitch=4+lean*10+10*sink+2.8*bounce-.42*p.brake;
 const commands={pitch,waist:2*turn+.88*Math.sin(t*.91),lean:-3*w*move,neck:-turn+2.4*Math.sin(.87*t),nod:1.8-.64*pitch+1.7*bounce};
 const targets={};
 for(const s of [-1,1]){
  const swing=s*Math.sin(p.phase-.29)*move;
  commands['shoulder'+s]=2+(22+12*run)*swing+6*p.brake+10*sink;
  commands['spread'+s]=6+4*move+12*sink;
  commands['elbow'+s]=26+16*move+13*swing+9*bounce;
  commands['twist'+s]=-7-7*move;
  commands['wrist'+s]=-6-9*swing;
  commands['roll'+s]=3*swing;
  commands['grip'+s]=43+29*move+9*p.brake;
  let lift=0,pitch=0,anchor=p.foot[s],stage='flat';
  if(step&&s===step.s){
   const u=gaitSat(step.t/step.d),h=Math.sin(Math.PI*u);
   anchor+=(step.to-anchor)*gaitEase(u);
   lift=(.099+.061*run)*h*h*step.power*(1-.62*sink);
   pitch=(16-25*gaitEase((u-.31)/.53))*step.dir*h*h*step.power*(1-.78*sink);
   if(pitch<0)pitch*=.69;
   stage='swing';
  }
  targets[s]={step:(anchor-z)/k,anchorZ:anchor/k,nextZ:anchor/k,stage,pitch,lift};
 }
 const wave=p.land,boost={drive:0,brake:0,glide:0,heat:impact,impact,
  wake:p.hit*.88*(1-gaitEase((wave-.23)/1.23)),accel:0};
 const jump=p.hit&&wave<1.5?{height:0,vy:0,age:wave,bank:0,wave,radius:1.68+7.55*(1-Math.exp(-wave*1.78))}:null;
 return {commands,targets,pelvisAngles:[0,-turn,-2.7*w*move],
  offset:[p.tilt,-.066-.018*move-.025*run*(1-w*w)*move+.003*Math.sin(t*2.21)-(.77*sink+.094*bounce)/k,-.032+.013*lean],
  walk:{boost,jump,inAir:false}};
}
// Blend the intentions first. Resolve IK once from the combined targets,
// never blend two already-solved joint matrices.
function pilotBlend(a,b,w){
 if(w>=1)return b;
 const mix=(x,y)=>x+(y-x)*w;
 for(const key in b.commands)b.commands[key]=mix(a.commands[key],b.commands[key]);
 for(let i=0;i<3;i++){
  b.offset[i]=mix(a.offset[i],b.offset[i]);
  b.pelvisAngles[i]=mix(a.pelvisAngles[i],b.pelvisAngles[i]);
 }
 for(const s of [-1,1]){
  const from=a.targets[s],to=b.targets[s];
  for(const key of ['lift','pitch','step'])to[key]=mix(from[key],to[key]);
  if(to.lift>1e-7)to.stage='swing';
 }
 for(const key of ['drive','glide','heat','wake','impact','brake']){
  b.walk.boost[key]=mix(a.walk.boost[key],b.walk.boost[key]);
 }
 return b;
}
function pilotTick(p,input){
 const dt=pilotStep,k=p.scale,axis=Math.sign(input.axis||0);
 const approach=(x,y,d)=>x+Math.max(-d,Math.min(d,y-x));
 const launch=kind=>{
  p.from=p.pose;p.act=kind;p.age=0;p.dir=axis||Math.sign(p.v)||1;
  p.start=p.z;p.step=null;p.airUsed=false;p.airJet=8;
 };
 if(p.jumpBuffer>0&&(p.act==='boost'||(p.act==='ground'&&p.land>.18))){
  const kick=p.act==='boost';
  launch('jump');p.kick=kick;p.jumpBuffer=0;
 }
 if(p.jetBuffer>0){
  if(p.act==='ground'&&p.land>.17&&p.jetCool<=0){
   launch('boost');p.jetCool=1.29;p.jetBuffer=0;
  }else if(p.act==='jump'&&!p.airUsed&&p.age>.15&&p.age<1.51){
   p.airUsed=true;p.airJet=0;p.airDir=axis||p.dir;p.jetBuffer=0;
  }
 }
 for(const key of ['age','time','land','footAge','airJet'])p[key]+=dt;
 for(const key of ['jumpBuffer','jetBuffer','jetCool'])p[key]=Math.max(0,p[key]-dt);
 // The comparison lane uses a finite clip. Sustain its thrust pose
 // and let the original braking phase finish on release or at the fence.
 if(input.boostHeld&&p.act==='boost'&&p.age<=.54+dt&&pilotLimit-p.dir*p.z>2.85)
  p.age=Math.min(p.age,.54);
 if(input.boostHeld&&p.act==='jump'&&p.airUsed&&p.airJet<=.16+dt&&p.age<1.44)
  p.airJet=Math.min(p.airJet,.16);
 const a=p.age,fly=p.act==='jump',jet=p.act==='boost';
 const end=fly?1.81:1.04;
 const dash=fly&&p.airJet<.37;
 const desired=axis*(input.run?5.87:2.85);
 let goal=desired,accel=axis?11.3:15;
 if(jet){
  goal=p.dir*10.85*(1-gaitEase((a-.61)/.41))+desired*gaitEase((a-.61)/.41);
  accel=36;
 }else if(fly){
  goal=dash?9.4*p.airDir:axis?axis*(input.run?6.2:4.16):0;
  accel=dash?31:axis?7.3:5.1;
 }
 // Account for braking distance before either end of the test lane.
 const left=pilotLimit-p.z*Math.sign(goal);
 const target=Math.sign(goal)*Math.min(Math.abs(goal),Math.sqrt(Math.max(0,2*21*left)));
 const old=p.v;
 if(Math.abs(old)>Math.sqrt(Math.max(0,2*21*(pilotLimit-p.z*Math.sign(old))))-.08)accel=Math.max(accel,23);
 p.v=approach(old,target,accel*dt);
 p.z=Math.max(-pilotLimit,Math.min(pilotLimit,p.z+dt*(old+p.v)*.5));
 if(p.z*p.v>0&&Math.abs(p.z)>=pilotLimit-1e-7)p.v=0;
 p.run=approach(p.run,gaitSat((Math.abs(p.v)-2.82)/2.7),dt*4.2);
 p.brake=approach(p.brake,Math.abs(old)>Math.abs(p.v)+.01?1:0,dt*6);
 p.lean=approach(p.lean,p.v/6,dt*3.42);
 p.look+=dt*5*(p.v*.135-p.look);
 if((jet||fly)&&a>=end-1e-8){
  p.act='ground';p.land=0;p.hit=fly?1:.56;p.landings++;
  p.from=p.pose;p.foot[-1]=p.foot[1]=p.z;p.step=null;p.tilt=p.pose.offset[0];
 }
 let pose;
 if(p.act==='ground'){
  if(!p.step){
   const dist=s=>Math.abs(p.z-p.foot[s]);
   const next=dist(-p.last)>.014||Math.abs(p.v)>.1?-p.last:p.last;
   if(dist(next)>.014||Math.abs(p.v)>.1){
    const pace=Math.max(p.run,input.run&&axis?.59:0);
    p.step={t:0,s:next,dir:Math.sign(p.v||p.z-p.foot[next]),to:p.z,
     power:Math.min(1,.34+dist(next)/1.7+Math.abs(p.v)/3),d:axis||Math.abs(p.v)>.5?.52-.18*pace:.31};
   }
  }
  if(p.step){
   const f=p.step;f.t=Math.min(f.d,f.t+dt);
   const u=f.t/f.d;
   f.power=approach(f.power,gaitSat(.34+Math.abs(p.v)/3),dt*4);
   const aim=p.z+p.v*(f.d-f.t+f.d*.44);
   f.to+=Math.min(1,dt*19)*(Math.max(-pilotLimit,Math.min(pilotLimit,aim))-f.to);
   p.phase=(f.s===-1?0:Math.PI)+Math.PI*u-Math.PI/2;
   if(u>=1){
    p.foot[f.s]=f.to;p.footAge=0;p.last=f.s;p.stepCount++;p.step=null;
   }
  }
  const sway=p.step?-p.step.s*Math.sin(Math.PI*p.step.t/p.step.d)*.104*p.step.power:0;
  p.tilt+=(sway-p.tilt)*dt*13;
  pose=pilotGround(p);
  if(p.land<.31){
   // Let upper-body momentum settle while the feet acquire new anchors.
   const feet=pose.targets;
   pose.targets={...feet,'-1':{...feet[-1]},1:{...feet[1]}};
   const y=pose.offset[1],wash=pose.walk.boost;
   pose.walk.boost={...wash};
   pilotBlend(p.from,pose,gaitEase(p.land/.31));
   pose.targets=feet;pose.offset[1]=y;pose.walk.boost={...wash,drive:pose.walk.boost.drive,brake:pose.walk.boost.brake};
  }
 }else{
  pose=fly?jumpDrive(16,.69+a,2,1,k):boostDrive(13,.69+2.04*a,2,1,k);
  if(fly&&p.kick){
   const cover=1-gaitEase(a/.42);
   pose.offset[1]+=.125*cover;
   for(const s of [-1,1])pose.targets[s].lift+=.072*cover;
  }
  if(jet){
   const lift=.063*Math.sin(Math.PI*gaitSat(a/end))**2;
   for(const s of [-1,1]){
    const f=pose.targets[s];
    f.lift+=lift;f.step*=1-gaitEase((a-.81)/.23);f.pitch*=1-gaitEase((a-.87)/.17);
   }
   const seat=gaitEase((a-.81)/.23);
   pose.offset[1]=(pose.offset[1]+lift)*(1-seat)-.066*seat;
   for(const s of [-1,1])pose.targets[s].lift*=1-seat;
  }
  for(const s of [-1,1])pose.targets[s].step*=p.dir;
  if(fly){
   const boost=pose.walk.boost;
   const flash=gaitEase(p.airJet/.084)*(1-gaitEase((p.airJet-.19)/.27));
   boost.drive=Math.min(1,boost.drive+flash);boost.vector=p.airDir*flash||0;
   pose.commands.pitch+=6*flash;
  }else pose.walk.boost.reverseAxis=p.dir;
  const blend=gaitEase(a/(fly?.235:.205));
  pilotBlend(p.from,pose,blend);
  for(const s of [-1,1]){
   const f=pose.targets[s];
   const from=p.from.targets[s];
   f.step-=(p.z-p.start)/k*(1-gaitEase(a/(fly?.42:.29)));
   if(fly&&!p.kick){
    const pin=1-gaitEase((a-.21)/.30);
    f.step+=(from.step-(p.z-p.start)/k-f.step)*pin;
   }
   f.stage=f.lift>1e-10||jet||p.kick?'swing':f.pitch>0?'toe':f.pitch<0?'heel':'flat';
  }
  pose.walk.inAir=Math.min(pose.targets[-1].lift,pose.targets[1].lift)>1e-7;
 }
 for(const s of [-1,1]){
  const f=pose.targets[s];
  f.anchorZ=p.z/k+f.step;f.nextZ=f.anchorZ;
 }
 Object.assign(pose.walk,{travel:p.z/k,speed:p.v/k,dir:p.dir,total:2*pilotLimit/k,stepLength:0});
 p.pose=pose;
 const sn=Math.sin(.414),cs=Math.cos(.414),b=pose.walk.boost;
 p.history=p.history.filter(e=>p.time-e.birth<e.life);
 if(p.land===0)vaporEvent(p,2,sn*p.z,cs*p.z,0,0,0,p.hit);
 p.smokeClock-=dt;
 if(p.smokeClock<=0&&b?.drive>.12){
  const dir=dash?p.airDir:p.dir;
  vaporEvent(p,0,sn*p.z,cs*p.z,pose.walk.jump?.height||0,-sn*dir,-cs*dir,b.drive);
  p.smokeClock=.085;
 }
}
function pilotAdvance(p,input,dt){
 if(input.jump)p.jumpBuffer=.34;
 if(input.boost)p.jetBuffer=.21;
 p.carry+=Math.max(0,dt);
 while(p.carry+1e-10>=pilotStep){pilotTick(p,input);p.carry-=pilotStep}
 return p.pose;
}
function pilotStatus(p){
 if(p.act==='boost')return p.age<.69?'boost':'brake';
 if(p.act==='jump')return p.airJet<.4?'dash':p.age<.21?'launch':p.age<.94?'rise':p.age<1.1?'apex':'fall';
 if(p.land<.34)return 'land';
 if(Math.abs(p.z)>pilotLimit-.025&&Math.abs(p.v)<.08)return 'limit';
 if(Math.abs(p.v)<.05)return p.step?'brake':'idle';
 return p.brake>.68?'brake':Math.abs(p.v)>3.65?'run':'walk';
}
// Reference input tape for automated playback and the audio bounce.
function pilotTape(i){
 return {axis:i>=24&&i<216?1:i>=278&&i<300?-1:0,run:i>=100&&i<216,boost:i===160||i===278,jump:i===208};
}
