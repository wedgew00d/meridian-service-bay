// OCEAN FRONT / v1.33.0. All positions below are in world metres.
// Only the pilot adapter knows about mission state. The swell is decorative:
// y=0 remains the simulation's stable hover/recharge plane.
const marineSky = `
uniform sampler2D cumulus;
uniform float seaTime;
${weatherSky}
vec3 maritimeSky(vec3 ray,float lod){
 float h=max(0.,ray.y);
 float az=atan(ray.x,-ray.z);
 // The leeward sector has a lower cloud shelf. Mirror the long plate at
 // its ends, not the view or the horizon, and fade to zenith above it.
 float back=smoothstep(1.15,2.84,abs(az));
 float u=.456+az/3.14159265+.006*sin(.011*seaTime);
 float v=.081+asin(min(.99999,h))*(1.88+.49*back);
 vec3 tex=textureLod(cumulus,vec2(u,clamp(v,.002,.998)),lod).rgb;
 // Radiance reconstruction for the linear HDR buffer. Retain detail in
 // sunlit cloud tops without making every white cloud trigger a streak.
 vec3 sky=pow(tex,vec3(2.22))*(.79+.79*tex*tex)/(1.17-.69*tex);
 sky*=vec3(.955,.87,.945);
 sky=mix(sky,vec3(.007,.048,.169),smoothstep(.79,1.14,v));
 float sun=max(0.,dot(ray,sunSea));
 float band=exp(-h*39.);
 sky=mix(sky,vec3(.47,.843,1.28),.64*band);
 sky+=vec3(1.,.89,.71)*(.095*pow(sun,6.)+.33*pow(sun,63.)+2.83*pow(sun,940.));
 if(seaWeather.x<.999999){
  vec3 c=seaWeather.x*sky;
  if(seaWeather.y>0.)c+=seaWeather.y*sundown(ray,tex,h,v,sun,lod);
  if(seaWeather.z>0.)c+=seaWeather.z*midnightSky(ray,h,az,sun,lod);
  if(seaWeather.w>0.)c+=seaWeather.w*rainClouds(ray,h,lod);
  return c;
 }
 return sky;
}
`;
const surfaceSample=`
uniform sampler2D motionSea;
uniform vec4 flowRect;
vec4 rippleAt(vec2 world){
 if(flowRect.w<.5)return vec4(0.);
 vec2 coord=(world-flowRect.xy)*flowRect.z;
 float end=1.-smoothstep(.395,.489,max(abs(coord.x),abs(coord.y)));
 vec4 state=textureLod(motionSea,clamp(coord+.5,.0,1.),0.);
 return (state-vec4(0.,128./255.,128./255.,128./255.))*end;
}
`;
const marineWave=weatherBlock+surfaceSample+`
uniform float seaTime;
uniform vec2 yardOffset;
uniform vec4 filmMove;
varying vec3 pos;
varying vec4 seaSlope;
void train(in vec2 p,in vec2 dir,float k,float amplitude,float phase,inout vec4 h){
 float a=k*dot(dir,p)-seaTime*sqrt(9.81*k)+phase;
 float rise=sin(a);
 float slope=k*amplitude;
 // A second harmonic sharpens each peak without folding the surface.
 h.xy+=slope*dir*(cos(a)+.31*sin(2.*a));
 h.z+=amplitude*(rise-.155*cos(2.*a));
 h.w+=slope*rise;
}
void main(){
 vec3 world=(modelMatrix*vec4(position,1.)).xyz;
 vec2 q=world.xz+yardOffset;
 float d=length(world.xz-cameraPosition.xz);
 vec4 h=vec4(0.);
 train(q,vec2(.48,.877),.219,.244,.7,h);
 train(q,vec2(-.27,.963),.347,.168,1.1,h);
 train(q,vec2(.86,.51),.506,.099,4.2,h);
 train(q,vec2(.096,.995),.71,.086,2.9,h);
 train(q,vec2(-.81,.586),.935,.045,.9,h);
 vec4 smallW=vec4(0.);
 train(q,vec2(.465,.885),1.43,.042,2.34,smallW);
 train(q,vec2(-.203,.979),2.26,.024,5.6,smallW);
 train(q,vec2(.69,.724),3.13,.015,1.8,smallW);
 h+=smallW*(1.-smoothstep(20.,69.,d));
 h*=1.-smoothstep(155.,360.,d);
 h*=1.+.44*seaWeather.w-.135*seaWeather.z;
 float cushion=exp(-dot(world.xz,world.xz)*.06)*filmMove.w;
 world.y+=1.29*h.z*(1.-.81*cushion)-.46-.23*cushion;
 vec4 field=rippleAt(q);
 world.y+=field.g*1.54*(1.-.61*cushion);
 seaSlope=h;pos=world;
 gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}`;
