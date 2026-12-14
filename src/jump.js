// Root trajectory in metres. Only joint offsets and shoe articulation
// scale with the rig. The hover inserts a hold between two ballistic arcs.
const jumps=[
 {name:'前方跳躍',code:'LEAP',duration:4.8,metres:8.4,rise:.80,hold:0},
 {name:'垂直上昇',code:'ASCENT',duration:4.6,metres:0,rise:5/6,hold:0},
 {name:'滞空制御',code:'HOVER',duration:6,metres:3.2,rise:.75,hold:1.40}
];
for(const c of jumps){
 const off=.9,top=off+c.rise,apex=top+c.hold/2,ground=Math.round((off+2*c.rise+c.hold)*30)/30;
 const marks=[0,.17,.68,off,top],phases=['待機','予備圧縮','蹴り出し','上昇'];
 if(c.hold){marks.push(top+c.hold);phases.push('滞空制御')}
 marks.push(ground-.31,ground,ground+.2,ground+.53,c.duration);
 phases.push('降下','着地準備','衝撃吸収','反動','姿勢復帰');
 Object.assign(c,{off,ground,apex,marks,phases,air:ground-off,flights:[[off,ground]],strikes:[ground]});
}
function jumpPath(c,t,gain,scale=1){
 const {off,ground,apex,rise}=c;
 const age=t-ground,dt=t-off,inAir=dt>0&&age<0;
 const g=9.81*gain,max=g*rise*rise/2;
 const v=g*Math.max(0,rise-Math.max(0,Math.min(dt,-age)));
 const vy=inAir&&v>1e-7?(t<apex?v:-v):0;
 const height=inAir?Math.max(0,max-v*v/(2*g)):0;
 // A short acceleration ramp at the edges, constant horizontal drift in between.
 const u=gaitSat(dt/c.air),r=.22,w=Math.min(u,1-u)/r;
 const z=w>=1?Math.min(u,1-u)-r/2:r*w**3*(1-.5*w);
 const fraction=(u<.5?z:1-r-z)/(1-r);
 const travel=(fraction-.5)*c.metres/scale,total=c.metres/scale;
 const speed=total*(w>=1?1:w*w*(3-2*w))/(c.air*(1-r));
 return {age,dt,inAir,g,max,vy,height,travel,total,speed};
}
function jumpDrive(index,t,mode=2,gain=1,scale=5.624){
 const c=jumps[index-16],{off,ground,apex,rise,hold}=c,across=index===16;
 t=Math.max(0,Math.min(c.duration,t));
 const ease=(u,a,b)=>gaitEase((u-a)/(b-a)),pulse=(u,a,b,d,e)=>ease(u,a,b)*(1-ease(u,d,e));
 const {age,dt,inAir,g,max,vy,height,travel,total,speed}=jumpPath(c,t,gain,scale);
 const lift=u=>pulse(u,off-.26,off+.04,off+.25,off+.68);
 const sail=u=>pulse(u,off-.09,off+.44,ground-.49,ground+.04);
 const correct=u=>hold?pulse(u,off+.32,off+.74,ground-.70,ground-.19):0;
 const bank=u=>correct(u)*Math.sin(4*(u-apex));
 const coil=u=>pulse(u,.12,.68,.68,off+.07);
 const land=u=>pulse(u,ground-.03,ground+.20,ground+.24,ground+.94);
 const brace=u=>pulse(u,ground-.54,ground-.11,ground+.15,ground+.59);
 const recoil=u=>{const a=Math.max(0,u-ground-.18);return Math.sin(13*a)*Math.exp(-4*a)*(1-ease(a,.75,1.25))};
 const delay=[0,.52,1][mode],rib=t-.081*delay,arm=t-.128*delay,hand=t-.196*delay;
 const twist=(across?-13:-4)*sail(t)+bank(t)*10;
 const turn=(across?12:4)*sail(rib)-8*bank(rib);
 const pitch=3+13*coil(rib)+(across?10:1)*sail(rib)-6*brace(rib)+15*land(rib)+6*delay*recoil(rib);
 const commands={waist:turn-twist,lean:-4*sail(rib)+8*bank(rib),pitch,neck:-turn,nod:2-.76*pitch+5*delay*recoil(hand)};
 const targets={};
 for(const s of [-1,1]){
  commands['shoulder'+s]=1-23*coil(arm)+(across?22*s-6:3)*sail(arm)+22*brace(arm)+10*land(arm);
  commands['spread'+s]=6+5*coil(arm)+21*sail(arm)+10*s*bank(arm)+14*brace(arm);
  commands['elbow'+s]=25+18*coil(hand)+(across?17+15*s:7)*sail(hand)+18*land(hand)+9*delay*recoil(hand);
  commands['twist'+s]=-7-13*sail(hand);
  commands['wrist'+s]=-6+9*s*sail(hand)-10*brace(hand);
  commands['roll'+s]=s*(9*sail(hand)+7*brace(hand));
  commands['grip'+s]=44+43*coil(hand)+18*sail(hand)+31*land(hand);
  const tuck=pulse(t,off,off+.55,ground-.57,ground);
  const step=tuck*((across?(s<0?.195:-.245):-.071)+s*.091*bank(t));
  const pitch=10*pulse(t,off-.18,off,off+.14,off+.48)
    +(across?(s<0?2:21):12)*tuck-7*pulse(t,ground-.34,ground-.03,ground,ground+.14);
  const stage=inAir?'swing':dt>-.18&&dt<=0?'toe':age>=0&&age<.14?'heel':'flat';
  const fold=tuck*(across?(s<0?.169:.081):.077+s*.044*bank(t));
  targets[s]={stage,step,pitch,lift:height/scale+fold,anchorZ:travel+step,nextZ:total*.5};
 }
 // Match the takeoff and touchdown slopes of the arc with quadratic strut travel.
 const press=dt<0?g*rise*.11*ease(t,.12,.68)*(1-gaitSat((t-.68)/.22)**2):0;
 const sink=age>0?g*rise*.10*(1-(1-gaitSat(age/.20))**2)*(1-ease(age,.2,.94)):0;
 const catchJet=brace(t)*(hold?.82:across?.34:.59);
 const drive=lift(t)+correct(t)*(.52+.12*Math.cos((t-apex)*12));
 const impact=age<0?0:Math.exp(-age*4)*(1-ease(age,.72,1));
 const wave=age>=0?age:dt+.16;
 const wake=age>=0?gain*.86*(1-ease(age,.23,1.48)):.62*pulse(t,off-.16,off+.03,off+.22,off+.88);
 const radius=1.68+(age>=0?7.55:4.26)*(1-Math.exp(-Math.max(0,wave)*1.78));
 const jump={height,vy,max,age,radius,wave,bank:bank(t)};
 const boost={drive,brake:catchJet,glide:sail(t)*.62,impact,wake,heat:pulse(t,off-.32,off+.08,ground,ground+1.13),accel:0,distance:c.metres};
 return {commands,targets,offset:[.041*sail(t)-.062*bank(t),-.055+(height-press-sink)/scale-.021*recoil(t),-.032+.049*sail(t)-.049*land(t)],
  pelvisAngles:[0,twist,-3*sail(t)+5*bank(t)],walk:{travel,speed,dir:1,total,stepLength:total,inAir,boost,jump}};
}
