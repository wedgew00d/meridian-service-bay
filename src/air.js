// Periodic, seeded value noise. Do not consume the geometry random stream.
function airField(){
 const n=64, field=new Float32Array(n*n*n);
 let state=436;
 const rnd=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
 for(let f=4,amp=.53;f<=64;f*=2,amp*=.54){
   const src=Float32Array.from({length:f**3},rnd),mask=f-1;
   const lut=Array.from({length:n},(_,i)=>{
    const x=i*f/n,k=Math.floor(x),u=x-k;return [k,(k+1)&mask,u*u*(3-2*u)]
   });
   for(let z=0,i=0;z<n;z++)for(let y=0;y<n;y++){
    const [a,b,v]=lut[y],[c,d,w]=lut[z];
    const ac=f*(a+f*c),bc=f*(b+f*c),ad=f*(a+f*d),bd=f*(b+f*d);
    for(let x=0;x<n;x++){
     const [l,h,u]=lut[x];
     const z0=(1-v)*((1-u)*src[ac+l]+u*src[ac+h])+v*((1-u)*src[bc+l]+u*src[bc+h]);
     const z1=(1-v)*((1-u)*src[ad+l]+u*src[ad+h])+v*((1-u)*src[bd+l]+u*src[bd+h]);
     field[i++]+=amp*((1-w)*z0+w*z1);
    }
   }
 }
 const tex=new T.Data3DTexture(Uint8Array.from(field,v=>Math.round(255*T.MathUtils.clamp(v-.047,0,1))),n,n,n);
 tex.format=T.RedFormat;
 tex.minFilter=tex.magFilter=T.LinearFilter;
 tex.wrapS=tex.wrapT=tex.wrapR=T.RepeatWrapping;tex.needsUpdate=true;
 return tex;
}
const airLight=`
float openSky(vec3 p){
 vec3 s=(sunVP*vec4(p,1.)).xyz*.5+.5;
 if(max(abs(s.x-.5),abs(s.y-.5))>.494)return .38;
 return smoothstep(-.004,.002,textureLod(smap,s.xy,0.).r-s.z+.0006);
}
// Skylight coordinates at the ceiling, aligned with the shadow camera.
vec2 skylight(vec3 p){return p.xz-vec2(.34,.39)*(18.24-p.y);}
float slats(vec2 u,float h,float filterWidth){
 float x=(u.x+2.45)/1.08;
 float id=floor(x+.5),dx=x-id;
 float width=.187+.0085*h;
 float stripe=gauss(dx/width)+.26*gauss((dx+.29)/(.055+.005*h));
 stripe=mix(stripe,.42+.009*h,smoothstep(.12,.46,filterWidth));
 float band=.16+.67*gauss((x+.48)*.41)+.88*gauss((x-5.42)*.81)+.36*gauss((x+4.41)*1.07);
 return (.148+stripe)*band*mix(.54+.72*hash(vec2(id+7.,34.17)),.89,smoothstep(.18,.55,filterWidth))*
        (1.-smoothstep(5.5,6.35,abs(x-.17)))*gauss((u.y+7.)/(.94+.026*h));
}`;
const airFS=common+airLight+`
uniform highp sampler3D turbulence;
uniform sampler2D dep;
uniform vec3 eye;
uniform float steamPower,ventAge;
varying vec2 v;
float fb(vec3 p){return textureLod(turbulence,p,0.).r;}
vec2 bounds(vec3 o,vec3 d,vec3 halfSize,float hit){
 vec3 inv=1./mix(d,vec3(.00001),lessThan(abs(d),vec3(.00001)));
 vec3 mid=-o*inv,span=halfSize*abs(inv),a=mid-span,b=mid+span;
 return vec2(max(max(a.x,a.y),max(0.,a.z)),min(min(b.x,b.y),min(hit,b.z)));
}
// Velocity varies with height. Each stream swells and trails off as it rises.
vec2 outlet(float id){
 return mix(vec2(-.39,-2.14),vec2(4.45*id,-1.16-.63*id),abs(id));
}
`+vapourFS+`
float vapour(vec3 p,float id){
 float side=abs(id),h=p.y,t=tm;
 float phase=2.38*id+.7*side;
 vec2 mid=outlet(id);
 float age=t-h*1.38;
 float surge=.5+.5*sin(age*1.34+phase+1.);
 float life=1.-smoothstep(1.12,3.24-.54*side,h);
 float drift=.12*sin(t*1.27-h*2.4+phase)+(.18+.18*sin(t*.64-h*.7))*h;
 vec2 r=p.xz-mid-vec2(drift*(id*.73-.44),.16*sin(h*2.+phase-.86*t));
 float w=.161+.152*h+.082*surge;
 vec3 q=p*vec3(.57,.5,.57)+vec3(age*.036,-t*.267,t*.026);
 float low=fb(p*.12+vec3(t*.018,-t*.046,-.024*t));
 if(life<.001||dot(r,r)>8.*w*w+.08)return 0.;
 vec2 eddy=vec2(fb(q*.64),fb(q.yzx*.59+.38))-.5;
 r+=eddy*(.71+h*.51);
 vec3 flow=q+vec3(eddy.x,low-.5,eddy.y)*.39;
 float mist=.59*fb(flow)+.28*fb(flow*2.27+vec3(.1,t*.083,.4))+.13*fb(flow*4.8);
 float detail=smoothstep(.413,.602,mist+.097*(low-.5));
 float rr=dot(r,r)/(w*w);
 float jet=exp(-rr*.83)*(.098+1.97*detail*detail)*life*(.68+.64*surge)*(1.39-.66*side);
 return jet*(1.-smoothstep(1.22,1.64,length(p.xz-mid)));
}
uniform vec2 yardOffset;
uniform int trailCount;
uniform float rangeMode;
uniform vec4 trailA[32],trailB[32];
// Clip each expanding ellipsoid against the actual surface. Extinction
// is integrated only on the visible chord. A gust can't delete an old wake.
void wakes(vec3 ray,float depth,inout vec3 L,inout float through){
 for(int i=0;i<32;++i){
  if(i>=trailCount)break;
  vec4 a=trailA[i],b=trailB[i];
  float t=a.w,age=sqrt(t),ring=step(1.5,b.w),blast=step(.5,b.w);
  float size=mix(.73,1.18,blast);
  float radius=1.28*size+age*mix(2.65,7.9,ring);
  vec3 c=a.xyz,origin=c;
  if(rangeMode>1.5)origin.xz+=yardOffset;
  float seed=dot(origin.xz,vec2(.745,-1.279));
  c.xz+=vec2(-b.y,b.x)*(.56+.71*age)*sin(seed);
  c.xz+=b.xy*(.74+age*1.47)+vec2(.97,-.47)*t;
  c.y+=mix(.77,.27,ring)+t*mix(1.55,.74,ring)+age*.4*sin(seed);
  vec3 inv=1./vec3(radius,(.78+1.66*age)*mix(size,.71,ring),radius);
  vec3 dir=ray*inv,o=(eye-c)*inv;
  float dd=dot(dir,dir),l=-dot(o,dir)/dd;
  vec3 axis=o+dir*l;
  float rr=1.-dot(axis,axis);
  if(rr<=0.)continue;
  float halfSpan=sqrt(rr/dd);
  float start=max(l-halfSpan,0.),end=min(depth,l+halfSpan);
  if(end<=start)continue;
  float stride=(end-start)*.125,mass=0.,brightness=0.;
  for(int j=0;j<8;++j){
   vec3 q=eye+ray*(start+(float(j)+.5)*stride)-c;
   vec3 cell=q*inv;
   vec3 flow=q*(.142-.045*age)+origin*.107+vec3(t*.19,-t*.37,t*.08);
   float eddy=fb(flow*.8)-.5;
   cell.y-=.91*eddy;
   cell.xz+=b.xy*(.34*eddy-.07);
   float shell=max(0.,1.-dot(cell,cell));
   if(ring>.5){
    float band=(length(q.xz)-radius*.76)/(.56+age*1.45)-1.18*eddy;
    shell=max(0.,1.-cell.y*cell.y-band*band);
   }
   float curl=fb(flow.yzx*.63)-.5;
   float n=.65*fb(flow+vec3(curl,eddy,-curl)*.44)+.35*fb(flow*2.67-curl*.35);
   float rho=shell*shell*(.053+2.3*smoothstep(.436,.617,n))*
     smoothstep(.0,.33,q.y+c.y);
   mass+=rho;
   brightness+=rho*(.79+.55*cell.y+.76*curl);
  }
  float fade=smoothstep(0.,.037,t)*(1.-smoothstep(.08,1.,t));
  float opacity=1.-exp(-mass*stride*fade*b.z*(.89+.37*ring)/(1.+1.68*t));
  // Let the two wet spray fans read through the older central exhaust.
  if(seaMode>.5)opacity*=mix(.21+.41*ring,1.,smoothstep(.3,3.,a.y));
  vec3 tint=vec3(.53,.68,.81)*brightness/max(.001,mass);
  tint+=vec3(.14,.57,1.)*(1.-ring)*exp(-9.*t);
  L+=through*opacity*tint;
  through*=1.-opacity;
 }
}
void main(){
 vec4 world=worldFromClip*vec4(v*2.-1.,texture2D(dep,v).r*2.-1.,1.);
 vec3 delta=world.xyz/world.w-eye;
 float hit=length(delta);
 vec3 d=delta/max(hit,.001);
 float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 vec3 L=vec3(0.);
 float through=1.;
 if(trailCount>0)wakes(d,hit,L,through);
 if(rangeMode>1.5){gl_FragColor=vec4(sqrt(max(L,vec3(0.))),through);return;}
 vec3 sun=normalize(vec3(-.34,1.,-.39));
 // March a sheared box around the skylights, not the whole frustum.
 vec2 span=bounds(vec3(skylight(eye)+vec2(2.,9.12),eye.y-9.13),
                  vec3(d.xz+vec2(.34,.39)*d.y,d.y),vec3(8.65,5.46,9.13),hit);
 if(span.y>span.x&&shaftPower>0.){
   float sum=0.,veil=0.;
   int n=quality>.5?30:16;
   float inc=(span.y-span.x)/float(n);
   for(int i=0;i<30;i++){
    if(i>=n)break;
    vec3 p=eye+d*(span.x+(float(i)+.29+jitter*.42)*inc);
    float h=18.24-p.y;
    vec2 u=skylight(p);
    float light=openSky(p);
    float depth=fb(p*.051+vec3(.013*tm,-.006*tm,.002*tm));
    float air=(.31+depth*1.4)*(.33+.67*light)*smoothstep(.1,2.79,length(eye-p));
    float footprint=inc*abs(d.x+.34*d.y);
    float grille=slats(u,h,footprint)+.48*slats(u+vec2(1.71,4.3),h,footprint);
    if(finalPass>.5){
     // Two banks, behind the AT-12. A quiet central gap reveals the neck.
     float bankL=gauss((u.x+6.28)/(1.32+.04*h));
     float bankR=gauss((u.x-2.88)/(1.06+.041*h));
     float gap=gauss((u.y+10.47)*.677);
     float bars=.29+.71*gauss((fract((u.x+.4)*.947)-.5)/(.226+.009*h));
     grille=.41*grille+gap*bars*(1.21*bankL+.781*bankR);
     air*=.59+.41*smoothstep(1.,9.,p.y);
    }
    sum+=grille*air*(.16+.94*smoothstep(1.,14.,p.y));
    veil+=gauss((u.x+2.)*.15)*gauss((u.y+9.35)*.276)*air*(.25+.75*gauss((p.y-12.)*.119));
   }
   float phase=(.77+.46*pow(max(0.,dot(d,sun)),4.))*mix(.69,1.,smoothstep(.17,.7,abs(d.z)));
   L+=vec3(.54,.747,.966)*inc*(.263*sum+.021*veil)*phase*shaftPower;
 }
 // Local optical depth. Clip the march at the opaque surface under this pixel.
 if(steamPower>0.){
  span=bounds(eye-vec3(0.,.61,-1.38),d,vec3(7.9,.61,5.26),hit);
  if(span.y>span.x){
   float inc=(span.y-span.x)/10.;
   for(int i=0;i<10;i++){
    vec3 p=eye+d*(span.x+(float(i)+.31+.38*jitter)*inc);
    float n=fb(p*.19+vec3(tm*.031,-tm*.054,.021*tm));
    float carpet=gauss((p.z+1.51)*.37)*gauss(p.x*.159)*gauss((p.y-.14)*2.65);
    float T=exp(-inc*.125*steamPower*carpet*(.15+1.47*smoothstep(.35,.689,n)));
    float glow=gauss((abs(p.x)-5.68)*1.86)*gauss(p.y*1.55);
    if(finalPass>.5)T=pow(T,1.53);
    vec3 c=vec3(.289,.365,.465)+vec3(.54,.165,.016)*glow*taskPower;
    L+=through*(1.-T)*c;
    through*=T;
   }
  }
  // March only the individual purge boxes, nearest first.
  for(int j=0;j<3;j++){
   float id=(float(j)-1.)*(d.x<0.?-1.:1.);
   if(volumeOn>.5){fieldMarch(L,through,d,id,hit,jitter);continue;}
   vec2 c=outlet(id);
   span=bounds(eye-vec3(c.x,1.7,c.y),d,vec3(1.66,1.7,1.66),hit);
   if(span.y<=span.x)continue;
   int n=quality>.5?26:13;
   float inc=(span.y-span.x)/float(n);
   for(int i=0;i<26;i++){
    if(i>=n)break;
    vec3 p=eye+d*(span.x+(float(i)+.32+.36*jitter)*inc);
    float density=vapour(p,id);
    if(density<.003)continue;
    float T=exp(-density*inc*1.72*steamPower);
    vec3 tint=vec3(.481,.571,.698)*(.69+.49*openSky(p));
    L+=through*(1.-T)*tint;
    through*=T;
   }
  }
 }
 // Wash rolls out along the deck. Sample the pressure-projected
 // vapour cache in two diverging lanes, clipped by the opaque depth.
 if(jumpFx.w>.5&&boostFlux.z>.001&&steamPower>0.){
  // An expanding wall jet rolls back at the upper lip. Warp the ring
  // in world space, then sample all three slices of the vapour atlas.
  vec3 o=nearRunner(eye),rd=nearRunner(eye+d)-o;
  float age=jumpFx.z,rad=jumpFx.y;
  vec2 path=bounds(o-vec3(0.,1.48,0.),rd,vec3(rad+2.9,1.48,rad+2.9),hit);
  if(path.y>path.x){
   int steps=quality>.5?38:23;
   float inc=(path.y-path.x)/float(steps);
   for(int i=0;i<38;i++){
    if(i>=steps)break;
    vec3 p=o+rd*(path.x+(float(i)+.39+.21*jitter)*inc);
    float r=length(p.xz),h=p.y,b=r-rad;
    if(r<.2||b>2.82||b< -4.65)continue;
    vec2 dir=p.xz/max(r,.2);
    vec3 field=vec3(.58*p.x-.8*dir.x*age,.89*h-age,.58*p.z-.8*dir.y*age);
    float eddy=fb(field*.68)-.5;
    float phase=b*2.15-age*6.3+4.1*eddy;
    float roll=.29*sin(phase)+.61*eddy;
    float x=(b+.37*sin(4.*h-age*5.)+1.95*eddy)/(.71+age*.72);
    float y=(h-.37-.42*age-roll)/(.44+.48*age);
    float front=exp(-x*x-y*y);
    float skirt=.35*exp(-.39*(b+1.6)*(b+1.6)-6.6*h*h);
    float k=(front+skirt)*smoothstep(.34,1.7,r)*(1.-smoothstep(1.72,2.91,h));
    if(k<.003)continue;
    float n=.64*fb(field*1.44+roll)+.36*fb(field*3.7+eddy);
    float cloud=rho(vec3((1.5+sin(phase)+.23*x)/3.,clamp(.06+.24*h+.13*eddy,.02,.48),.5+.37*dir.y));
    float den=k*(.076+.85*smoothstep(.38,.65,n)+cloud*1.9)*boostFlux.z;
    float opacity=1.-exp(-inc*1.72*den*steamPower);
    vec3 tint=vec3(.37,.50,.64)*(.52+n+eddy*.49)+vec3(.085,.47,1.18)*boostFlux.x+
      vec3(1.,.44,.12)*(.38*boostFlux.y+.26*boostFlux.w+.12*max(0.,dir.x));
    L+=through*tint*opacity;
    through*=1.-opacity;
   }
  }
 }else if(boostFlux.z>.001&&steamPower>0.){
  vec3 o=nearRunner(eye),rd=nearRunner(eye+d)-o;
  vec2 path=bounds(o-vec3(0.,1.47,-2.),rd,vec3(6.9,1.47,8.5),hit);
  if(path.y>path.x){
   int steps=quality>.5?29:16;
   float inc=(path.y-path.x)/float(steps);
   for(int i=0;i<29;i++){
    if(i>=steps)break;
    vec3 p=o+rd*(path.x+(float(i)+.34+.32*jitter)*inc);
    float side=sign(p.x),z=-p.z,tail=max(z,0.),h=p.y;
    float band=abs(p.x)-2.42-min(2.85,.27*tail);
    float radius=.86+.109*tail+.67*boostFlux.w;
    if(abs(band)>radius*2.5||h>2.88)continue;
    float forward=boostFlux.y;
    vec3 flow=vec3(band*.35,h*.77,z*.23-tm*.91+side*.41);
    float curl=fb(flow)-.5;
    float roll=sin(h*3.5+tm*4.-tail*.85+2.*curl);
    float height=.34+.096*tail+.25*roll+.16*boostFlux.w;
    float a=(band+.48*roll+.87*curl)/radius;
    float b=(h-height-.92*curl)/(.47+.062*tail);
    float k=exp(-a*a-b*b)*(1.-smoothstep(5.,10.25,z))*
     smoothstep(-2.6-3.2*forward,-.61,z)*(1.-smoothstep(2.,2.89,h));
    if(k<.004)continue;
    vec3 cell=vec3(.5+.127*a,.06+.65*h,.5+.32*sin(.99*z-tm*2.6+curl));
    float billow=rho(vec3((cell.x+1.+side)/3.,min(.49,cell.y*.5),cell.z));
    float n=.61*fb(flow*1.23+curl*.64)+.39*fb(flow*2.68+vec3(0.,-.63*tm,.11));
    float mass=k*(.040+.63*smoothstep(.415,.615,n)+billow*1.96)*boostFlux.z;
    float absorb=exp(-inc*mass*1.67*steamPower);
    vec3 tint=vec3(.36,.48,.61)*(.52+n+.45*curl)+
      vec3(.105,.58,1.46)*boostFlux.x*exp(-.104*z*z)+
      vec3(1.6,.53,.104)*forward*exp(-.19*(z+1.3)*(z+1.3));
    L+=through*tint*(1.-absorb);
    through*=absorb;
   }
  }
 }
 // Bounded, depth-terminated jets. A pulse travels along the vent, then curls upward.
 for(int j=0;j<2;j++){
  bool hot=j==0;
  float gain=steamPower*(hot?smokePulse:gasPulse);
  if(gain<.001)continue;
  vec3 origin=hot?arcTip:ventOrigin;
  vec3 axis=hot?normalize(vec3(.33,1.,.162)):ventAxis;
  vec3 center=origin+axis*(hot?.87:1.25)+vec3(0.,hot?.15:.58,0.);
  vec3 ext=hot?vec3(1.13,1.38,1.08):vec3(2.62,2.25,2.11);
  span=bounds(eye-center,d,ext,hit);
  if(span.y<=span.x)continue;
  int samples=quality>.5?23:13;
  float stepLen=(span.y-span.x)/float(samples);
  float elapsed=ventAge;
  for(int i=0;i<23;i++){
   if(i>=samples)break;
   vec3 p=eye+d*(span.x+(float(i)+.31+.38*jitter)*stepLen);
   vec3 r=p-origin;
   float h=dot(r,axis);
   if(h<-.09||h>(hot?1.94:3.37))continue;
   float a=elapsed-h*.26;
   float plume=hot?1.-smoothstep(.86,1.94,h):smoothstep(-.1,.1,a)*(1.-smoothstep(.46,1.98,a))*(1.-smoothstep(1.88,3.37,h));
   if(plume<.003)continue;
   vec3 off=r-axis*h;
   if(!hot)off.y-=.123*h*h+.23*max(0.,a-.68);
   float radius=hot?.091+.193*h:.128+.219*h+.13*max(0.,a);
   if(dot(off,off)>radius*radius*7.)continue;
   vec3 uv=(r-axis*(hot?.8:1.67)*tm)*.47+vec3(.0,-.12*tm,0.);
   vec3 swirl=vec3(fb(uv*.65),fb(uv.yzx*.57+.4),fb(uv.zxy*.68+.2))-.5;
   off+=swirl*(.26+h*.68);
   uv+=swirl*.39;
   float shape=exp(-dot(off,off)/(radius*radius));
   float cloud=.52*fb(uv)+.32*fb(uv*2.33)+.16*fb(uv*4.58);
   float density=shape*plume*(.12+2.15*smoothstep(.383,.624,cloud));
   float T=exp(-density*gain*stepLen*(hot?1.41:2.31));
   vec3 tint=vec3(.59,.71,.83)*(.55+.5*openSky(p));
   if(hot)tint+=vec3(.62,1.,1.63)*workPulse*exp(-h*3.);
   L+=through*(1.-T)*tint;
   through*=T;
  }
 }
 if(startClock>=0.){
  L*=mix(vec3(.15,.39,.65),vec3(.97,1.02,1.12),workLights(eye));
  L+=vec3(.04,.48,.8)*eyeLight.y*(1.-through);
 }
 gl_FragColor=vec4(sqrt(max(L,vec3(0.))),through);
}`;
// The particles share the opaque pass depth buffer. No camera-locked overlay.
function dustCloud(){
 const count=3900, positions=new Float32Array(count*3), attrib=new Float32Array(count*3);
 let state=197;
 const rng=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
 for(let i=0;i<count;i++){
   positions.set([22*rng()-11,.4+15.8*rng(),31*rng()-15],3*i);
   attrib.set([rng()*6.283,rng(),rng()],3*i);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.BufferAttribute(positions,3));
 geo.setAttribute('aSeed',new T.BufferAttribute(attrib,3));
 const mat=new T.ShaderMaterial({uniforms,blending:T.AdditiveBlending,depthWrite:false,transparent:true,
  vertexShader:common+airLight+`
   attribute vec3 aSeed;
   varying vec3 sparkle;
   uniform float dustPower;
   void main(){
    float q=aSeed.x,t=.35*tm*(.62+.5*aSeed.y);
    vec3 p=position+.37*vec3(sin(t+q)+.35*cos(t*2.73),.63*sin(1.42*t+q),cos(.84*t+q));
    vec4 pt=modelViewMatrix*vec4(p,1.);
    float z=-pt.z;
    float size=(.014+.041*pow(aSeed.z,4.))*pixels.y*projectionMatrix[1][1]*.5/max(.1,z);
    float lit=openSky(p);
    float light=slats(skylight(p),18.24-p.y,0.);
    float age=smoothstep(.68,2.4,z)*(1.-smoothstep(14.,28.,z));
    float a=(.044+.16*lit+2.71*light)*(.38+.62*aSeed.y)*age;
    float focus=1.+1.45*(1.-smoothstep(.8,4.,z));
    float diameter=clamp(size*focus,1.65,11.);
    sparkle=vec3(.78,.87,1.)*dustPower*a*min(1.,size*size/(diameter*diameter))*(look>1.5?.39:1.);
    gl_Position=projectionMatrix*pt;
    gl_PointSize=diameter;
   }`,
  fragmentShader:`varying vec3 sparkle;
   void main(){vec2 a=gl_PointCoord*2.-1.;float r=dot(a,a);
    gl_FragColor=vec4(sparkle*max(0.,exp(-r*3.6)-.028),1.);
   }`});
 const cloud=new T.Points(geo,mat);cloud.frustumCulled=false;
 const layer=new T.Scene();layer.add(cloud);return layer;
}
