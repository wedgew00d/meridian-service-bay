// One-shot forward runs. Contact times belong to the deck, independent
// of body proportions, playback speed and the upper-body response.
const runs=[
 {name:'加速と停止',code:'RUN',duration:6,count:5,period:.70,first:1.50,air:.30,length:.71,brake:.73},
 {name:'二歩ダッシュ',code:'BURST',duration:4.2,count:3,period:.60,first:1.20,air:.24,length:.64,brake:.53},
 {name:'急制動',code:'HARD STOP',duration:5.4,count:4,period:.64,first:1.40,air:.26,length:.74,brake:.38,hard:true}
];
for(const c of runs){
 const {count,first,period,air,hard}=c;
 const hits=[],marks=[0],phases=['予備動作'],flights=[];
 // Pair each takeoff with the opposite foot's landing. Round the
 // event boundaries once, so stepping to an exact frame lands on it.
 const seconds=t=>Math.round(t*1e6)/1e6;
 const push=seconds(first-air-.60);
 marks.push(push);phases.push('踏み切り');
 for(let i=0;i<count;i++){
  const close=i===count-1,plant=i===count-2;
  const at=seconds(first+i*period+(close?(hard?.28:.09):0));
  const side=i%2===0?-1:1;
  const off=i===0?push:flights[i-1][0];
  hits.push({at,off,side,from:Math.max(i-1,0),to:Math.min(i+1,count-1),close,plant});
  if(!close){
   const launch=seconds(at-air);
   flights.push([launch,at]);
   marks.push(launch);phases.push('滞空');
  }
  marks.push(at);phases.push(close?'足をそろえる':plant?(hard?'急制動':'減速'):side<0?'右足接地':'左足接地');
 }
 marks.push(hits[count-1].at+.28,c.duration);phases.push('姿勢復帰');
 const strikes=hits.map(h=>Math.ceil(h.at*30-1e-8)/30);
 Object.assign(c,{hits,marks,phases,flights,strikes});
}
function runDrive(index,t,mode=2,stride=1,scale=5.624){
 const c=runs[index-10],{period,first,count,hits,flights,length,hard,brake,air}=c;
 t=Math.max(0,Math.min(c.duration,t));
 const strideLength=length*stride,total=(count-1)*strideLength;
 const runIn=first-(period+air)*.5,stop=runIn+period*(count-1);
 const land=hits[count-2].at,close=hits[count-1].at;
 // Difference of two integrated velocity ramps. Bring the root to
 // rest exactly at the last plant without dragging a locked shoe.
 const ramp=(x,w)=>{
  const u=gaitSat((x+w)/(2*w));
  return x>=w?x:2*w*u**3*(1-.5*u);
 };
 const curve=u=>(ramp(u-runIn,runIn-.18)-ramp(u-stop,brake))*strideLength/period;
 const travel=curve(t)-total*.5,speed=(curve(t+.001)-curve(t-.001))/.002;
 const ease=(u,a,b)=>gaitEase((u-a)/(b-a));
 const pulse=(u,a,b,d,e)=>ease(u,a,b)*(1-ease(u,d,e));
 const active=u=>pulse(u,.09,first-.38,land-.09,close+.08);
 const start=pulse(t,.02,.42,first-.75,first-.35);
 const arrest=u=>pulse(u,land-.17,land+.14,close-.15,close+.46);
 const finalSide=hits[count-2].side;
 const wave=u=>Math.PI*(u-first)/period;
 const swing=u=>Math.cos(wave(u)+.57)*active(u);
 const lean=u=>-Math.cos(wave(u)-.70)*active(u)+finalSide*.54*arrest(u);
 const delay=[0,.48,1][mode];
 const rib=t-.072*delay,arm=t-.104*delay,hand=t-.161*delay;
 let compression=0,flight=0,inAir=false;
 const vibration=u=>{
  let v=0;
  for(const h of hits){
   const a=u-h.at;
   if(a>0&&a<.62)v+=Math.sin(a*16)*Math.exp(-6.3*a)*(1-ease(a,.34,.62))*(h.plant&&hard?1.38:1);
  }
  return v;
 };
 for(const [a,b] of flights){
  if(t>a&&t<b){
   // Rise of the pelvis above its launch/landing height, in rig units.
   flight=4.905*(t-a)*(b-t)/scale;inAir=true;
  }
  const phase=gaitSat((t-b)/(period-air));
  compression+=Math.sin(Math.PI*phase)**2;
 }
 const effort=active(t),sway=lean(t);
 const dip=.061+.036*effort+.086*start+.072*compression-flight+
   (hard?.114:.052)*arrest(t)+.018*vibration(t);
 const twist=-11*swing(t);
 const chest=10.2*swing(rib)-finalSide*(hard?8:3)*arrest(rib);
 const pitch=3.1+10.7*active(rib)+9*start-(hard?8:3.5)*arrest(rib)+5.2*vibration(rib)*delay;
 const commands={waist:chest-twist,pitch,lean:-3.7*lean(rib),neck:-.91*chest,nod:2.3-.68*pitch+1.4*vibration(hand)};
 const targets={};
 for(const s of [-1,1]){
  const lead=s*swing(arm),reach=s*swing(hand);
  commands['shoulder'+s]=1+32*lead+2*active(arm)-11*start+arrest(arm)*(hard?17:6);
  commands['spread'+s]=5+7*active(arm)+2.1*s*lean(arm)+(hard?12:5)*arrest(arm);
  commands['elbow'+s]=24+21*active(hand)+19*reach+6*delay*vibration(hand);
  commands['twist'+s]=-7-9*active(hand);
  commands['wrist'+s]=-6-10*reach;
  commands['roll'+s]=-3*s*lean(hand);
  commands['grip'+s]=44+29*active(hand)+8*reach+18*arrest(hand);
  let stage='flat',angle=0,anchor=0,next=0,lift=0;
  for(const h of hits){
   if(h.side!==s)continue;
   const {off,at,from,to}=h;
   next=to;
   if(t<=off-.13)break;
   if(t>=at+.12){anchor=to;continue}
   const u=gaitSat((t-off)/(at-off)),f=gaitEase(u);
   anchor=from+(to-from)*f;
   const peak=h.close?.102:.181;
   lift=peak*Math.sin(Math.PI*u)**2*(1+.16*Math.sin(Math.PI*2*u));
   angle=(h.close?14:21)*pulse(t,off-.13,off+.075,off+(at-off)*.20,off+(at-off)*.67)
    -(h.plant&&hard?13:8)*pulse(t,at-.32,at-.06,at,at+.12);
   stage=t<=off?'toe':t>=at?'heel':'swing';
   break;
  }
  const anchorZ=anchor*strideLength-total*.5;
  targets[s]={stage,step:anchorZ-travel,anchorZ,nextZ:next*strideLength-total*.5,lift,pitch:angle};
 }
 return {targets,commands,offset:[.12*sway,-dip,-.032+.023*effort-(hard?.06:.025)*arrest(t)],pelvisAngles:[0,twist,-3*sway],
  walk:{travel,speed,dir:1,stepLength:strideLength,total,inAir}};
}
