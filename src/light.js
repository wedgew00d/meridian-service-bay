// One linear-light material pass shared by the eye and the half-resolution reflection.
const vertex=`
attribute vec3 tint;attribute vec4 panel;attribute float kind;
varying vec3 pos,nrm,base;
varying vec4 uvp;varying float code;
void main(){
 pos=(modelMatrix*vec4(position,1.)).xyz;
 nrm=normalize(mat3(modelMatrix)*normal);
 base=tint;uvp=panel;code=kind;
 gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
}`;
const common=circuitLight+weatherBlock+`
uniform float finalPass,seaMode;
uniform vec4 boostFlux,boostZone,jumpFx,pulseSource,pulseContact,burstLight;
// The world runs relative to the pilot. Reuse the same points for the reflected view.
float pulseLight(vec4 point,vec3 p,vec3 normal,float reach){
 vec3 v=point.xyz-p;
 float d2=dot(v,v);
 float side=max(0.,dot(normal,v)*inversesqrt(.03+d2));
 float w=1./(1.+d2*reach);
 return point.w*w*w*(.25+.75*side);
}
vec3 nearRunner(vec3 p){
 vec2 a=p.xz-boostZone.xy;
 return vec3(dot(a,vec2(boostZone.w,-boostZone.z)),p.y,dot(a,boostZone.zw));
}
vec3 boostLight(vec3 p){
 vec3 r=nearRunner(p);r.x=abs(r.x);r.y-=jumpFx.x;
 vec3 aft=(r-vec3(1.28,9.05,-2.87))*vec3(.41,.34,.51);
 vec3 lower=(r-vec3(2.61,1.15,-.96))*vec3(.52,.42,.37);
 vec3 front=(r-vec3(2.8,1.02,1.54))*vec3(.54,.44,.38);
 return vec3(.03,.53,1.34)*boostFlux.x*(1.52*exp(-dot(aft,aft))+.58*exp(-dot(lower,lower)))+
        vec3(1.72,.45,.044)*boostFlux.y*exp(-dot(front,front));
}
uniform vec3 arcTip,scanTip,scanAxis,ventOrigin,ventAxis;
uniform float workPulse,scanPulse,servoActive,gasPulse,smokePulse;
vec3 serviceLight(vec3 p,vec3 n){
 vec3 r=arcTip-p;
 float d2=dot(r,r);
 float face=.35+.65*abs(dot(n,r))*inversesqrt(d2+.001);
 vec3 arc=vec3(.47,.78,1.22)*workPulse*face*.059/(.012+d2);
 vec3 s=scanTip-p;
 float stripe=dot(s,scanAxis);
 float rr=dot(s,s);
 float mask=exp(-2250.*stripe*stripe);
 return arc+vec3(.045,.75,1.22)*scanPulse*(.048/(.06+rr)+2.35*mask*exp(-5.*rr));
}
uniform float inkOn,inkWidth,celBands,celLight,celTint;
uniform sampler2D legend;
uniform float fullBay,airModel,hazePower;
uniform float rig,reflectionPower,bouncePower,taskPower,shaftPower;
uniform float tm,look,mirrorPass,hasMirror,quality,atmo,ao,lightFX;
uniform mat4 sunVP,mirrorVP,worldFromClip;
uniform sampler2D smap,noiseMap,reflectMap;
uniform vec2 pixels;
float sat(float a){return clamp(a,0.,1.);}
float hash(vec2 p){vec3 p3=fract(p.xyx*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float ns(vec2 p){return texture2D(noiseMap,p).r;}
vec3 offshoreMetal(vec3 c,vec3 base,vec3 n,vec3 v){
 if(seaMode<.5||seaWeather.x>.99999)return c;
 vec3 tint=seaWeather.x*vec3(1.)+seaWeather.y*vec3(.767,.441,.408)+seaWeather.z*vec3(.137,.271,.468)+seaWeather.w*vec3(.43,.608,.691);
 vec3 hi=oceanKey*(max(dot(n,sunSea),0.)*base*.77+.6*pow(max(.0,dot(reflect(-v,n),sunSea)),34.));
 return c*tint+(1.-seaWeather.x)*hi;
}
vec3 offshoreFog(vec3 current){
 if(seaMode<.5)return current;
 return current*seaWeather.x+vec3(.29,.089,.073)*seaWeather.y+vec3(.009,.032,.084)*seaWeather.z+vec3(.114,.192,.227)*seaWeather.w;
}
float cloud(vec2 p){return texture2D(noiseMap,p).g;}
float gauss(float x){return exp(-x*x);}
float shape(float x,float w,float aa){return 1.-smoothstep(w-aa,w+aa,abs(x));}
float quant(float x,float n){float q=x*n;return (floor(q)+smoothstep(.46,.54,fract(q)))/n;}
vec3 haze(vec3 p,vec3 c,float dist){
 float amount=1.-exp(-.011*dist*(.11+smoothstep(16.,38.,dist)*1.7));
 vec3 air=vec3(.077,.109,.143)*(.44+1.22*gauss(p.x*.122));
 if(look>1.5)air*=vec3(.67,.96,1.3);
 if(rig>.5){
   float core=gauss((p.x-.72)*.141)*gauss((p.y-6.)*.115);
   air=mix(vec3(.018,.033,.048),vec3(.131,.209,.279),core)*(.8+.2*step(1.5,look));
   amount*=.74;
   if(airModel>.5)amount*=.78*hazePower;
 }
 if(finalPass>.5&&rig>.5){
   // Atmospheric extinction behind the service arms. Preserve the contrast
   // of nearby steel even when the observer is inside the far gallery.
   float deep=smoothstep(4.,18.,-p.z)*smoothstep(7.,26.,dist);
   float blue=gauss(p.x*.105)*gauss((p.y-7.6)*.111);
   air=mix(air,vec3(.009,.019,.031)+vec3(.019,.035,.051)*blue,deep);
   amount=mix(amount,.585,deep*min(hazePower,1.)*airModel);
 }
 return mix(c,air,amount*atmo*(.68+.32*smoothstep(0.,4.,p.y)));
}
`;
const frag=common+`
uniform sampler2D transfers;
varying vec3 pos,nrm,base;varying vec4 uvp;varying float code;
float shadow(vec3 p,vec3 N,float ndl){
 vec4 clip=sunVP*vec4(p+N*.019,1.);
 vec3 f=.5+.5*clip.xyz;
 if(any(greaterThan(abs(f.xy-.5),vec2(.497))))return 1.;
 float bias=.00033+.00046*(1.-ndl);
 float s=0.;
 for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
  float z=texture2D(smap,f.xy+vec2(float(i),float(j))*.00053).r;
  s+=step(f.z-bias,z);
 }
 return s/9.;
}
vec3 backdrop(vec3 d){
 vec3 axis=normalize(vec3(.832,-.41,-.642));
 vec2 uv=vec2(atan(d.z,d.x),asin(d.y));
 float r=dot(d,axis)-.75;
 vec3 space=vec3(.0019,.0045,.009);
 float star=hash(floor(uv*730.));
 space+=vec3(.78,.86,1.)*step(.997,star)*gauss(length(fract(uv*730.)-.5)*4.)*.93;
 if(finalPass>.5){
   // Project onto the near face of a sphere. Meridians compress towards
   // the limb. A tangent frame keeps the cloud field free of longitude seams.
   float mu=r+.75;
   vec3 normal=normalize(d*(mu-sqrt(max(0.,mu*mu-.5625)))-axis);
   vec3 east=normalize(cross(vec3(0.,1.,0.),axis));
   vec2 st=vec2(dot(normal,east),dot(normal,cross(axis,east)));
   vec2 w=st*vec2(2.46,3.54)+vec2(.21,.49);
   w+=vec2(.18*cloud(w*.85),.146*cloud(w*.74+.31));
   float belt=cloud(w*1.27);
   float storm=cloud(w*vec2(2.34,4.09)+belt*.31);
   float trace=cloud(w*vec2(6.8,11.7)+storm*.16);
   float vapour=cloud(w*vec2(13.,17.)+.253*trace);
   float a=smoothstep(.512,.637,.35*belt+.33*storm+.2*trace+.12*vapour);
   vec3 sea=mix(vec3(.003,.017,.056),vec3(.04,.161,.421),exp(-max(r,0.)*13.));
   vec3 cirrus=vec3(.67,.84,1.)*(.36+1.15*trace+.33*vapour);
   vec3 face=mix(sea,cirrus,a)*(.21+.76*exp(-abs(r)*11.));
   face+=vec3(.03,.226,.618)*exp(-abs(r)*36.);
   return mix(space,face,smoothstep(-.0013,.0015,r))+vec3(.131,.529,1.19)*exp(-abs(r)*119.)+
          vec3(.58,.919,1.26)*exp(-abs(r)*620.);
 }
 vec2 q=uv*vec2(.86,1.06);q.y-=.4*q.x;
 float m=cloud(q*1.3+cloud(q*2.)*.063)*.78+cloud(q*5.)*.22;
 float u=cloud(q*vec2(2.,4.)+m*.16)*.56+cloud(q*vec2(8.,18.)+m*.11)*.28+cloud(q*46.)*.16;
 vec3 ocean=mix(vec3(.014,.042,.12),vec3(.046,.097,.21),smoothstep(.507,.56,m));
 vec3 earth=mix(ocean,vec3(.54,.693,.81),smoothstep(.505,.627,u));
 earth*=.39+.95*exp(-abs(r)*8.);
 earth+=vec3(.077,.35,.81)*exp(-abs(r)*51.);
 return mix(space,earth,smoothstep(-.005,.005,r))+vec3(.18,.71,1.29)*exp(-abs(r)*104.)+vec3(.58,.79,1.)*exp(-abs(r)*420.);
}
vec3 env(vec3 d,vec3 p,float rough){
 // A distant reflection field with long skylights and dark cross beams.
 float t=(18.-p.y)/max(.001,d.y);
 vec2 uv=p.xz+d.xz*t;
 float e=shape(mod(uv.y+3.5,7.)-3.5,1.02+rough*.8,rough*2.);
 float f=shape(mod(uv.x+2.5,5.)-2.5,1.91,rough*1.5)*shape(uv.x,8.4,2.);
 float k=smoothstep(.035,.28,d.y);
 vec3 c=mix(vec3(.021,.029,.04),vec3(.233,.317,.418),k);
 c+=vec3(.82,.91,1.)*k*e*f*(3.6-rough*2.7);
 c+=vec3(.41,.594,.94)*gauss((d.x-.8)*3.)*gauss((d.y-.1)*3.);
 c+=vec3(.86,.42,.141)*gauss((d.y+.15)*21.)*abs(d.x)*.42;
 return c;
}
float lobe(vec3 N,vec3 V,vec3 L,float rough){
 vec3 H=normalize(L+V);
 float a=rough*rough;float a2=a*a;
 float d=max(0.,dot(N,H));float t=(d*a2-d)*d+1.;
 return min(26.,a2/(3.14159*t*t+.00003))*.24;
}
`+stageLight+deckFinish+`
void main(){
 vec3 P=pos;vec3 N=normalize(nrm),V=normalize(cameraPosition-P);float dist=distance(cameraPosition,P);
 float k=floor(code+.5);
 if(k==12.){gl_FragColor=vec4(backdrop(-V)*(startClock<0.?1.:.33+.67*workLights(P)),1.);return;}
 if(k>=18.){gl_FragColor=vec4(startClock<0.?vec3(.012):coreEmission(P,k),1.);return;}
 vec2 uv=abs(N.y)>.7?P.xz:abs(N.x)>.7?P.zy:P.xy;
 float grime=cloud(uv*.48);
 float fine=ns(uv*.186)-.5;
 float rough=.42+(grime-.5)*.33+fine*.083,metal=.09;
 vec3 albedo=base;vec3 glow=vec3(0);
 if(k==14.){
   vec4 mark=texture2D(transfers,uvp.xy);
   if(mark.a<.43||grime+.34*fine<.206)discard;
   albedo=mark.rgb*mark.rgb;
   rough=.563;
 }
 if(k==15.){
   float ink=texture2D(legend,uvp.xy).a;
   if(ink<.47||grime+.32*fine<.175)discard;
   rough=.62;
 }
 // Flat markings on the two gauge faces, kept legible with distance falloff.
 if(k==0.&&fullBay>.5&&N.z>.98){
   vec2 center=P.x<0.?vec2(-10.378,2.172):vec2(14.962,2.172);
   vec2 disk=(P.xy-center)/.127;
   float r=length(disk);
   float theta=atan(disk.x,disk.y);
   float tick=abs(fract(theta*4.775+.5)-.5);
   float arc=step(abs(theta),2.322);
   float dashes=(1.-smoothstep(.041,.097,tick))*arc*step(.612,r)*step(r,.907);
   float mark=max(dashes,step(r,.097));
   if(r<.977&&abs(P.z-(P.x<0.?2.987:.767))<.004){
    albedo=mix(albedo,vec3(.043),mark);
    if(theta>1.56&&theta<2.43&&r>.787)albedo=vec3(.68,.04,.019);
    rough=.56;metal=.076;
   }
 }
 if(k==16.){
   vec2 uv2=vec2(P.x*24.,P.z*13.);
   vec2 v=abs(fract(uv2)-.5);
   float grid=(1.-smoothstep(.29,.43,v.x))*(1.-smoothstep(.22,.41,v.y));
   float coverage=1.-smoothstep(.25,.87,max(fwidth(uv2).x,fwidth(uv2).y));
   albedo*=mix(.67,1.-.81*grid,coverage);metal=.57;rough=.36;
 }
 if(k==1.){metal=.46;rough+=.043;}
 if(k==2.){metal=.89;rough-=.122;}
 if(k==10.){albedo=mix(vec3(.012,.015,.022),vec3(.93,.261,.019),step(.52,fract((uv.x+uv.y*.72)*2.13)));}
 if(k>=3.&&k<=9.){
    float flick=base.b<.05&&base.g<.061?.56+.43*sin(tm*3.+pos.z):1.;
    vec3 radiant=base*(k-2.)*2.2*flick;
    if(rig>.5){
      if(base.b<.23)radiant*=vec3(1.15,.958,.833)*(.09+.68*taskPower);
      else if(pos.y>17.8)radiant*=vec3(.62,.56,.51);
    }
    if(finalPass>.5&&rig>.5){
      if(base.b>.23&&P.y>17.8)radiant*=.068+.41*gauss((P.x+.61)*.24)*gauss((P.z+6.8)*.26);
      else if(P.y>12.&&base.g>.061)radiant*=.31+.76*gauss((P.x-bridgeLamp.x)*.96);
      else if(P.y>.2)radiant*=.71;
      // Standby dims the centre line of the overhead bridge. All banks
      // remain illuminated during the dedicated start-up sequence.
      if(startClock<0.&&abs(P.x)<.4&&abs(P.y-15.156)<.07&&abs(P.z+4.948)<.15)
        radiant*=.032;
    }
    if(startClock>=0.){
      float lit=P.y<.21?bank(P):base.b>.23?workLights(P):.17+.83*bank(P);
      radiant*=lit;
      if(base.b<.21&&P.y>1.)radiant*=1.+1.24*pow(max(0.,cos(startClock*5.17)),9.)*(1.-smoothstep(8.,13.,startClock));
    }
    gl_FragColor=vec4(haze(P,radiant,dist),1.);return;
 }
 vec2 q=uvp.xy*uvp.zw;
 if(uvp.z>.14&&uvp.w>.14){
   vec2 d=min(q,uvp.zw-q);
   float e=min(d.x,d.y);
   float aa=clamp(.65*fwidth(e),.001,.024);
   float edge=1.-smoothstep(.003,.014+aa,e);
   float seam=shape(e-.043,.0045,aa);
   float hole=length(d-vec2(.083));
   float rivet=1.-smoothstep(.018,.025+aa,hole);
   float pin=1.-smoothstep(.006,.012+aa,hole);
   float chip=step(.51,grime+.26*fine)*edge;
   albedo=mix(albedo,vec3(.389,.377,.35),chip*.8);
   albedo*=1.-.38*edge-.419*seam;
   albedo=mix(albedo,vec3(.047,.055,.066),rivet);
   albedo+=.21*pin;rough-=rivet*.127;
   float marks=shape(d.x-.151,.033,aa)*shape(d.y-.193,.053,aa)*step(.41,fract(d.y*44.));
   albedo*=1.-marks*.42;
 }
 if(k==13.&&(deckFX<.5||rig<.5)){
   // Grooves, expansion joints, maintenance covers and yellow runway lines.
   uv=P.xz;vec2 d=abs(fract(uv/vec2(2.35,2.98)+.5)-.5)*vec2(2.35,2.98);
   float e=min(d.x,d.y);
   float aa=clamp(fwidth(e),.002,.033);
   float joint=shape(e,.012,aa);float bevel=shape(e-.024,.009,aa);
   float g=hash(floor(uv/vec2(2.35,2.98)));
   float scratch=cloud(uv*vec2(.27,1.33));
   albedo=vec3(.093,.111,.137)*(.57+.69*g);
   float stripe=shape(abs(P.x)-5.61,.083,aa)+shape(abs(P.x)-5.44,.016,aa);
   stripe+=shape(abs(P.x)-9.51,.081,aa)*step(.51,fract(P.z*.33));
   albedo=mix(albedo,vec3(.86,.39,.046),sat(stripe)*smoothstep(.25,.51,grime+.17*fine));
   float vent=shape(d.x-.264,.173,aa)*shape(d.y-.44,.31,aa)*step(.7,g);
   albedo*=1.-vent*(.42+.5*step(.49,fract(P.z*17.)));
   albedo*=1.-joint*.92;albedo+=.051*bevel;
   rough=clamp(.29+(scratch-.5)*.58+fine*.13+.14*(g-.5)+vent*.32+joint*.29,.13,.78);
   metal=.44;
   vec3 reflected=vec3(.018,.022,.034);
   if(hasMirror>.5){
    vec4 m=mirrorVP*vec4(P,1.);
    vec2 st=m.xy/m.w*.5+.5;
    float b=(scratch-.5)*.081;
    st+=vec2(b*.36,b+fine*.008)*smoothstep(.16,.44,rough);
    float lod=clamp(rough*8.-.92,0.,4.);
    reflected=textureLod(reflectMap,clamp(st,vec2(.002),vec2(.998)),lod).rgb;
   }
   float fr=pow(1.-max(dot(N,V),0.),4.);
   glow+=reflected*(.21+fr*.94)*(1.-rough)*(1.-joint*.97)*(1.-vent*.7);
   vec2 pd=vec2(abs(P.x)-2.42,P.z-.42);
   float contact=max(gauss(length(pd*vec2(.784,.553))),gauss(length(vec2(abs(P.x)-10.29,P.z+3.85))*.68));
   float broad=gauss(length(P.xz*vec2(.153,.26)));
   float occl=1.-.87*contact-.118*broad;
   albedo*=occl;glow*=occl;
   float runway=gauss((abs(P.x)-5.94)*8.)*gauss((mod(P.z+21.105,2.21)-1.105)*2.);
   glow+=vec3(1.,.328,.048)*runway;
 }
 float blemish=cloud(uv*1.7);
 float wear=smoothstep(.633,.696,grime*.49+.41*blemish+fine*.24);
 albedo*=.746+.399*grime+.179*fine+.115*blemish-wear*.31;
 if(k==0.&&P.y>1.23&&P.y<11.54&&abs(P.x)<4.61&&abs(P.z)<2.12){
   float sweep=shape(P.y-(2.4+mod(tm*1.17+2.,10.)),.017,.015)*smoothstep(.28,.74,N.z);
   glow+=vec3(.31,.831,.952)*sweep*.74*smoothstep(.08,.29,mod(tm,14.))*(1.-smoothstep(6.84,7.34,mod(tm,14.)));
 }
 rough=clamp(rough,.127,.85);
 vec3 L=normalize(vec3(-.34,1.,-.39)),B=normalize(vec3(.93,.54,-.21)),F=normalize(vec3(-.55,.86,.46));
 float nl=sat(dot(N,L)),nv=sat(dot(N,V)),nb=sat(dot(N,B)),nf=sat(dot(N,F));
 float s=shadow(P,N,nl);
 float fall=.148+.852*gauss(P.x*.084)*gauss(P.z*.076);
 float uplight=.52+.48*N.y;
 vec3 sky=mix(vec3(.061,.049,.032),vec3(.238,.367,.524),uplight)*(.44+fall*.56);
 float hi=pow(1.-nv,4.);
 vec3 key=vec3(2.71,3.33,4.42)*fall;
 vec3 side=vec3(.339,.538,.776)*(.37+fall*.63);
 vec3 fill=vec3(.56,.454,.347)*(.54+.46*fall);
 vec3 f0=mix(vec3(.052),albedo,metal);
 vec3 R=reflect(-V,N);
 vec3 indirect=env(R,P,rough)*(f0+(1.-f0)*hi*.72)*(1.-rough*.85)*(.026+.68*fall);
 if(k==13.)indirect*=.043;
 vec3 spec=(key*lobe(N,V,L,rough)*s*nl+side*lobe(N,V,B,rough)*nb+fill*lobe(N,V,F,rough)*nf)*f0;
 float fres=pow(1.-nv,3.);
 vec3 rim=vec3(.534,.732,.924)*fres*fall*(.061+3.87*nl*s);
 vec3 diffuse=sky+key*nl*s+side*nb+fill*nf;
 if(k==13.) {diffuse*=.31;spec*=.32;rim*=.003;
    float x=gauss(P.x*.35);
    glow+=vec3(.15,.23,.31)*x*gauss((P.z+2.)*.218);
    glow+=vec3(.219,.117,.026)*shape(abs(P.x)-5.61,.083,.036)*(.34+grime);
    glow+=vec3(.87,.31,.049)*gauss((abs(P.x)-5.938)*13.)*gauss((mod(P.z+20.96,2.21)-1.105)*1.32)*(.4+grime);
   }
 if(rig>.5){
   vec3 gi=rebounded(P,N)*bouncePower;
   float hatch=gate(P);
   float arch=overhead(P);
   float stage=gauss(P.x*.091)*gauss(P.z*.079);
   float lift=gauss((abs(P.x)-8.84)*.32)*gauss((P.z+3.63)*.35);
   float slant=sat(dot(N,normalize(vec3(.853,.3,-.465))));
   vec2 work=taskLight(P,N,R,rough,metal);
   vec3 amber=vec3(1.,.376,.089);
   float barLine=gauss((P.z+6.56)*1.16)*gauss((P.y-13.5)*1.63)*(.27+.73*gauss((mod(P.x+2.,4.)-2.)*1.19));
   float wall=gauss((abs(P.x)-15.46)*.64)+gauss((P.z+20.75)*.67);
   float fixtures=gauss((mod(P.y-3.79+2.635,5.27)-2.635)*2.17)*wall;
   float portal=gauss((P.x-16.1)*1.55)*gauss((abs(P.z+8.)-8.71)*1.31)*gauss((mod(P.y-.106,3.11)-1.555)*1.34);
   float aisle=gauss((abs(P.x)-11.83)*.52)*gauss(P.y*.61);
   vec3 spill=amber*(work.x+taskPower*(barLine*.47+fixtures*.67+portal*1.38+aisle*.66));
   if(fullBay>.5){
    float access=gauss((P.x-9.38)*.63)*gauss((P.z-2.26)*1.57)*gauss((P.y-2.32)*1.107);
    float riser=gauss((P.x+10.56)*.62)*gauss((P.z-2.84)*.64)*gauss((P.y-2.21)*.52);
    float ramp=gauss((P.x+7.93)*1.27)*gauss((P.z+.1)*.568)*gauss((P.y-1.5)*.62);
    spill+=taskPower*vec3(1.,.57,.26)*(access*2.09+.39*riser+.29*ramp)*(.32+.68*sat(N.z+.5*N.y));
    float ambient=gauss((abs(P.x)-10.11)*.45)*gauss((P.z+.81)*.184);
    spill+=vec3(.184,.217,.241)*ambient*(.51+.49*max(0.,N.z));
   }
   float beam=gauss((P.y-14.49-1.5*finalPass)*1.3)*gauss((P.z+7.2-1.62*finalPass)*.62);
   vec3 cold=vec3(.32,.586,.906)*(slant*.86+.064)*hatch;
   vec3 skylight=vec3(3.34,3.72,4.17)*nl*s*(.12+.88*arch);
   vec3 front=vec3(.51,.419,.317)*(nf+.18)*(.096+.93*stage+1.34*lift+.37*beam);
   vec3 reflection=boxReflection(P,R,rough);
   if(deckFX>.5&&alloyPower>0.&&k==2.&&dist<18.){
    float polish=ns(uv*vec2(.038,.76))-.5;
    reflection=brushed(P,R,N,rough,reflection,polish);
    spec*=1.+alloyPower*(.092+.29*polish);
   }
   vec3 schlick=f0+(1.-f0)*hi*.63;
   indirect=reflectionPower*(reflection*(.79+metal*.64)+env(R,P,rough)*(.14+.24*lift))*schlick*(1.-.76*rough);
   diffuse=vec3(.035,.052,.06)+gi*vec3(1.65,1.55,1.24)+cold+skylight+front+spill;
   spec=spec*(.57+.77*stage)+amber*work.y*(f0+.01);
   rim=vec3(.67,.844,1.)*fres*(.03+.87*nl*s*arch+.39*hatch*slant);
   if(k==13.){
     if(deckFX>.5)glow=serviceFloor(P,V,s,gi,spill,albedo);
     else glow=waterline(P,V,albedo,rough,fine,s,gi)+spill*vec3(.115,.1,.09);
     diffuse=spec=indirect=rim=vec3(0.);
   }
 }
 vec3 c=albedo*(1.-metal*.78)*diffuse+indirect+spec+rim+glow;
 if(look>.5){
  float anime=step(1.5,look);
  float band=(nl*s*.432+nb*.248+nf*.26+uplight*.215);
  float value=quant(band,anime>.5?3.:5.);
  vec3 hue=mix(vec3(.107,.182,.38),vec3(1.91,1.627,1.177),value);
  vec3 art=pow(max(albedo,vec3(0.)),vec3(.87))*hue;
  art+=smoothstep(.48,.54,band)*vec3(.17,.152,.099)*albedo;
  art+=vec3(.54,.812,.992)*(k==13.?0.:step(.73,fres))*fall*(.2+.78*nl);
  art+=glow*(1.-anime*.61)+step(.18,spec+indirect*.43)*.21;
  c=mix(c*vec3(1.04,.926,1.037),art,anime>.5?.97:.66);
 }
 if(rig>.5){

 if(inkOn>.5&&look>.5){
   // Keep the hangar behind the subject. Tint unlit steel; leave warning lamps and labels legible.
   float amt=look>1.5?1.:.46;
   float zone=smoothstep(6.,23.,dist);
   float g=dot(c,vec3(.235,.647,.118));
   vec3 celFlat=mix(vec3(.005,.012,.032),vec3(.02,.035,.058),smoothstep(.022,.034,g));
   celFlat=mix(celFlat,vec3(.066,.102,.152),smoothstep(.09,.116,g));
   celFlat=mix(celFlat,vec3(.21,.284,.39),smoothstep(.28,.346,g));
   vec3 paintedWall=mix(c*vec3(.65,.744,.82),celFlat,.5*celTint);
   float safety=smoothstep(1.42,2.13,(albedo.r+.013)/(albedo.b+.013))*smoothstep(.028,.26,albedo.r);
   paintedWall=mix(paintedWall,c*vec3(1.014,.72,.56),safety);
   paintedWall=mix(paintedWall,c,smoothstep(.43,1.,g));
   paintedWall*=1.-.26*zone;
   if(k==13.)paintedWall=mix(c,c*vec3(.37,.51,.838)+vec3(.0,.003,.017),.83*celTint);
   c=mix(c,paintedWall,amt*celBands);
 }
    float peripheral=gauss(P.x*.058)*gauss((P.z+2.)*.038);
    c*=k==13.?1.:.49+.51*peripheral;
    if(look>.5&&k!=13.)c*=.63+.37*fall;
    if(k!=13.)c*=1.-.31*gauss((P.y-14.53-1.5*finalPass)*1.057)*gauss((P.z+7.-1.62*finalPass)*.74);
 }else c*=.212+.788*fall;
 float bounce=gauss((abs(P.x)-11.92)*.64)*gauss((mod(P.y+1.72,4.)-2.)*2.2);
 c+=bounce*(rig>.5?.29*taskPower:1.)*vec3(.21,.093,.033)*(.19+.81*abs(N.x));
 if(finalPass>.5&&rig>.5&&k!=13.){
   float deep=smoothstep(4.,18.,-P.z)*smoothstep(8.,22.,dist);
   float wing=smoothstep(5.9,10.9,abs(P.x))*smoothstep(6.,20.,dist);
   float bridge=gauss((P.z+5.78)*.58)*gauss((P.y-15.98)*.66);
   c*=1.-.57*deep;
   c*=1.-.34*wing;
   c*=1.-.38*bridge;
   float aperture=gauss((P.x-16.86)*.725)*gauss((P.z+15.64)*1.28);
   float strut=gauss((abs(P.x)-11.55)*1.22)*gauss((P.z+14.63)*.282);
   c+=vec3(.142,.249,.37)*aperture*(.18+.82*abs(N.z))*reflectionPower;
   c+=albedo*vec3(.147,.223,.276)*strut*abs(N.x+.24*N.z);
   // Key the cast aluminium of both booms and the suspended hook.
   float arms=gauss((abs(P.x)-8.1)*.449)*gauss((P.z+3.61)*.42)*gauss((P.y-5.1)*.344);
   float hoist=gauss((P.x-bridgeLamp.x)*1.24)*gauss((P.y-12.03)*.87)*gauss((P.z+6.04)*1.75);
   c+=albedo*vec3(.55,.68,.81)*(arms*.79+hoist*1.26)*(.22+.78*sat(dot(N,normalize(vec3(-.55,.67,.51)))));
 }
 if(workPulse+scanPulse>0.)c+=serviceLight(P,N);
 c=haze(P,c,dist);
 if(startClock>=0.){
   vec3 tint=stageTint(P);
   if(k==13.){
    float lane=exp(-pow(abs(abs(P.x)-5.94)*2.14,2.));
    float turn=bank(P);
    tint=mix(tint,vec3(turn*1.5,turn*.94,turn*.37),lane);
    c+=lane*vec3(.37,.123,.014)*turn*exp(-3.8*abs(mod(P.z+21.105,2.21)-1.105));
   }
   c=c*tint+feedLight(P,N,V)*(.15+.52*albedo.r);
 }
 gl_FragColor=vec4(c,1.);
}`;