const marineWater=marineSky+surfaceSample+squallNormals+`
uniform sampler2D windSlopes,spindrift;
uniform vec4 filmMove,navGate;
uniform vec2 foamOrigin,yardOffset;
uniform float apronEdge,apronDepth;
varying vec4 seaSlope;
float stripSea(float x,float w){
 float a=max(.018,fwidth(x)*.57);
 return 1.-smoothstep(w-a,w+a,abs(x));
}
void main(){
 vec2 p=pos.xz+yardOffset;
 vec3 V=normalize(cameraPosition-pos);
 float dist=length(cameraPosition-pos);
 float t=seaTime;
 // Three decorrelated spectra, advected in different directions. Filter
 // before the reflection lookup: grazing pixels cover many metres of chop.
 mat2 rot=mat2(.84,-.543,.543,.84);
 mat2 turn=mat2(.63,.776,-.776,.63);
 vec2 warped=p+seaSlope.xy*.37;
 vec4 a=texture2D(windSlopes,(warped-vec2(.52,1.43)*t)*.042);
 vec4 b=texture2D(windSlopes,(rot*warped-vec2(-.16,.89)*t)*.124);
 vec4 c=texture2D(windSlopes,(turn*p-vec2(.39,.4)*t)*.458);
 vec2 grad=seaSlope.xy+(a.xy-.5)*.56+((b.xy-.5)*rot)*.46+((c.xy-.5)*turn)*.304;
 vec4 rip=rippleAt(p);
 float churn=rip.r,wall=length(rip.ba);
 grad+=rip.ba*.88+churn*vec2(b.a-.5,c.a-.5)*.32;
 float detail=1.-smoothstep(40.,240.,dist);
 float var=cloud(p*.00148-vec2(.0016,.003)*t);
 float leeward=smoothstep(.32,.7,var);
 float energy=.92+.33*leeward;
 grad*=energy;
 vec3 rainfall=vec3(0.);
 if(seaWeather.w>0.){
  vec2 cell=p*.636;
  float aa=max(length(dFdx(cell)),length(dFdy(cell)));
  rainfall=(rainRing(cell,t*1.44,aa)+rainRing(rot*cell*1.54+34.,t*1.64,aa*1.54))
    *seaWeather.w*(1.-smoothstep(.062,.224,aa));
  grad+=rainfall.xy*.246+(c.xy-.5)*.232*seaWeather.w;
 }
 grad*=1.-.186*seaWeather.z;
 vec2 q=pos.xz;
 float nozzle=min(length(q-padA.xy),length(q-padB.xy));
 float wave=sin(nozzle*5.8-t*12.+a.a*2.9);
 float force=filmMove.w;
 float ring=force*exp(-.27*nozzle)*(.55+.45*wave);
 grad+=vec2(a.a-.5,b.g-.5)*ring*1.25;
 vec3 N=normalize(vec3(-grad.x,1.,-grad.y));
 float NoV=clamp(dot(V,N),.0,1.);
 vec3 R=reflect(-V,N);
 R.y=max(.004,abs(R.y)*.8);
 float lod=1.+1.93*detail+min(3.,dist*.005);
 vec3 sky=maritimeSky(normalize(R),lod);
 float fres=.024+.976*pow(1.-NoV,4.65);
 float crest=seaSlope.w+.345*(a.z-.5)+.23*(b.z-.5);
 float ripple=a.w+.57*b.w+.33*c.w;
 float scatter=smoothstep(.008,.37,crest+.075*(ripple-.9));
 vec3 deep=mix(vec3(.001,.024,.071),vec3(.001,.09,.16),leeward);
 deep+=vec3(.001,.179,.151)*scatter;
 deep*=.69+.47*max(.0,dot(N,sunSea))+.33*seaSlope.z;
 // Project the live chassis, passing aircraft and coastline into the wave
 // lobes. The sky lookup remains available on tiers without a planar pass.
 if(hasMirror>.5){
  vec4 clip=mirrorVP*vec4(pos.x,-.44,pos.z,1.);
  vec2 uv=.5+.5*clip.xy/clip.w;
  uv+=grad*vec2(.082,.255)*(.45+detail);
  float safe=smoothstep(.0,.05,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
  vec3 sceneLight=textureLod(reflectMap,clamp(uv,.003,.997),1.3+1.1*detail).rgb;
  sky=mix(sky,sceneLight,.68*safe*(1.-smoothstep(85.,280.,dist)));
 }
 vec3 cold=seaWeather.x*vec3(1.)+seaWeather.y*vec3(1.34,.407,.48)+seaWeather.z*vec3(.133,.211,.284)+seaWeather.w*vec3(.59,.67,.52);
 deep*=cold;
 deep+=seaWeather.y*vec3(.045,.006,.008)*(.35+.65*scatter);
 vec3 glass=seaWeather.x*vec3(.51,.675,.817)+seaWeather.y*vec3(.843,.712,.717)+seaWeather.z*vec3(.58,.745,.946)+seaWeather.w*vec3(.68,.787,.811);
 vec3 col=mix(deep,sky*glass,min(.57,fres*.65+.016));
 vec3 halfWay=normalize(sunSea+V);
 float glint=max(0.,dot(N,halfWay));
 float wide=pow(max(.0,dot(normalize(V.xz),-normalize(sunSea.xz))),10.);
 float spec=pow(glint,188.)*1.12+pow(glint,1090.)*12.;
 spec+=wide*(.065+.38*(1.-detail))*smoothstep(.15,.82,ripple-.68);
 vec3 specTint=seaWeather.x*vec3(1.,.909,.77)+seaWeather.y*vec3(1.91,.697,.151)+seaWeather.z*vec3(.369,.796,1.37)+seaWeather.w*vec3(.053,.085,.089);
 col+=specTint*spec*(.42+.62*leeward);
 col+=rainfall.z*vec3(.36,.549,.626);
 float reflected=seaWeather.y+seaWeather.z;
 if(reflected>.001){
  vec2 viewDir=-normalize(V.xz);
  float spark=pow(max(0.,dot(viewDir,normalize(sunSea.xz))),121.);
  col+=reflected*specTint*spark*(.028+.223*pow(ripple*.74,4.));
 }
 col*=1.-.42*force*exp(-.037*dot(q,q));
 if(dist<45.)col*=.59+.41*shadow(pos,vec3(0.,1.,0.),1.);
 col+=boostLight(pos)*.38;
 col+=vec3(.04,.61,1.32)*pulseLight(pulseSource,pos,N,.035);
 col+=vec3(1.34,.4,.07)*(pulseLight(burstLight,pos,N,.004)+pulseLight(pulseContact,pos,N,.02));
 // Whitecaps, intermittent aeration and a world-fixed memory of jet wash.
 float broken=smoothstep(.176,.38,crest+.33*(ripple-1.02)+.21*(a.w-.61));
 float froth=broken*smoothstep(.9,1.21,ripple)*detail;
 vec2 coord=(p-foamOrigin+1.36*vec2(a.w-.5,b.w-.5))/128.+.5;
 float track=texture2D(spindrift,clamp(coord,.001,.999)).r;
 track*=1.-smoothstep(.42,.5,max(abs(coord.x-.5),abs(coord.y-.5)));
 float jet=force*exp(-.72*(nozzle-1.23)*(nozzle-1.23))*(.41+ring);
 float web=smoothstep(.78,1.16,ripple+.47*(b.a-.53)+.62*(c.r-.5));
 float wash=max(track*(.035+.88*web),jet*(.18+.92*web));
 if(flowRect.w>.5){
  vec2 remap=(p-flowRect.xy+vec2(b.a-.5,b.r-.5)*.72+vec2(c.r-.5,a.a-.5)*.77)*flowRect.z;
  float aer=texture2D(motionSea,clamp(remap+.5,.0,1.)).r;
  aer*=1.-smoothstep(.395,.489,max(abs(remap.x),abs(remap.y)));
  float fragments=.26*(c.a-.48)+.34*(b.b-.5)+.235*(a.a-.5);
  float ridge=smoothstep(.059,.31,wall+.59*max(.0,rip.g));
  float core=smoothstep(.28,1.05,.80*aer+fragments+.215*ridge);
  float bubbles=smoothstep(-.12,.24,fragments+ripple*.4-.35);
  float lace=1.-smoothstep(.025,.154,abs(ripple+fragments-.98));
  // The wind breaks continuous whitewater into foam ribbons. Leave
  // channels of translucent water between the two outrunning crests.
  float holes=smoothstep(.65,1.24,ripple+.48*(b.a-.52)+.48*(c.r-.46));
  float streak=smoothstep(.1,.74,.44+.31*(a.a-.5)+.63*(b.r-.46)+.51*(a.b-.5));
  float breakers=core*(.018+.49*holes+.36*lace+.17*bubbles)*(.56+.45*streak)+.25*ridge*web;
  wash=max(max(track*.48*web,jet*(.19+.67*web)),breakers);
  col=mix(col,vec3(.016,.347,.397)*oceanFoam,min(.67,.45*aer+.13*ridge));
  col+=vec3(.014,.116,.172)*churn*oceanFoam*(.26+holes);
 }
 col+=vec3(0.,.14,.172)*(track+ring)*oceanFoam*(.45+web);
 vec3 foam=vec3(1.05,1.4,1.74)*oceanFoam*(.48+leeward*.41+.62*b.a+.28*c.b);
 col=mix(col,foam,sat(froth*.84+wash));
 float fog=1.-exp(-.00112*max(.0,dist-43.));
 // Preserve the sense of swell at glancing angles as the fine
 // normal bands converge to their means.
 float squall=cloud(p*vec2(.00086,.0024)-t*.00083);
 float shelf=smoothstep(84.,246.,dist);
 float cloudShade=smoothstep(.21,.76,squall);
 vec3 farColor=seaWeather.x*(mix(vec3(.009,.067,.171),vec3(.093,.244,.491),cloudShade)+.061*wide);
 farColor+=seaWeather.y*(mix(vec3(.061,.026,.061),vec3(.246,.074,.095),cloudShade)+wide*vec3(.637,.178,.06));
 farColor+=seaWeather.z*(mix(vec3(.002,.007,.025),vec3(.009,.032,.107),cloudShade)+wide*vec3(.033,.114,.211));
 farColor+=seaWeather.w*(mix(vec3(.024,.084,.11),vec3(.086,.172,.184),cloudShade)+wide*vec3(.1,.122,.152));
 col=mix(col,farColor,shelf*.73);
 col=mix(col,oceanHorizon,fog*.73);
 if(seaWeather.x<.999){
  // A broken path of coloured port lights on the far side of the swell.
  vec2 port=vec2(807.,-1170.)-yardOffset-cameraPosition.xz;
  float along=dot(normalize(port),-normalize(V.xz));
  float shine=pow(max(.0,along),93.)*smoothstep(35.,155.,dist);
  vec3 lamps=vec3(.83,.295,.092)*smoothstep(.02,.13,grad.x)+vec3(.025,.32,.405);
  col+=lamps*shine*(seaWeather.z+.31*seaWeather.y+.13*seaWeather.w)*pow(clamp(ripple*.771,0.,1.),5.);
  col=mix(col,oceanHorizon,seaWeather.w*.61*(1.-exp(-dist*.0017)));
 }
 // Only the approach to the border and an active rendezvous use markers.
 float edge=max(abs(p.x)-apronEdge,abs(p.y)-apronDepth);
 float limit=smoothstep(-28.,-6.,max(abs(yardOffset.x)-apronEdge,abs(yardOffset.y)-apronDepth));
 float line=stripSea(edge+.53,.17)+.42*stripSea(edge+2.,.09);
 col+=vec3(2.,.42,.06)*line*limit*smoothstep(-8.,-3.,edge);
 if(navGate.z>0.){
  vec2 dst=navGate.xy-yardOffset;
  vec2 head=normalize(dst);
  float x=abs(dot(q,vec2(head.y,-head.x))),fwd=dot(q,head);
  float rem=length(navGate.xy-p);
  float arrow=stripSea(mod(rem-.64*x+7.,14.)-7.,.72)*(1.-smoothstep(2.6,3.,x));
  float way=smoothstep(5.,13.,fwd)*(1.-smoothstep(56.,100.,fwd))*smoothstep(64.,69.,rem)*step(fwd,length(dst));
  col+=vec3(2.43,1.12,.084)*navGate.z*(arrow*way*(.56+.5*sin(rem*.51+t*5.))+stripSea(rem-66.,.44));
 }
 gl_FragColor=vec4(col,1.);
}`;

