// AT-12 v0.3.0. All masks live on the part. Only illumination depends on the eye.
const unitVS=`
attribute vec3 tint,form;attribute vec4 panel,stock;attribute float kind;
varying vec3 pos,nrm,base,link,axis,toolNormal;
varying vec4 uvp,tag;varying float code;
void main(){
 pos=(modelMatrix*vec4(position,1.)).xyz;
 nrm=normalize(transpose(mat3(viewMatrix))*normalMatrix*form);
 toolNormal=normal;link=position;axis=form;
 base=tint;uvp=panel;code=kind;tag=stock;
 #ifdef CARMINE
 float part=kind>=20.?kind-20.:kind;
 // Black oxide, red leading armour and hot navigation lights. Use part-space
 // colour and stock wear so the markings stay with the shells in motion.
 if(part>=3.&&part<=9.)base=vec3(1.28,.014,.036);
 if(part<.5){
  float value=clamp(.22+.88*tint.g,0.,1.);
  float side=abs(position.x);
  bool wing=kind>=20.&&position.x>1.28;
  bool redPlate=(kind<20.&&((position.y>8.73&&side>1.89)||
   (position.y>7.78&&side<1.5&&position.z>.36)||
   (position.y>1.2&&position.y<4.24&&position.z>.46)))||wing||
   tint.r>1.65*tint.g;
  base=redPlate?vec3(.69,.019,.024)*value:vec3(.062,.076,.106)*(.41+.76*value);
 }
 #endif
 #ifdef PRINT_MAPS
 gl_Position=vec4(uv*2.-1.,0.,1.);
 #else
 gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
 #endif
}`;
const unitFS=`
varying vec3 link,axis,toolNormal;
varying vec4 tag;
uniform sampler2D outlineMap,scores;
uniform highp sampler3D shellField;
uniform float useLevel,strip,diagnostic,stableEdge,edgeAA,cinema;
uniform mat4 inRestPose;
#ifdef CARMINE
uniform vec2 aceHeat; // overdrive envelope, moving ignition front
#endif
uniform vec3 guardPulse; // gain, depleted, recharge age
uniform vec4 guardA,guardB;
uniform float breachAge,scarCount;
uniform vec4 scarField[3];
vec4 fetchTool(int index,int row){return texelFetch(outlineMap,ivec2(index,row),0);}
// Minimum distance to segments in the original polygon, including concave ends.
// Resolves the chamfer and the edge of the enamel separately.
void measure(vec2 p,float dirt,out float edge,out float bolt,out float streak,out float variation){
 edge=1.;bolt=streak=variation=0.;
 int row=int(floor(tag.z+.5));
 if(row>0){
  vec4 spec=fetchTool(0,row);
  vec2 up=fetchTool(1,row).xy;
  float res=3.;
  for(int j=0;j<16;j++){
   if(j>=int(spec.x))break;
   vec4 line=fetchTool(j+2,row);
   vec2 h=p-line.xy;
   h-=line.zw*sat(dot(h,line.zw)/max(.000001,dot(line.zw,line.zw)));
   res=min(res,dot(h,h));
  }
  edge=max(0.,sqrt(res)-spec.z-.008)+max(0.,-tag.w-spec.z)*.57;
  variation=spec.w;
  for(int j=0;j<14;j++){
   if(j>=int(spec.y))break;
   vec4 a=fetchTool(18+j,row);
   vec2 d=a.xy-p;
   float r=a.z;
   float delta=max(0.,length(d)-r);
   bolt=max(bolt,exp(-delta*1.18/r)*a.w);
   float down=dot(d,up),side=dot(d,vec2(up.y,-up.x));
   float t=down/(r*(8.+4.*a.w));
   float mark=gauss((side+(dirt-.5)*.024)/(.004+r*(.6-.37*sat(t))));
   mark*=smoothstep(.28,.72,down/r)*(1.-smoothstep(.18,1.,t))*a.w;
   streak=max(streak,mark);
  }
 }else if(row<=-10){
   vec2 d=min(p,vec2(-tag.z-10.,tag.w)-p);
   edge=.012+max(0.,min(d.x,d.y));
 }
}
vec2 volume(vec3 p){
 vec3 q=(p*14.+vec3(72.,10.,40.))/vec3(144.,192.,80.);
 vec4 f=texture(shellField,q);return mix(f.xy,f.zw,strip);
}
vec3 relief(vec3 n,vec3 p,float height){
 vec3 u=dFdx(p),v=dFdy(p),r1=cross(v,n),r2=cross(n,u);
 float d=dot(u,r1);
 vec3 slope=sign(d)*(dFdx(height)*r1+dFdy(height)*r2)/max(abs(d),.00000005);
 return normalize(n-slope*min(1.,.29/max(.001,length(slope))));
}
vec3 bayCards(vec3 R,vec3 p,float blur){
 // A line of high portals and two maintenance bays. Convolve their edges
 // with the roughness instead of placing white streaks on the object.
 float w=blur*blur;
 vec3 c=env(R,p,blur)*vec3(.79,.86,.97);
 float up=smoothstep(-.09-w,.13+w,R.y);
 vec2 side=vec2(R.x,R.z);
 float window=shape(dot(side,vec2(.8,.6))-.075,.123,.044+w*1.8);
 float height=smoothstep(-.48-w,-.19+w,R.y)*(1.-smoothstep(.48-w,.64+w,R.y));
 c+=vec3(1.36,1.69,1.96)*height*window*(1.-blur);
 float stripA=shape(R.z-.46+p.z*.043,.051,.013+w);
 float stripB=shape(R.x+.45+p.x*.038,.065,.015+.74*w);
 c+=vec3(2.1,2.48,2.71)*(.31+.69*up)*(stripA+.81*stripB)*height*(1.-blur);
 float rail=shape(R.y+.176-p.y*.015,.012,.018+w*.65)*height;
 c+=vec3(1.72,.68,.145)*rail*(1.-blur)*(.42+.58*abs(R.z));
 return c;
}
// A travelling band on the existing paint. Panel space follows each animated
// piece, so a hex never swims with the camera or bridges a gap in the rig.
float guardFront(vec4 hit){
 float r=length((link-hit.xyz)*vec3(1.,.84,1.));
 float d=hit.w*24.-r;
 return smoothstep(-1.25,.16,d)*(1.-smoothstep(.40,4.25,d))*(1.-smoothstep(.38,.62,hit.w));
}
vec3 guardFinish(vec3 c,vec2 st,float paint,float edgeWear){
 vec2 p=st/.588,period=vec2(1.7320508,1.);
 vec2 a=mod(p,period)-.5*period,b=mod(p+.5*period,period)-.5*period;
 vec2 h=dot(a,a)<dot(b,b)?a:b;
 vec2 g=abs(h);
 float radius=max(g.y,dot(g,vec2(.8660254,.5)));
 float width=max(.006,.5*max(length(dFdx(p)),length(dFdy(p))));
 float detail=1.-smoothstep(.09,.29,width);
 float band=abs(radius-.452);
 float line=((1.-smoothstep(.008,.033+width,band))*min(1.,.046/width))*detail;
 float halo=exp(-band*15.)*detail;
 float hit=max(guardFront(guardA),guardFront(guardB));
 float fill=.53*(1.-smoothstep(.28,2.52,abs(guardPulse.z*36.-link.y)));
 vec2 id=floor((p-h)*2./period+.5);
 float cell=fract(sin(dot(id,vec2(14.31,6.73)))*723.75);
 if(guardPulse.y>.5)hit*=1.-smoothstep(.10+.22*cell,.2+.22*cell,guardA.w);
 float strength=guardPulse.x*max(hit,fill)*mix(.17,1.,paint)*(1.-.48*edgeWear);
 vec3 under=c*vec3(.08,.30,.76)+vec3(.002,.032,.208);
 vec3 glow=mix(vec3(.025,.82,4.6),vec3(.12,1.64,2.3),step(0.001,fill));
 #ifdef CARMINE
 under=c*vec3(.81,.24,.32)+vec3(.11,.008,.021);
 glow=mix(vec3(3.6,.043,.18),vec3(3.3,.58,.06),step(.001,fill));
 #endif
 if(breachAge>=0.){
  float tick=breachAge-.13*cell;
  float pop=smoothstep(-.04,.025,tick)*(1.-smoothstep(.06,.31,tick));
  strength=max(strength,pop*guardPulse.x*(.28+.67*cell)*mix(.08,1.,paint));
  glow*=1.43;
 }
 return mix(c,under,strength*.78)+strength*glow*(1.18*line+.21*halo+.016)*(.75+.43*cell);
}
// Bind space keeps the cuts attached when the torso rotates or the shoulder
// rises. Hot metal cools into a fine silver ridge and a blackened groove.
vec3 scarFinish(vec3 c,float coat){
 for(int i=0;i<3;i++){
  if(float(i)>=scarCount)break;
  vec4 s=scarField[i];
  vec2 p=link.xy-s.xy;
  float u=(p.x+s.z*p.y)*.81;
  float v=p.y-p.x*s.z;
  float edgeNoise=.029*sin(13.*u+s.x)+.016*sin(29.*u+link.z*2.);
  float y=v+edgeNoise+.06*sin(4.*u);
  float aa=clamp(.42*fwidth(y),.02,.17);
  float fade=(1.-smoothstep(.85,2.72,abs(u)))*(1.-smoothstep(1.6,2.95,abs(link.z)));
  float mask=fade*coat*(.58+.42*smoothstep(.04,.42,abs(s.z)));
  float width=.057+.048*sin(u*9.)*.48;
  float cut=1.-smoothstep(width,width+aa,abs(y));
  float chip=1.-smoothstep(.017,.041+aa,abs(y-width-.072));
  float soot=exp(-4.9*abs(y));
  float heat=exp(-3.6*s.w);
  c=mix(c,c*.28,mask*soot);
  c=mix(c,vec3(.027,.022,.027),cut*mask*.94);
  c+=vec3(.27,.30,.34)*mask*chip;
  c+=vec3(4.2,.68,.048)*mask*heat*(.78*cut+.42*soot);
 }
 return c;
}
void main(){
 bool accessory=code>=20.;
 float k=floor(code+.5)-(accessory?20.:0.);
 vec3 P=pos,N=normalize(nrm),V=normalize(cameraPosition-P);
 float dist=distance(P,cameraPosition);
 if(k>=3.&&k<=9.){
   if(diagnostic>.5){gl_FragColor=vec4(0.,0.,0.,1.);return;}
   float flick=base.b<.05&&base.g<.061?.56+.43*sin(tm*3.+pos.z):1.;
   vec3 energy=base*(k-2.)*2.2*flick;
   if(startClock>=0.){
     if(base.b>.53){
      float u=link.x;
      float lead=eyeLight.x*.67;
      float sweep=exp(-abs(abs(u)-lead)*39.);
      float gate=1.-smoothstep(lead-.035,lead+.035,abs(u));
      float strip=.78+.22*smoothstep(.05,.2,fract(u*46.));
      float core=exp(-abs(u-.237*sin(startClock*2.4))*34.);
      energy=vec3(.005,.022,.031)+vec3(.026,.773,1.2)*eyeLight.x*(strip*gate*2.67+sweep*12.+eyeLight.y*17.+core*2.43);
     }else energy*=smoothstep(1.56,2.61,startClock);
   }
   gl_FragColor=vec4(haze(P,energy,dist),1.);return;
 }
 vec3 rest=(inRestPose*vec4(P,1.)).xyz;
 vec3 restN=normalize(mat3(inRestPose)*N);
 if(servoActive>.5 && (link.y>3.||(labActive>.5&&abs(link.x)>1.))){rest=link;restN=normalize(axis);}
 vec3 major=abs(toolNormal);
 vec2 st=major.y>max(major.x,major.z)?link.xz:major.x>major.z?link.zy:link.xy;
 float third=major.y>max(major.x,major.z)?link.y:major.x>major.z?link.x:link.z;
 float turned=1.-step(.5,abs(tag.z+4.));
 // Shear to break repetition on parallel plates. Same local coordinates on the pivoting head.
 vec2 uv=st+third*vec2(.179,.094);
 if(turned>.5)uv=tag.xy+vec2(.73,.29)+link.y*.034;
 vec2 cutUV=turned>.5?tag.xy:uv;
 float cell=cloud(uv*.31+vec2(.37,.23));
 float mottle=cloud(uv*.947+cell*.068);
 float dents=cloud(uv*4.79+mottle*.139);
 float grit=ns(uv*.347)-.5;
 float fleck=ns(uv*.933)-.5;
 float hairline=ns(cutUV*vec2(.039,1.51))-.5;
 float scratch=texture2D(scores,uv*.76).r;
 float footprint=length(fwidth(link));
 float micro=1.-smoothstep(.009,.039,footprint);
 float aa=min(.11,footprint*2.3);
 float variation,edge,bolt,streak;
 measure(tag.xy,dents,edge,bolt,streak,variation);
 float e=exp(-edge*25.);
 float fineEdge=exp(-edge*136.);
 float primer,chip;
 float orange=step(base.g*2.3,base.r)*step(.19,base.r);
 float painted=1.-step(.5,k);
 float decal=step(13.5,k);
 float steel=step(1.5,k)*(1.-decal);
 float wet=1.-painted-decal;
 float height=0.;
 float low=1.-smoothstep(.13,2.98,rest.y);
 float soft=1.-step(1.5,look)*.48;
 float amount=useLevel*soft;
 float stress=amount*(.875+orange*.145+low*.124);
 float cav=volume(rest+restN*.145).x;
 float surround=volume(rest+restN*.31).y;
 float occlusion=accessory ? .12 : sat((cav-.084)*1.3+(surround-.049)*.87);
 float contact=1.-occlusion*ao*.8;
 // Enamel -> matte primer -> freshly abraded alloy. Narrow protected seams
 // remain darker than the broken islands on the lip.
 float broad=(mottle-.5)*1.28+(cell-.5)*.58;
 float fracture=broad+(dents-.5)*.99+grit*.133+fleck*.05;
 float scuff=scratch*(.53+.42*e)*micro;
 float hit=(.396*e+.057*fineEdge+fracture+.353*bolt+scuff+.055*variation);
 float expose=hit-(1.-stress)*.59;
 primer=painted*amount*smoothstep(.526-aa,.596+aa,expose);
 chip=painted*amount*smoothstep(.612-aa,.659+aa,expose);
 float scrape=smoothstep(.235,.56,scratch)*amount*micro;
 float leak=streak*(.37+.69*mottle)+.82*bolt;
 float vertical=cloud(uv*vec2(3.7,.265)+mottle*.055);
 float soot=sat(.14+1.24*(.51-cell)+.96*(.51-mottle)+.84*(.48-vertical));
 float detritus=amount*sat(.94*leak+soot*(.344+.56*e+.41*low)+.44*occlusion+.15*fineEdge);
 float ridge=turned*min(tag.y,tag.w-tag.y);
 float seal=turned*exp(-max(ridge,0.)*32.);
 // A narrow oil line where the upper seal last wiped the polished rod.
 float stroke=(tag.y-.669*tag.w+.0018*grit);
 float ring=turned*step(.32,base.g)*step(.38,tag.w)*shape(stroke,.006,.002+.5*footprint);
 float wipe=turned*step(.32,base.g)*step(.38,tag.w)*(1.-smoothstep(-.006,.006,stroke));
 float oil=amount*wet*sat(ring*.7+wipe*.22+occlusion*.76+seal*.53+soot*.39+.27*(1.-max(0.,restN.y)));
 float burnish=turned*smoothstep(.32,.61,base.g)*steel;
 vec3 albedo=base;
 float rough,metal;
 if(k==14.){
   vec4 mark=texture2D(transfers,uvp.xy);
   if(mark.a<.43||amount>.01&&expose>.348)discard;
   albedo=mark.rgb*mark.rgb*vec3(.95,.849,.72);rough=.505;metal=.014;
 }else if(painted>.5){
   // Less blue in the enamel shadows. Printed orange is a separate paint batch.
   albedo*=mix(vec3(.912,.857,.787),vec3(1.181,1.232,.884),orange);
   albedo*=1.+variation*.034+(.48-cell)*.058;
   albedo*=mix(vec3(1.),vec3(.554,.423,.311),detritus);
   albedo*=1.-.28*scrape-.052*amount*soot;
   albedo=mix(albedo,mix(vec3(.236,.184,.125),vec3(.59,.527,.411),orange),primer);
   albedo=mix(albedo,vec3(.213,.196,.173)*(.65+.76*mottle),chip);
   rough=.355+.051*variation+.083*amount+.43*detritus+.12*primer-.31*chip;
   metal=.017+.86*chip;
   height=-.00125*primer-.00061*chip;
 }else{
   float sleeve=1.-smoothstep(.008,.023,base.g);
   albedo=mix(base*1.09,base*1.23+vec3(.069,.071,.074),steel*(1.-sleeve));
   albedo=mix(albedo,vec3(.655,.318,.093),orange*steel*.58);
   albedo*=mix(vec3(1.),vec3(.67,.521,.403),oil*.88);
   albedo+=vec3(.11,.098,.08)*scrape;
   albedo*=1.-amount*ring*.43;
   rough=mix(.423,.248,steel)+.092*sleeve+.074*amount*soot-.112*oil-.057*burnish+amount*(.145*ring-.033*wipe);
   metal=mix(.657,.946,steel)-sleeve*.359;
   height+=hairline*.000095;
 }
 rough+=(.53+.47*amount)*(.353*(cell-.5)+.165*(dents-.5)+fleck*.04)*(1.-.55*turned)+.109*hairline*wet+.135*scrape;
 rough=clamp(rough,.129,.861);
 height+=(grit*.000046+fleck*.000032+dents*.000122-.00071*scratch*amount)*micro;
 vec3 clearN=N;
 N=relief(N,P,height);
 #ifdef PRINT_MAPS
   if(diagnostic<.5)gl_FragColor=vec4(pow(max(albedo,vec3(0.)),vec3(1./2.2)),1.);
   else gl_FragColor=vec4(contact,rough,metal,1.);
   return;
 #endif
 if(diagnostic>.5){
  vec3 view=diagnostic<1.5?vec3(rough):diagnostic<2.5?vec3(metal):vec3(chip+.38*primer,leak*amount+oil,scrape+.29*detritus);
  gl_FragColor=vec4(view,1.);return;
 }
 // Broaden the specular lobe as a curved or receding surface falls below
 // one pixel. Use the mesh normal, not a derivative of the relief gradient.
 if(stableEdge>.5&&edgeAA>.5&&cinema>.5){
   vec3 nx=dFdx(clearN),ny=dFdy(clearN);
   float variance=min(.009,.14*(dot(nx,nx)+dot(ny,ny)));
   float distant=smoothstep(.014,.068,footprint);
   float alpha2=rough*rough;
   rough=sqrt(sqrt(alpha2*alpha2+variance+.0037*distant));
 }
 vec3 L=normalize(vec3(-.34,1.,-.39)),B=normalize(vec3(.93,.54,-.21)),F=normalize(vec3(-.55,.86,.46));
 float nl=sat(dot(N,L)),nv=sat(dot(N,V)),nb=sat(dot(N,B)),nf=sat(dot(N,F));
 float s=shadow(P,normalize(nrm),nl);
 float fall=.148+.852*gauss(P.x*.084)*gauss(P.z*.076);
 float uplight=.52+.48*N.y;
 vec3 sky=mix(vec3(.078,.065,.056),vec3(.248,.327,.407),uplight);
 vec3 key=vec3(2.64,3.14,3.95)*fall;
 vec3 side=vec3(.385,.531,.73)*(.37+fall*.63);
 vec3 fill=vec3(.564,.467,.389)*(.54+.46*fall);
 vec3 diffuse=sky+key*nl*s+side*nb+fill*nf;
 vec3 f0=mix(vec3(.039),albedo,metal);
 vec3 R=reflect(-V,N);
 float fres=pow(1.-nv,3.),hi=fres*(1.-nv);
 vec3 reflected=bayCards(reflect(-V,normalize(mix(N,clearN,.54))),P,rough);
 vec3 indirect=reflected*(f0+(1.-f0)*hi*.62)*(1.-rough*.88)*(.087+fall*(.53+wet*.78));
 vec3 spec=(key*lobe(N,V,L,rough)*s*nl+side*lobe(N,V,B,rough)*nb+fill*lobe(N,V,F,rough)*nf)*f0;
 float clear=painted*sat(1.-primer-detritus*.97)*(.29+.71*(1.-rough));
 vec3 coat=(.012+.083*hi)*clear*env(reflect(-V,clearN),P,.272);
 vec3 rim=vec3(.534,.732,.924)*fres*fall*(.053+3.29*nl*s);
 vec3 glow=vec3(0.);
 if(labActive<.5&&k==0.&&P.y>1.23&&P.y<11.54&&abs(P.x)<4.61&&abs(P.z)<2.12){
   float sweep=shape(P.y-(2.4+mod(tm*1.17+2.,10.)),.017,.015)*smoothstep(.28,.74,N.z);
   glow+=vec3(.31,.831,.952)*sweep*.74*smoothstep(.08,.29,mod(tm,14.))*(1.-smoothstep(6.84,7.34,mod(tm,14.)));
 }
 #ifndef PRINT_MAPS
 if(rig>.5){
   vec3 gi=rebounded(P,normalize(nrm))*bouncePower;
   vec3 projN=normalize(mix(N,clearN,.6));
   vec3 ray=reflect(-V,projN);
   vec3 probe=boxReflection(P,ray,rough);
   if(deckFX>.5&&alloyPower>0.&&wet>.5&&metal>.49){
    float axis=sat(.26+.58*steel+.27*turned);
    probe=mix(probe,brushed(P,ray,projN,rough,probe,hairline),axis);
    // Narrow sky panel reflected across the polished rod, widened on rough steel.
    float band=gauss((ray.x+.31)/(.074+.19*rough));
    float flank=gauss((ray.x-.78)/(.11+.21*rough));
    vec3 workStrip=vec3(.64,.799,1.)*(.186+1.65*band)+vec3(1.,.476,.145)*flank*.91*taskPower;
    reflected*=1.+alloyPower*axis*(.39+.63*hairline);
    reflected+=workStrip*alloyPower*axis*(.185+.83*steel)*(.93+.67*hairline)*(.42+.58*turned);
    spec*=1.+alloyPower*axis*(.19+.46*hairline);
   }
   if(finalPass>.5){
    // Two reflected softboxes travel across each rod as the head turns.
    // Filter the transverse direction on sub-pixel and edge-on cylinders.
    float spread=.092+.256*rough+.115*smoothstep(.02,.083,footprint);
    float narrow=gauss((ray.x+.04)/spread);
    float wide=gauss((ray.x+.86)/(spread*1.44));
    float alloy=steel*(.17+.83*turned)*smoothstep(.019,.31,base.g);
    vec3 panels=vec3(.87,.935,1.)*(narrow*1.47+wide*.41);
    panels+=vec3(1.,.427,.102)*gauss((ray.x-.683)/(spread*1.26))*.57*taskPower;
    probe+=panels*alloy*alloyPower*(.38+.62*sat(.64+ray.y));
   }
   vec2 work=taskLight(P,N,ray,rough,metal);
   vec3 warm=vec3(1.,.479,.201);
   float portal=sat(dot(N,normalize(vec3(.91,.215,-.35))));
   vec3 arc=vec3(.362,.656,1.)*gate(P)*(.06+1.55*portal);
   vec3 dome=mix(vec3(.015,.017,.02),vec3(.078,.112,.146),uplight);
   vec3 edgeKey=vec3(3.88,4.45,5.03)*nl*s*(.49+.62*overhead(P));
   float rimBeam=pow(sat(dot(N,normalize(vec3(.293,.743,-.642)))),1.65);
   diffuse=dome+gi*vec3(1.74,1.49,1.23)+edgeKey+arc+vec3(.531,.453,.384)*nf+side*nb*.49;
   diffuse+=warm*(work.x+.075*taskPower*gauss((P.y-4.)*.31));
   if(finalPass>.5){
    // Bounce from the inspection deck, then a long cool rim from the roof.
    float wrap=sat(dot(clearN,normalize(vec3(.24,.46,1.)))+.12);
    float card=sat(dot(clearN,normalize(vec3(-.66,-.12,.76))));
    float top=gauss((P.y-9.8)*.31);
    vec3 fill=vec3(.142,.174,.225)*wrap+vec3(.128,.106,.085)*card;
    diffuse+=fill*(.51+.52*top)*(.44+.56*contact)*bouncePower;
    diffuse+=vec3(.112,.056,.003)*orange*wrap;
   }
   vec3 schlick=f0+(1.-f0)*hi*.684;
   indirect=reflectionPower*(.71*reflected+probe*(1.31+.79*wet))*schlick*(1.-.8*rough);
   spec=spec*1.26+warm*work.y*(.034+f0)+vec3(.42,.63,.92)*f0*lobe(N,V,normalize(vec3(.91,.215,-.35)),rough)*gate(P);
   coat=reflectionPower*clear*(.016+.102*hi)*(.61*env(reflect(-V,clearN),P,.256)+.73*probe);
   rim=vec3(.77,.898,1.)*fres*(.043+4.11*nl*s+.64*rimBeam+.41*portal);
   if(finalPass>.5){
    float contour=pow(1.-sat(dot(clearN,V)),3.5);
    float cool=sat(-clearN.x+.48*clearN.y+.16);
    rim+=vec3(.57,.742,.87)*contour*cool*(.32+1.2*nl*s)*(.23+.77*painted);
    diffuse*=vec3(.98,.987,1.)*(1.-.13*orange);
    coat*=1.16;
   }
   float service=gauss((P.y-5.13)*.41)*pow(sat(dot(N,normalize(vec3(-.82,.12,-.38)))),3.);
   rim+=warm*service*taskPower*(.044+.221*fres);
 }
 #endif
 // The hangar's boxed probes contain warm overhead light strips. Outside,
 // take the specular horizon and diffuse water bounce from the open sea.
 if(seaMode>.5){
   vec3 S=sunSea,r=reflect(-V,clearN);
   float sunlit=max(0.,dot(N,S))*s;
   vec3 fill=mix(oceanBounce,oceanAmbient,.5+.5*N.y);
   diffuse=mix(diffuse,fill+oceanKey*sunlit,.8+.148*(1.-seaWeather.x));
   vec3 seaProbe=mix(vec3(.019,.142,.281),vec3(.574,.938,1.42),smoothstep(-.21,.11,r.y));
   seaProbe=mix(seaProbe,vec3(.106,.394,.917),smoothstep(.0,.87,r.y));
   indirect=mix(indirect,seaProbe*(f0+(1.-f0)*hi*.83)*(1.-.66*rough),.74);
   spec=spec*.32+vec3(1.,.947,.872)*f0*lobe(N,V,S,rough)*sunlit*2.7;
   rim=rim*.44+vec3(.79,.9,1.)*fres*(.083+sunlit*1.17);
   coat*=.51;
   if(seaWeather.x<.999999){
    vec3 tint=seaWeather.x*vec3(1.)+seaWeather.y*vec3(1.34,.52,.253)+seaWeather.z*vec3(.132,.41,.847)+seaWeather.w*vec3(.45,.66,.74);
    float wet=seaWeather.w;
    vec3 horizon=mix(oceanBounce,oceanHorizon*1.47,smoothstep(-.09,.04,r.y));
    horizon=mix(horizon,oceanAmbient,smoothstep(.03,.68,r.y));
    vec3 schlick=f0+(1.-f0)*hi*.87;
    vec3 glimmer=horizon+oceanKey*(.19*pow(max(.0,dot(S,r)),8.)+.76*pow(max(.0,dot(S,r)),56.));
    indirect=mix(glimmer*schlick*(1.-.52*rough),indirect,seaWeather.x);
    spec*=tint;
    rim=rim*tint+oceanKey*pow(1.-sat(dot(clearN,V)),3.4)*(.18+.47*sunlit)*(1.-seaWeather.x);
    coat=coat*tint+(.016+.166*hi)*glimmer*(.17+.69*wet)*(1.-seaWeather.x);
    diffuse+=vec3(.041,.123,.226)*pow(1.-sat(dot(clearN,V)),1.7)*seaWeather.z;
   }
 }
 vec3 c=(albedo*(1.-metal*.83)*diffuse+indirect+spec+coat+rim)*contact+glow;
 if(look>.5){
   float anime=step(1.5,look);
   float band=(nl*s*.432+nb*.248+nf*.26+uplight*.215);
   float value=quant(band,anime>.5?3.:5.);
   vec3 hue=mix(vec3(.107,.182,.38),vec3(1.91,1.627,1.177),value);
   vec3 art=pow(max(albedo,vec3(0.)),vec3(.87))*hue;
   art+=smoothstep(.48,.54,band)*vec3(.17,.152,.099)*albedo;
   art+=vec3(.54,.812,.992)*step(.73,fres)*fall*(.2+.78*nl);
   art+=step(.196,spec+indirect*.53)*.17;
   if(rig>.5){
     art*=mix(vec3(1.),clamp(diffuse*.62+.51,vec3(.52),vec3(1.36)),.55);
     art+=vec3(.27,.46,.67)*step(.31,dot(indirect,vec3(.26,.55,.19)))*metal;
   }
   art=art*mix(contact,1.,.43)+glow*(1.-anime*.61);
   c=mix(c*vec3(1.04,.926,1.037),art,anime>.5?.97:.64);
 }
 // Separate painted shells, transferred graphics and cylindrical steel. Work in
 // linear light with block shadows, enamel glints and a cooler reflected floor.
 if(inkOn>.5&&look>.5){
  float strength=look>1.5?1.:.54;
  vec3 faceN=normalize(clearN);
  float facing=sat(dot(faceN,V)),up=faceN.y*.5+.5;
  float rimBand=1.-smoothstep(.08,.176,facing);
  float key=sat(dot(faceN,normalize(vec3(-.54,.76,.367))));
  float over=sat(dot(faceN,L))*s;
  float bright=sat(.59*key+.25*over+.16*up+.126*nb+.355*sat(dot(faceN,normalize(vec3(.336,.27,1.))))-.107*occlusion*ao-.033*(1.-s));
  float aaBand=clamp(fwidth(bright)*.68,.009,.047);
  float l=smoothstep(.203-aaBand,.203+aaBand,bright);
  float h=smoothstep(.446-aaBand,.446+aaBand,bright);
  float top=smoothstep(.716-aaBand,.716+aaBand,bright);
  // The broad body shapes carry colour, small fasteners carry ink.
  vec3 wash=mix(vec3(.117,.189,.322),vec3(.579,.707,.943),l);
  wash=mix(wash,vec3(1.513,1.675,1.869),h);
  wash=mix(wash,vec3(2.84,2.63,2.31),top);
  vec3 enamel=mix(base,albedo,.16+.15*useLevel);
  enamel=mix(enamel,vec3(1.28,.132,.023),orange*painted*.86*celTint);
  vec3 shell=enamel*wash;
  float tone=dot(wash,vec3(.26,.54,.2));
  shell=mix(enamel*tone,shell,celTint);
  shell+=vec3(.086,.215,.45)*smoothstep(.39,.46,-faceN.y)*(1.-l)*celTint;
  shell*=mix(1.,.78,smoothstep(.51,.63,occlusion)*ao);
  
  float w=clamp(footprint*.263,.002,.023);
  float seam=(1.-smoothstep(.003,.003+w*1.6,edge))*step(.5,painted);
  float glint=smoothstep(.021,.07,edge)*(1.-smoothstep(.073,.116,edge));
  vec3 ray=reflect(-V,faceN);
  // Corridors of reflected skylight on the piston barrels.
  float ribbon=abs(dot(ray,normalize(vec3(.53,.85,.118)))+.042);
  float broadSpec=1.-smoothstep(.18,.224,ribbon);
  float core=1.-smoothstep(.037,.055,ribbon);
  float warmStrip=smoothstep(.839,.9,ray.x)*smoothstep(-.17,.21,ray.y);
  float mat=sat(.22+dot(enamel,vec3(.36,.76,.24)));
  vec3 alloy=vec3(.014,.023,.053)+vec3(.043,.074,.137)*l+vec3(.138,.207,.292)*h;
  alloy+=vec3(.46,.651,.921)*(broadSpec*.67+core*1.72)*(.41+.59*up)*celLight;
  alloy+=vec3(.795,.327,.109)*warmStrip*celLight;
  vec3 graphic=mix(shell,alloy*mat,wet*(.58+.42*steel));
  graphic=mix(graphic,albedo*(.54+1.14*h),decal);
  float shine=smoothstep(.27,.34,dot(spec+indirect*.63,vec3(.23,.6,.17)));
  vec3 cut=vec3(.405,.71,1.)*rimBand*(.18+.91*sat(nl+.52*nb));
  cut+=vec3(.76,.808,.914)*(h*glint*.34+shine*.7)*painted;
  cut+=vec3(.94,.53,.237)*rimBand*.384*sat(-faceN.x)*taskPower;
  graphic+=cut*celLight;
  graphic=mix(graphic,vec3(.005,.011,.029),min(.97,inkWidth*(seam*.72+bolt*.59)));
  vec3 art=mix(c,graphic,clamp(celBands,0.,1.));
  c=mix(c,art,strength);
 }
 if(workPulse+scanPulse>0.)c+=serviceLight(P,N);
 if(startClock>=0.){
   vec3 nn=normalize(nrm);
   vec3 rim=vec3(.058,.21,.38)*pow(1.-abs(dot(nn,V)),3.)*(1.-.65*workLights(P));
   c=c*stageTint(P)+rim+feedLight(P,nn,V);
 }
 if(pulseSource.w>.001)c+=vec3(.08,.65,1.65)*pulseLight(pulseSource,P,N,.090);
 if(pulseContact.w>.001)c+=vec3(.91,.28,.047)*pulseLight(pulseContact,P,N,.041);
 if(burstLight.w>.001){
  vec3 axis=burstLight.xyz-P;
  float d=dot(axis,axis);
  float facing=clamp(dot(N,axis)*inversesqrt(1.+d)*.82+.18,0.,1.);
  float rim=pow(clamp(1.-abs(dot(N,V)),0.,1.),2.);
  c+=vec3(1.24,.39,.063)*burstLight.w*facing*(.21+1.46*rim)/(1.+.0028*d);
 }
 if(boostFlux.x+boostFlux.y>.001)c+=boostLight(P)*(.16+.62*abs(N.z));
 #ifdef CARMINE
 float sill=pow(1.-abs(dot(N,V)),3.);
 c+=vec3(.26,.006,.016)*sill*(.35+.65*painted);
 c+=vec3(.085,.006,.003)*painted*max(.0,base.r-base.g);
 if(aceHeat.x>0.){
  float edge=clamp(sill+max(0.,base.r-base.g)*.67,0.,1.);
  float core=(code>=20.?code-20.:code);
  float strip=step(3.,core)*step(core,9.);
  float scan=1.-smoothstep(.15,1.28,abs(link.y-aceHeat.y));
  c+=aceHeat.x*(vec3(.68,.051,.008)*edge*(.48+.63*painted)
    +vec3(2.8,1.02,.17)*strip+vec3(1.57,.31,.075)*scan*(.21+edge));
 }
 #endif
 if(scarCount>0.&&!accessory)c=scarFinish(c,max(painted,decal));
 if(guardPulse.x>0.&&!accessory)c=guardFinish(c,st,max(painted,decal),e);
 gl_FragColor=vec4(haze(P,c*(.212+.788*fall),dist),inkOn>.5&&look>.5?.2:1.);
}`;
