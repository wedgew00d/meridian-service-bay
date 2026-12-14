// Velocity keys in seconds and relative speed. Integrating each cubic ramp
// gives the same path for interactive playback, scrubbing and offline capture.
const boosts=[
 {name:'前方噴射',code:'BOOST',duration:4.8,metres:15,keys:[[.76,0],[1.34,1],[1.99,1],[2.72,0]]},
 {name:'二段加速',code:'TWIN PULSE',duration:5.6,metres:17,keys:[[.74,0],[1.23,.61],[1.69,.48],[2.15,1],[2.65,1],[3.38,0]]},
 {name:'逆噴射停止',code:'REVERSE',duration:4.2,metres:11,keys:[[.70,0],[1.23,1],[1.85,1],[2.21,0]],hard:true}
];
for(const c of boosts){
 const {keys,duration}=c;
 const off=keys[0][0],end=keys.at(-1)[0],stop=keys.at(-2)[0];
 const area=keys.slice(1).reduce((n,[t,v],i)=>n+(t-keys[i][0])*(v+keys[i][1])*.5,0);
 const ground=end+.12;
 const marks=[0,.23,off-.17,off,keys[1][0]];
 const phases=['起動','圧縮','点火','加速','慣性移動'];
 if(keys.length>4){marks.push(keys[2][0],keys[3][0]);phases.push('再加速','慣性移動')}
 marks.push(stop,ground,ground+.18,ground+.59,duration);
 phases.push('逆噴射','右足接地','両足接地','姿勢復帰');
 Object.assign(c,{area,marks,phases,off,end,stop,ground,air:ground-off,flights:[[off,ground]],strikes:[ground,ground+.18].map(t=>Math.ceil(t*30-1e-8)/30)});
}
function boostPath(c,t,gain=1){
 let fraction=0,speed=0,accel=0;
 for(let i=1;i<c.keys.length;i++){
  const [a,v]=c.keys[i-1],[b,w]=c.keys[i],dt=b-a,u=gaitSat((t-a)/dt);
  fraction+=dt*(v*u+(w-v)*u**3*(1-.5*u));
  if(t>=a&&t<b){speed=v+(w-v)*u*u*(3-2*u);accel=(w-v)*6*u*(1-u)/dt}
 }
 const peak=c.metres*gain/c.area;
 return {z:peak*fraction-c.metres*gain*.5,speed:peak*speed,accel:peak*accel};
}
function boostDrive(index,t,mode=2,gain=1,scale=5.624){
 const c=boosts[index-13],{off,ground,end,stop,hard}=c;
 t=Math.min(c.duration,Math.max(0,t));
 const ease=(u,a,b)=>gaitEase((u-a)/(b-a));
 const pulse=(u,a,b,d,e)=>ease(u,a,b)*(1-ease(u,d,e));
 const path=boostPath(c,t,gain),travel=path.z/scale,total=c.metres*gain/scale;
 const flight=u=>pulse(u,off-.13,off+.35,end-.14,ground+.07);
 const thrust=u=>pulse(u,off-.22,off+.09,c.keys[1][0]-.15,c.keys[1][0]+.22)+
   (c.keys.length>4?pulse(u,c.keys[2][0]-.13,c.keys[2][0]+.06,c.keys[3][0]-.12,c.keys[3][0]+.22):0);
 const braking=u=>pulse(u,stop-.14,stop+.13,end-.04,ground+.23);
 const coil=u=>pulse(u,.06,off-.19,off-.16,off+.19);
 const hit=u=>pulse(u,ground-.06,ground+.17,ground+.22,ground+.89);
 const brake=braking(t),drive=thrust(t),glide=flight(t),impact=hit(t);
 const ring=u=>{const a=u-ground;return a<0?0:Math.sin(14*a)*Math.exp(-4.7*a)*(1-ease(a,.68,1.1))};
 const delay=[0,.53,1][mode],rib=t-.085*delay,arm=t-.138*delay,hand=t-.22*delay;
 const twist=-9*glide+6*brake,turn=7*flight(rib)-11*braking(rib);
 const pitch=3+8*coil(rib)+10*flight(rib)+6*thrust(rib)-(hard?21:17)*braking(rib)+7*hit(rib)+4*ring(rib)*delay;
 const commands={waist:turn-twist,lean:-4*flight(rib)+6*braking(rib),pitch,neck:-turn,nod:2-.74*pitch+3*ring(hand)};
 const targets={};
 for(const s of [-1,1]){
  commands['shoulder'+s]=1-(11+18*s)*flight(arm)-10*thrust(arm)+(hard?43:32)*braking(arm)+7*hit(arm);
  commands['elbow'+s]=25+(15-12*s)*flight(hand)+11*thrust(hand)-6*braking(hand)+8*ring(hand)*delay;
  commands['spread'+s]=6+7*flight(arm)+14*braking(arm)+4*coil(arm);
  commands['twist'+s]=-7-12*flight(hand);
  commands['wrist'+s]=-6+8*s*flight(hand)-8*braking(hand);
  commands['roll'+s]=6*s*braking(hand);
  commands['grip'+s]=44+42*flight(hand)+16*hit(hand);
  const down=ground+(s>0?.18:0),float=pulse(t,off,off+.48,down-.54,down);
  const angle=(s>0?23:9)*pulse(t,off-.16,off+.13,stop-.23,stop+.24)
    -(s<0?12:6)*pulse(t,stop-.12,Math.min(stop+.28,down-.1),down,down+.16);
  const step=(s>0?-.302:.118)*float-s*.105*float*brake;
  const lift=float*((s>0?.142:.087)+.02*drive);
  const stage=t<=off-.16||t>=down+.16?'flat':t<=off?'toe':t>=down?'heel':'swing';
  targets[s]={step,lift,stage,pitch:angle,anchorZ:travel+step,nextZ:total*.5};
 }
 const boost={drive,brake,glide,impact,accel:path.accel,heat:pulse(t,off-.28,off+.35,stop,ground+1.2),
  wake:pulse(t,off-.12,off+.23,ground+.1,ground+1.2),distance:c.metres*gain};
 return {commands,targets,offset:[.05*glide-.073*impact,-.061-.106*coil(t)+.054*glide-.066*brake-(hard?.137:.101)*impact-.021*ring(t),-.032+.071*glide-.094*brake],
  pelvisAngles:[0,twist,-3*glide+5*brake],walk:{travel,speed:path.speed/scale,dir:1,total,stepLength:total,inAir:t>off&&t<ground,boost}};
}