// Keep a metre-locked contact history. Sub-frame samples use the simulation
// clock; neither frame rate nor camera cuts change the lifetime of whitewater.
function makeSeaWake(){
 const stamp=document.createElement('canvas');stamp.width=stamp.height=384;
 const ctx=stamp.getContext('2d',{alpha:false}),field=new T.CanvasTexture(stamp);
 field.flipY=false;field.generateMipmaps=false;field.minFilter=T.LinearFilter;
 const origin=new T.Vector2(),history=[];
 let last=-1,unit;
 function log(p){
  if(unit!==p||p.time<last){history.length=0;last=-1;unit=p}
  if(p.time-last<.032)return;
  last=p.time;
  while(history.length&&p.time-history[0].at>3.7)history.shift();
  const v=Math.hypot(p.vx,p.vz);
  if(v>1&&p.y<3.6)history.push({x:p.x,z:p.z,at:p.time,dx:-p.vz/v,dz:p.vx/v,
   f:gaitEase(1-p.y/3.6)*(.14+.86*gaitEase(v/31))});
 }
 function plot(p){
  log(p);
  origin.set(Math.round(p.x),Math.round(p.z));
  ctx.globalAlpha=1;ctx.fillStyle='#000';ctx.fillRect(0,0,384,384);
  ctx.fillStyle='#fff';
  for(const s of history){
   const age=p.time-s.at,f=age/3.7;
   const x=(s.x-origin.x)*3+192,z=(s.z-origin.y)*3+192;
   if(x < -50||x>434||z < -50||z>434)continue;
   const r=2.15+age*(3.62+6.31*s.f);
   for(const j of [-1,1]){
    ctx.globalAlpha=.54*s.f*(1-f)**2;
    ctx.beginPath();ctx.arc(x+3*s.dx*r*j,z+3*s.dz*r*j,3.38+age*3.2,0,tau);ctx.fill();
    ctx.globalAlpha=.054*s.f*(1-f)**2;
    ctx.beginPath();ctx.arc(x+2.65*s.dx*r*j,z+2.65*s.dz*r*j,8+age*4,0,tau);ctx.fill();
   }
  }
  field.needsUpdate=true;
 }
 return {field,origin,plot,log};
}
function coastGeometry(group,rand){
 const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:vertex,
  fragmentShader:common+`
  varying vec3 pos,nrm,base;varying float code;
  uniform vec2 yardOffset;
  uniform float seaTime;
  void main(){
   vec3 n=normalize(nrm),q=pos+vec3(yardOffset.x,0.,yardOffset.y);
   float d=length(pos-cameraPosition);
   vec3 sun=sunSea;
   float key=max(0.,dot(n,sun));
   vec3 c=base*(vec3(.39,.532,.719)+key*vec3(2.48,2.11,1.85));
   float fog=1.-exp(-d*.000215);
   if(code>12.5){
    float vein=cloud(q.xz*.00094+q.y*.0005);
    vec2 slopeUV=vec2(q.x+q.z*.63,q.y*.58+q.z*.12);
    float fine=cloud(slopeUV*.019);
    float foliage=cloud(slopeUV*vec2(.006,.011)+.091*cloud(q.xz*.003));
    n=normalize(n+.44*vec3(fine-.5,foliage-.51,.4-fine));
    key=max(0.,dot(n,sun));
    float rock=cloud(q.xz*.004+q.y*.00083+(fine-.5)*.053);
    float cliff=smoothstep(.25,.55,.8-n.y+rock*.35+(.5-fine)*.48);
    float scree=cloud((slopeUV+vec2(-q.y*.24,0.))*.0052+vein*.075);
    key*=.5+.68*smoothstep(.33,.7,scree);
    float growth=smoothstep(.35,.68,vein*.67+rock*.33+.7*(n.y-.78));
    c=mix(vec3(.054,.067,.091),vec3(.043,.092,.063),growth*(1.-cliff))
     *(.33+1.3*rock)*(.33+2.49*key+.67*vein);
    c+=vec3(.16,.132,.113)*cliff*smoothstep(.49,.81,scree+fine*.18)*(.25+1.16*key);
    c*=.22+.72*fine+.69*rock+.57*(foliage-.5);
    c+=vec3(.54,.62,.66)*exp(-abs(pos.y-1.)*.8)*rock;
    c+=vec3(.092,.129,.18)*smoothstep(.42,.68,vein+.12*rock)*exp(-.0005*pow(abs(q.y-44.-17.*vein),2.));
    c+=vec3(.091,.12,.148)*exp(-max(0.,pos.y)*.042);
    fog=1.-exp(-d*.000234);
   }else{
    vec3 V=normalize(cameraPosition-pos);
    float glint=max(dot(n,normalize(V+sun)),0.);
    c+=vec3(1.,.943,.827)*(pow(glint,27.)*.71+pow(glint,147.)*2.1);
    if(code>2.5)c=base*(1.5+.6*sin(seaTime*4.));
    if(pos.y<.15)c*=.67;
   }
   vec3 haze=mix(vec3(.168,.359,.706),vec3(.113,.268,.603),smoothstep(0.,520.,pos.y));
   if(seaWeather.x<.999999){
    vec3 V=normalize(pos-cameraPosition);
    float front=pow(max(0.,dot(V,sunSea)),8.);
    vec3 light=mix(oceanBounce,oceanAmbient,.5+.5*n.y);
    vec3 dusk=mix(vec3(.137,.058,.101),vec3(.752,.188,.055),front);
    vec3 blue=mix(vec3(.006,.019,.061),vec3(.032,.107,.238),front);
    float scud=cloud(V.xz*.44-vec2(.0037,.0011)*seaTime);
    float sheet=smoothstep(.294,.637,scud);
    vec3 wet=mix(vec3(.19,.29,.321),vec3(.041,.089,.113),sheet)+front*vec3(.204,.251,.274);
    vec3 air=seaWeather.x*haze+seaWeather.y*dusk+seaWeather.z*blue+seaWeather.w*wet;
    float extra=seaWeather.w*(.000316+sheet*.000381)+seaWeather.y*.000076;
    fog=1.-(1.-fog)*exp(-d*extra);
    haze=air;
    if(code>12.5){
     vec3 fade=seaWeather.x*vec3(1.)+seaWeather.y*vec3(.522,.207,.302)+seaWeather.z*vec3(.058,.132,.249)+seaWeather.w*vec3(.267,.46,.475);
     c*=fade;
    }else{
     float lit=seaWeather.y+seaWeather.z+.45*seaWeather.w;
     c=mix(base*(light+key*oceanKey)+oceanKey*.343*pow(max(dot(n,normalize(sun-V)),0.),42.),c,seaWeather.x);
     if(code>2.5)c+=lit*vec3(4.2,1.01,.237)*(.85+.6*sin(seaTime*3.+q.x));
     if(d>260.&&q.y>4.&&abs(n.y)<.52&&code<2.5){
      // Keep windows on the curved facade, with dark intervals and floors.
      vec2 f=vec2((q.x+.63*q.z)*.127,(q.y-10.)/11.);
      float rooms=hash(floor(f));
      float windowLight=(1.-smoothstep(.18,.37,abs(fract(f.y)-.28)))
       *(1.-smoothstep(.22,.48,abs(fract(f.x)-.5)))*smoothstep(.18,.78,rooms);
      c+=mix(vec3(.24,1.49,2.11),vec3(3.6,1.34,.38),step(.7,rooms))*lit*windowLight;
     }
    }
   }
   gl_FragColor=vec4(mix(c,haze,fog),1.);
  }`});
 // Overlapping ridges. Coordinates, normals and weathering all live in
 // world space so the shapes can pass one another during a long cruise.
 const ridgeGeo=new T.BufferGeometry(),xyz=[],indices=[];
 function island(x,z,az,w,depth,h,phase){
  const first=xyz.length/3;
  for(let k=0;k<=22;k++){
   for(let i=0;i<=134;i++){
    const u=i/134,v=k/22;
    const ridge=.532+.17*Math.cos(u*12.+phase)+.116*Math.cos(u*30.+v*6.)+
      .057*Math.cos(u*71.+phase+v*5.)+.073*rand()+.034*Math.sin(u*119.+phase);
    const profile=Math.sin(Math.PI*u)**.72*Math.sin(Math.PI*v)**1.2;
    const xx=(u-.5+rand()*.006)*w,zz=(v-.5+rand()*.039)*depth;
    xyz.push(x+Math.cos(az)*xx+Math.sin(az)*zz,profile*h*ridge-6,z-Math.sin(az)*xx+Math.cos(az)*zz);
    if(k&&i){
     const d=first+k*135+i;
     indices.push(d-136,d-1,d-135,d-1,d,d-135);
    }
   }
  }
 }
 island(-1330,-1080,.48,1910,695,268,.86);
 island(-1768,-2702,.33,3100,910,425,2.7);
 island(2604,-2400,-.47,2350,908,312,.78);
 island(2180,-1710,-.71,1880,850,329,1.6);
 island(1220,-520,.11,810,464,188,3.12);
 island(-1250,-2270,-.23,2200,814,215,.8);
 island(2300,835,-1.05,3230,1380,509,4.6);
 island(-1740,584,1.34,2430,944,406,.26);
 island(-721,1860,-.28,2310,1070,310,2.8);
 island(1216,2310,.32,1620,577,197,2.66);
 ridgeGeo.setIndex(indices);
 ridgeGeo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
 ridgeGeo.setAttribute('kind',new T.BufferAttribute(new Uint8Array(xyz.length/3).fill(13),1));
 ridgeGeo.computeVertexNormals();
 const coast=new T.Mesh(ridgeGeo,mat);coast.name='Coastal ridges';group.add(coast);
 // One continuous circular port. The bow of the arch is offset from
 // the tapering central tower, leaving the navigation axis clear.
 begin();
 local(807,0,-1170,0,-.4,0,()=>{
  const arc=(t,z)=>[55+262*Math.cos(t),5+226*Math.sin(t),z];
  for(let i=0;i<56;i++){
   const a=tau*i/112,b=tau*(i+1)/112;
   beam(arc(a,-52),arc(b,-52),6.2,8.6,white);
   beam(arc(a,-60),arc(b,-60),3.1,5.4,steel);
   if(!(i%4))beam(arc(a,-61),arc(a,-50),5,6,silver);
  }
  for(let i=0;i<10;i++){
   const r=151-i*12.2,y=12+i*11;
   tube(-5,y,0,r,11,ink,1,40);
   tube(-5,y+5,0,r+7,5.7,white,1,40,r+5);
   for(let j=0;j<28;j++){
    const a=j*tau/28;
    box(-5+Math.sin(a)*r,y,Math.cos(a)*r,3,10,3,white2);
   }
  }
  for(const [x,z,y] of [[0,0,304],[-68,-3,214],[38,3,173],[87,-30,139],[-104,18,145]]){
   const h=y*.76;
   tube(x,h*.5,z,12,h,white,1,10,3);
   tube(x+5,h*.5,z+4,4.6,h,steel,1,10,2.8);
   tube(x,h,z,2.2,(y-h)*2,white,1,10,1.3);
   tube(x,y,z,2.4,3,ruby,4,8);
  }
  for(let i=-9;i<=9;i++){
   const x=i*43,z=52+rand()*61;
   box(x,1,z,47,15,96,iron);box(x,9,z,45,4,100,white);
   box(x,6,z+51,32,4,3,ochre);
   for(let j=0;j<4;j++){
    const h=6+rand()*21;
    box(x+(j-1.5)*10,h*.5+11,z,9,h,33,rand()>.33?white:steel);
   }
   if(i%3===0){
    tube(x,21,z-33,2.2,52,white);
    beam([x-12,42,z-33],[x+31,58,z-33],3.3,4,ochre);
    beam([x,50,z-33],[x+24,51,z-33],1,1,steel);
   }
  }
 });
 // Small outlying relay platforms on reverse bearings.
 for(const [x,z] of [[-818,245],[156,1190],[876,416],[-832,-736]]){
  for(let i=-2;i<=2;i++){
   const h=10+rand()*15;
   tube(x+i*25,h*.5-3,z,9,h+7,steel);
   box(x+i*25,h,z,27,6,43,white);box(x+i*25,h+3,z,27,1,44,ochre);
  }
  beam([x-9,17,z],[x,89,z],4,5,silver);beam([x+9,17,z],[x,89,z],4,5,white);
  tube(x,95,z,1,32,steel);box(x,111,z,2,3,2,ruby,4);
 }
 finish('Breakwater · tidal research station',group,mat);
 // Low navigation floats are intentionally soft markers, not colliders.
 begin();
 tube(0,.01,0,1.35,1.07,0xdb4c06,1,12,1.22);
 tube(0,.56,0,1.14,.19,white);
 tube(0,-.21,0,1.38,.24,black);
 for(let j=0;j<3;j++){
  const a=j*tau/3,x=Math.cos(a),z=Math.sin(a);
  beam([x*.74,.6,z*.74],[x*.19,3.09,z*.19],.11,.11,red);
 }
 tube(0,1.71,0,.17,2.74,white);tube(0,2.96,0,.35,.46,red);
 tube(0,3.3,0,.24,.24,lamp,4);
 const base=finish('Navigation beacon',group,mat);
 const points=[[-39,315],[51,336],[-17,222],[81,206],[-114,94],[-37,98],
  [-57,-91],[47,-135],[-14,-201],[101,-248],[-133,283],[162,110],[170,-324],[-64,-394],[56,5],[-46,-12]];
 for(let j=-2;j<=2;j++)for(let s of [-1,1])points.push([315*s,192*j],[132*j,474*s]);
 const floats=points.map(([x,z],i)=>{
  const m=i?base.clone():base;group.add(m);m.position.set(x,0,z);return m;
 });
 return (p,t)=>{
  for(let i=0;i<floats.length;i++){
   const b=floats[i],q=b.position;
   q.y=-.42+.22*Math.sin(1.52*t+i*15.47)+.084*Math.sin(2.1*t-i);
   b.rotation.z=.115*Math.sin(t*1.68+i*5);
   // Submerge within touching distance so the camera cannot enter the mast.
   q.y-=4.5*(1-gaitEase((Math.hypot(q.x-p.x,q.z-p.z)-3)/9));
  }
 };
}

