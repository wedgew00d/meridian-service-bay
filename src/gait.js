// Gait events use time in seconds. A pass has an entry and exit stance plus
// alternating placements. Foot anchors are in deck space (metres, before yaw).
const walkClips=[
 {name:'往復歩行',code:'TRAVERSE',duration:14.4,count:5,reverse:true},
 {name:'前進と停止',code:'ADVANCE',duration:7.2,count:5,reverse:false},
 {name:'一歩の検証',code:'SINGLE STEP',duration:3.6,count:2,reverse:false}
];
const gaitPeriod=1.1,firstSwing=1.1,halfSwing=.45;
const gaitSat=x=>Math.max(0,Math.min(1,x));
const gaitEase=x=>{x=gaitSat(x);return x*x*x*(10+x*(6*x-15))};
for(const c of walkClips){
 const strikes=[],marks=[0],phases=['荷重移動'];
 for(let pass=0;pass<=(c.reverse?1:0);pass++){
  const start=pass*7.2;
  if(pass){marks.push(start);phases.push('後退準備')}
  for(let i=0;i<c.count;i++){
   const mid=start+firstSwing+i*gaitPeriod;
   const strike=Math.ceil((mid+halfSwing*.77)*30)/30;
   strikes.push(strike);marks.push(mid-halfSwing,strike);
   const side=(i+pass)%2===0?'右':'左';
   phases.push(side+'脚'+(pass?'後退':'前進'),side+'足接地');
  }
  marks.push(start+firstSwing+(c.count-1)*gaitPeriod+.58);
  phases.push('制動');
 }
 marks.push(c.duration);Object.assign(c,{marks,phases,strikes});
}
// Smooth ramp to a constant root speed. Integral of the cubic smoothstep.
function rootProgress(t,count){
 const ramp=x=>{
  const w=.73,u=gaitSat((x+w)/(2*w));
  return x>=w?x:2*w*u*u*u*(1-.5*u);
 };
 const z=t-firstSwing;
 return (ramp(z)-ramp(z-(count-1)*gaitPeriod))/gaitPeriod;
}
function walkDrive(index,t,mode=2,stride=1){
 const clip=walkClips[index-7],count=clip.count;
 t=Math.max(0,Math.min(clip.duration,t));
 const back=clip.reverse&&t>=7.2,dir=back?-1:1,time=back?t-7.2:t;
 const last=firstSwing+(count-1)*gaitPeriod;
 const stepLength=.493*stride,total=(count-1)*stepLength;
 const progress=u=>rootProgress(u,count);
 const travel=dir*(progress(time)*stepLength-total*.5);
 const pulse=(u,a,b,c,d)=>gaitEase((u-a)/(b-a))*(1-gaitEase((u-c)/(d-c)));
 const active=u=>pulse(u,.04,.89,last+.19,last+1.02);
 const wave=u=>(u-firstSwing)*Math.PI/gaitPeriod;
 const inertia=[0,.53,1][mode];
 const delay=(u,lag)=>u-inertia*lag;
 const sway=u=>Math.cos(wave(u))*active(u)*dir;
 const swing=u=>-Math.sin(wave(u))*active(u);
 const push=u=>Math.sin(wave(u))**2*active(u);
 const beat=u=>{
  let v=0;
  for(let i=0;i<count;i++){
   const d=u-(firstSwing+i*gaitPeriod+.35);
   if(d>0&&d<.55)v+=Math.sin(d*14)*Math.exp(-d*6)*(1-gaitEase((d-.32)/.23));
  }
  return v;
 };
 const effort=active(time),lean=sway(time),rotation=swing(time),hit=beat(time);
 const start=pulse(time,0,.42,.51,.91),brake=pulse(time,last-.03,last+.38,last+.47,last+1.03);
 const drop=.061+.058*push(time)+.019*effort+.019*start+.038*brake+.032*hit;
 const twist=-8.7*rotation,pelvisRoll=-2.5*lean;
 const rib=delay(time,.093),arms=delay(time,.129),hands=delay(time,.201);
 const chest=swing(rib)*8.1;
 const pitch=3.1+dir*(3.4*active(rib)+3.1*start-2*brake)+2.5*push(rib)+4.7*beat(rib)*inertia;
 const commands={waist:chest-twist,lean:-3.4*sway(rib),pitch,
  neck:-.92*chest+1.7*sway(time+.087),nod:2.3-.61*pitch+1.3*beat(hands)};
 const targets={};
 for(const s of [-1,1]){
  const lead=-s*swing(arms);
  commands['shoulder'+s]=1+24*lead+3*active(arms)-dir*6*brake;
  commands['spread'+s]=5+4*active(arms)+1.8*s*sway(arms);
  commands['elbow'+s]=24+10*active(hands)-15*s*swing(hands)+4.8*inertia*beat(hands);
  commands['twist'+s]=-7-5*active(hands);
  commands['wrist'+s]=-6+6*s*swing(hands);
  commands['roll'+s]=-3*s*sway(hands);
  commands['grip'+s]=44+14*active(hands)+7*s*swing(hands)+15*brake;
  let anchor=0,lift=0,angle=0,stage='flat',next=0;
  for(let i=0;i<count;i++){
   if((i%2===0?-dir:dir)!==s)continue;
   const mid=firstSwing+i*gaitPeriod;
   const p=(time-mid+halfSwing)/(2*halfSwing);
   const end=Math.min(i+1,count-1);
   next=end;
   if(p<=0)break;
   if(p>=1){anchor=end;continue}
   // Keep the toe or heel edge pinned during peel and touchdown.
   const f=gaitSat((p-.115)/.77);
   const a=gaitEase((p-.115)/.77);
   anchor=anchor+(end-anchor)*a;
   lift=(.105+.021*stride)*Math.sin(Math.PI*f)**2;
   angle=dir*((dir>0?15:9)*pulse(p,0,.26,.31,.69)-(dir>0?8:11)*pulse(p,.56,.81,.86,1));
   stage=p<=.115?(dir>0?'toe':'heel'):p>=.885?(dir>0?'heel':'toe'):'swing';
   break;
  }
  const anchorZ=dir*(anchor*stepLength-total*.5);
  targets[s]={step:anchorZ-travel,pitch:angle,lift,stage,anchorZ,nextZ:dir*(next*stepLength-total*.5)};
 }
 const speed=dir*(progress(time+.001)-progress(time-.001))*stepLength/.002;
 return {commands,targets,offset:[.173*lean,-drop,-.032+.013*dir*effort],
  pelvisAngles:[0,twist,pelvisRoll],walk:{travel,speed,stepLength,dir,total}};
}