// Coarse spray pass. Short ballistic arcs around the actual two foot sockets,
// with large soft fragments at the base and fine droplets at the tips.
function makeSpray(parent,random){
 const n=7560,geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.BufferAttribute(Float32Array.from({length:n*3},random),3));
 const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
 vertexShader:`
 uniform float seaTime;
 uniform vec2 pixels;
 uniform vec4 filmMove,padA,padB;
 varying vec3 mist;
 void main(){
  vec3 r=position;
  float s=sign(r.x-.5);
  vec2 src=s<0.?padA.xy:padB.xy;
  float speed=filmMove.z;
  float a=fract(r.z+seaTime*(1.62+.8*r.y));
  float power=.52+speed*.78;
  vec2 dir=vec2(cos(r.x*49.),sin(r.x*49.));
  vec2 axis=normalize(src+.2*dir-filmMove.xy*dot(filmMove.xy,src)*speed);
  vec2 outwards=normalize(mix(dir,axis,.55+.21*speed));
  vec2 lateral=outwards*(.58+a*(2.59+r.y*5.96)*power);
  vec2 aft=filmMove.xy*a*(3.1+fract(r.x*6.)*4.9)*speed;
  vec3 P=vec3(src.x,-.22,src.y);
  P.xz+=lateral-aft;
  P.y+=4.*a*(1.-a)*(.19+2.36*pow(r.y,2.7))*(.7+.51*fract(r.x*94.))*power;
  vec4 v=viewMatrix*vec4(P,1.);
  gl_Position=projectionMatrix*v;
  float size=mix(.118,.013,smoothstep(.16,.79,fract(r.z*78.)))*(1.-a*.27)*power;
  gl_PointSize=clamp(size*pixels.y*projectionMatrix[1][1]/max(1.,-v.z),1.,74.);
  mist=vec3(filmMove.w*(1.-a)*(.49+r.y*.28),r.y,r.x);
 }`,
 fragmentShader:`
 varying vec3 mist;
 uniform vec3 oceanFoam;
 uniform sampler2D noiseMap;
 void main(){
  vec2 d=gl_PointCoord*2.-1.;d.x+=.59*d.y*sign(mist.z-.5);d.x*=1.24;
  float r=dot(d,d);
  float dust=textureLod(noiseMap,d*.006+mist.yz,0.).r;
  gl_FragColor=vec4(oceanFoam*vec3(1.34,1.86,2.16)*(.57+.6*mist.b),mist.x*(.38+1.46*dust)*(1.-smoothstep(.01,.96,r)));
 }`});
 const spray=new T.Points(geometry,mat);spray.frustumCulled=false;spray.renderOrder=8;
 spray.name='Jet mist';parent.add(spray);return spray;
}
// Both outdoor views sample the same sky and animate one weather clock.
function initWeatherMaps(){
 if(uniforms.cumulus)return;
 const skyTex=new T.TextureLoader().load('CUMULUS_WEBP',()=>{dirty=true});
 skyTex.wrapS=T.MirroredRepeatWrapping;
 const shelf=new T.DataTexture(unpackBake('SQUALL_RG',2048*320*2),2048,320,T.RGFormat);
 shelf.wrapS=T.RepeatWrapping;shelf.generateMipmaps=true;shelf.minFilter=T.LinearMipmapLinearFilter;
 shelf.magFilter=T.LinearFilter;shelf.needsUpdate=true;
 uniforms.shelfCloud={value:shelf};
 uniforms.cumulus={value:skyTex};uniforms.seaTime={value:0};
}
function buildOcean(horizon){
 let state=72817;
 const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 const group=new T.Group();group.name='OCEAN FRONT';horizon.add(group);
 initWeatherMaps();
 const slopes=new T.DataTexture(unpackBake('SWELL_DATA',256*256*4),256,256);
 slopes.wrapS=slopes.wrapT=T.RepeatWrapping;
 slopes.generateMipmaps=true;slopes.minFilter=T.LinearMipmapLinearFilter;
 slopes.magFilter=T.LinearFilter;slopes.anisotropy=2;slopes.needsUpdate=true;
 const wake=makeSeaWake();
 const light=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
 const flow=makeSurfaceWake(light?128:176),field=flow.field;
 const map=new T.DataTexture(field.rgba,field.n,field.n);
 map.minFilter=map.magFilter=T.LinearFilter;map.generateMipmaps=false;
 const rect=new T.Vector4();
 let packed=-1;
 Object.assign(uniforms,{motionSea:{value:map},flowRect:{value:rect}});
 Object.assign(uniforms,{windSlopes:{value:slopes},
  foamOrigin:{value:wake.origin},spindrift:{value:wake.field},filmMove:{value:new T.Vector4()}});
 const skymat=new T.ShaderMaterial({uniforms,depthWrite:false,side:T.BackSide,
  vertexShader:`varying vec3 ray;
   void main(){
    ray=position;
    gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
   }`,
  fragmentShader:weatherBlock+'uniform sampler2D noiseMap;\n'+marineSky+`
   varying vec3 ray;
   void main(){
    vec3 r=normalize(ray);
    vec3 c=maritimeSky(r,0.);
    float radius=.007+.015*seaWeather.y;
    c+=(vec3(14.,12.,9.)*seaWeather.x+vec3(18.,9.4,2.84)*seaWeather.y)*(1.-smoothstep(radius,radius+.002,length(r-sunSea)));
    if(seaWeather.z>0.)c+=nightDetail(r,max(0.,r.y))*seaWeather.z;
    gl_FragColor=vec4(c,1.);
   }`});
 const sky=new T.Mesh(new T.BoxGeometry(1,1,1),skymat);
 sky.name='Trade winds';sky.frustumCulled=false;sky.renderOrder=6;group.add(sky);
 // Denser around the chase camera, a single stretching grid all the way
 // to the horizon. Wind and crest phase never use local mesh coordinates.
 const n=120,grid=new T.PlaneGeometry(2*n,2*n,2*n,2*n);
 grid.rotateX(-Math.PI/2);
 const axis=x=>.36*x+Math.sign(x)*5320*(Math.abs(x)/n)**9;
 const g=grid.attributes.position;
 for(let i=0;i<g.count;i++)g.setXYZ(i,axis(g.getX(i)),0,axis(g.getZ(i)));
 const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:marineWave,
  fragmentShader:frag.split('void main(){')[0]+marineWater});
 const water=new T.Mesh(grid,mat);
 water.name='Wind sea';water.frustumCulled=false;water.renderOrder=3;
 group.add(water);
 const spray=makeSpray(group,random);
 const coast=coastGeometry(group,random);
 const showers=squallLines(group,light),lights=navigationLights(group);
 const breakers=makeBreakers(group,flow,random,light);
 // When comparing during flight keep the same history under both views.
 function log(p){wake.log(p);if(cockpit.fluid||flow.tracking(p))flow.log(p)}
 function wreck(x,z,time,strength,radius){if(cockpit.fluid||flow.tracking(lab.pilot))flow.wreck(x,z,time,strength,radius)}
 function update(p,t){
  const v=Math.hypot(p.vx,p.vz);
  const drive=gaitSat(v/36);
  const force=(1-gaitEase(p.y/4.3))*(1+.42*p.hit*Math.exp(-p.land*4.));
  uniforms.filmMove.value.set(p.vx/(v||1),p.vz/(v||1),drive,force);
  uniforms.seaTime.value=t;
  water.position.set(.36*Math.round(p.x/.36),0,.36*Math.round(p.z/.36));
  spray.position.set(p.x,0,p.z);
  spray.visible=force>.001;
  coast(p,t);wake.plot(p);
  if(cockpit.fluid){
   flow.log(p);
   if(flow.revision!==packed){field.pack();map.needsUpdate=true;packed=flow.revision}
  }
  rect.set(field.x,field.z,1/field.span,+cockpit.fluid);
  breakers.update(p,cockpit.fluid);
  showers(p,uniforms.seaWeather.value.w,cockpit.motion);
  lights.visible=uniforms.seaWeather.value.x<.998;
 }
 return {group,water,sky,update,wake,flow,log,wreck};
}

// One point batch. Each row is a world-space emitter recorded at its own
// simulation time. A change in speed never drags an old plume with the suit.
function makeBreakers(parent,flow,random,light){
 const rows=128,count=light?152:292;
 const data=new Float32Array(rows*12);
 const table=new T.DataTexture(data,3,rows,T.RGBAFormat,T.FloatType);
 table.minFilter=table.magFilter=T.NearestFilter;
 table.generateMipmaps=false;table.needsUpdate=true;
 const geometry=new T.BufferGeometry();
 const seeds=Float32Array.from({length:count*3},random);
 const points=new Float32Array(rows*count*3);
 for(let j=0;j<rows;j++)points.set(seeds,j*seeds.length);
 geometry.setAttribute('position',new T.BufferAttribute(points,3));
 const mat=new T.ShaderMaterial({uniforms:{oceanFoam:uniforms.oceanFoam,noiseMap:uniforms.noiseMap,pixels:uniforms.pixels,emitters:{value:table}},
 transparent:true,depthWrite:false,vertexShader:`
 uniform sampler2D emitters;
 uniform vec2 pixels;
 varying vec4 drop;
 varying vec3 tint;
 void main(){
  int row=gl_VertexID/${count};
  vec4 pulse=texelFetch(emitters,ivec2(0,row),0);
  vec4 launch=texelFetch(emitters,ivec2(1,row),0);
  vec4 shape=texelFetch(emitters,ivec2(2,row),0);
  vec3 r=fract(position+vec3(.073,.019,.47)*shape.y);
  float power=launch.z,scale=shape.x,kind=launch.w;
  bool fan=kind<.5;
  float span=pulse.w;
  float life=span*(.50+.51*r.y);
  float birth=fract(dot(r,vec3(22.13,11.45,7.15)));
  float age=pulse.z+(fan?.033*birth:0.), phase=age/life;
  if(phase>1.||phase<0.){
   gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;
  }
  float theta=r.x*6.2831853;
  vec2 dir=vec2(sin(theta),cos(theta));
  vec2 side=vec2(-launch.y,launch.x);
  float speed=pow(r.z,1.46);
  float ribbon=sin(15.*theta+shape.y)+.4*sin(37.*theta-shape.y);
  float disperse=(1.-exp(-2.18*age))*.458;
  float base=.02;
  vec2 reach;
  if(fan){
   vec2 jet=launch.xy*(.56+.68*r.z)+side*((r.x-.5)*1.12);
   reach=jet*(.16+disperse*(11.6+4.75*scale))+dir*(.31+age*1.57);
   reach-=shape.zw*birth;
   base+=.16*power;
  }else{
   float first=fract(position.y*9.);
   float rad=(.95+1.55*first)+disperse*(7.+6.*speed+2.8*power);
   vec2 shift=launch.xy*(kind>1.5?disperse*11.:disperse*2.5);
   reach=rad*dir*scale+shift;
   base+=.21;
  }
  vec3 pt=vec3(pulse.x+reach.x,-.29,pulse.y+reach.y);
  float crest=4.*phase*(1.-phase);
  // Sea-level spindrift, translucent body and bright tips follow separate arcs.
  float high=fan?(.25+2.24*speed)*power:(.74+3.15*speed)*power*(.84+.21*ribbon)*sqrt(scale);
  pt.y+=base+crest*high*(.46+.75*r.y)-phase*phase*.59;
  vec4 view=modelViewMatrix*vec4(pt,1.);
  gl_Position=projectionMatrix*view;
  float depth=max(1.,-view.z);
  float grain=fract(21.72*position.y);
  float fine=smoothstep(.36,.83,grain);
  float radius=mix(.145,.016,fine)*(.69+.35*power)*(1.-phase*.32);
  radius*=fan?1.:1.34*sqrt(scale);
  gl_PointSize=clamp(radius*pixels.y*projectionMatrix[1][1]/depth,1.,61.);
  float alpha=(1.-smoothstep(.22,1.,phase))*smoothstep(.0,.092,phase);
  alpha*=smoothstep(2.8,9.,depth)*min(1.,power*1.27);
  drop=vec4(alpha*(.22+.69*fine)*(fan?1.05:.97),dir.x,grain,phase);
  tint=mix(vec3(.31,.67,.88),vec3(2.28,2.58,2.84),.08+.49*r.x+.41*fine);
 }`,
 fragmentShader:`
 varying vec4 drop;
 varying vec3 tint;
 uniform vec3 oceanFoam;
 uniform sampler2D noiseMap;
 void main(){
  vec2 q=gl_PointCoord*2.-1.;
  q.x+=q.y*(.74-drop.w)*drop.y;
  q.x*=1.09+.44*drop.z;
  float w=1.-smoothstep(.018,1.,dot(q,q));
  float tear=textureLod(noiseMap,q*.017+drop.zy,0.).g;
  gl_FragColor=vec4(tint*oceanFoam,drop.x*w*(.33+1.16*tear));
 }`});
 const mesh=new T.Points(geometry,mat);
 mesh.name='Breaking spray';mesh.frustumCulled=false;mesh.renderOrder=9;
 parent.add(mesh);
 function update(p,enabled){
  let used=0;
  if(enabled){
   const array=flow.history;
   for(let j=array.length-1;j>=0&&used<rows;j--){
    const e=array[j],age=p.time-e.start;
    if(age<0||age>=e.life)continue;
    if(!cockpit.motion&&(Math.round(e.start*30)%3===1))continue;
    // Thicker sprays at a single collision, bounded independently of the
    // number of broken enemies. Keep the centre of the view unobscured.
    const copies=e.kind===0?1:Math.min(10,Math.ceil(2.93*e.power*e.scale));
    for(let j=0;j<copies&&used<rows;j++){
     const k=used++*12;
     data[k]=e.x;data[k+1]=e.z;data[k+2]=age;data[k+3]=e.life;
     data[k+4]=e.sx;data[k+5]=e.sz;
     data[k+6]=e.power*(cockpit.motion?1:.69);data[k+7]=e.kind;
     data[k+10]=e.travelX;data[k+11]=e.travelZ;
     data[k+8]=e.scale;data[k+9]=e.seed*2.857+j*.416;
    }
   }
  }
  mesh.visible=used>0;
  if(used)table.needsUpdate=true;
  geometry.setDrawRange(0,used*count);
 }
 return {mesh,update};
}
