const resolveAir=`// Bilinear interpolation, rejecting fog from another surface near silhouettes.
vec4 sampleAir(float z){
 vec2 q=v*airSize-.5,cell=floor(q),f=fract(q);
 vec4 sum=vec4(0.);
 float weight=0.;
 for(int k=0;k<4;k++){
  vec2 b=vec2(k%2,k/2);
  vec2 uv=(cell+b+.5)/airSize;
  vec2 a=mix(1.-f,f,b);
  float dz=(Z(uv)-z)/(.22+.036*z);
  float w=a.x*a.y/(1.+dz*dz*6.);
  vec4 s=texture2D(airRT,uv);
  sum+=vec4(s.rgb*s.rgb,s.a)*w;
  weight+=w;
 }
 return mix(vec4(0.,0.,0.,1.),sum/max(weight,.000001),smoothstep(.0008,.005,weight));
}
`;
const screenV=`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const post=common+`
uniform sampler2D image,dep,airRT;
uniform vec2 airSize;
uniform mat4 plateVP;
uniform float cinema,contactGain,lateAir;
uniform vec3 eye;
uniform float ev,nearZ,farZ,diagnostic;
varying vec2 v;
float Z(vec2 p){
 float z=texture2D(dep,p).x;
 return nearZ*farZ/(farZ-z*(farZ-nearZ));
}
`+resolveAir+`
// A short walk toward the skylight detects small separations lost in the
// main shadow map. The depth thickness limits silhouettes crossing the ray.
float contactRay(vec3 P,float z){
 vec3 delta=normalize(vec3(-.34,1.,-.39))*clamp(z*.027,.14,.48);
 vec4 A=plateVP*vec4(P,1.),B=plateVP*vec4(delta,0.);
 float block=0.;
 for(int i=1;i<=8;i++){
  if(i>4&&quality<.5)break;
  float t=float(i)*.125;vec4 p=A+B*t;
  vec2 st=p.xy/p.w*.5+.5;
  if(abs(st.x-.5)>.497||abs(st.y-.5)>.497)break;
  float gap=p.w-Z(st);
  float bias=max(.007,.0018*z)+.027*t;
  float local=smoothstep(bias,2.*bias,gap)*(1.-smoothstep(.16,.36,gap));
  block=max(block,local*(1.-.59*t));
 }
 return block*(1.-smoothstep(19.,39.,z));
}
vec3 tone(vec3 a){
 return clamp((a*(2.51*a+.03))/(a*(2.43*a+.59)+.14),0.,1.);
}
float vents(vec3 p){
 float r=length(vec2(abs(p.x)-3.51,p.z+.98)*vec2(.58,.37));
 float core=gauss(r)*gauss((p.y-.47)*.99);
 core+=.56*gauss((p.y-.17)*1.62)*gauss(p.z*.26)*gauss(p.x*.143);
 if(core<.003)return 0.;
 vec2 w=vec2(p.x+p.z*.33+tm*.251,p.y-.5*tm+p.z*.122);
 float warp=cloud(w*.113+tm*.021);
 float n=cloud(w*.32+warp*.21)*.64+cloud(w*.661-tm*.041+warp*.15)*.36;
 return core*smoothstep(.366,.681,n);
}
// A closed-form closest approach keeps narrow shafts stable. Three depth
// queries across the illuminated volume modulate the broad component.
float inSun(vec3 p){
 vec3 sc=(sunVP*vec4(p,1.)).xyz*.5+.5;
 if(max(abs(sc.x-.5),abs(sc.y-.5))>.49)return .48;
 return smoothstep(-.007,.004,texture2D(smap,sc.xy).r-sc.z+.00086);
}
vec3 columnLight(vec3 d,float depth){
 vec3 ax=normalize(vec3(-.34,1.,-.39));
 float ad=dot(ax,d),perp=max(.045,1.-ad*ad);
 float sum=0.;
 for(int j=-4;j<=5;j++){
   float id=float(j);
   vec3 source=vec3(-2.49+id*1.064,18.24,-7.);
   float s=dot(source-eye,d-ax*ad)/perp;
   vec3 path=eye+d*s,offset=path-source;
   float t=-dot(offset,ax);
   float r=length(offset+ax*t);
   float width=.394+.018*t;
   float segment=smoothstep(-1.12,1.55,depth-s)*smoothstep(-.55,.54,s);
   segment*=smoothstep(-.41,1.09,t)*(1.-smoothstep(17.72,20.48,t));
   float intensity=.32+.68*hash(vec2(id+7.,34.17));
   intensity*=1.-.46*smoothstep(1.,5.,id);
   float col=gauss(r/max(.17,width))*(.58+.62*gauss(t*.095))+.097*gauss(r/1.51);
   sum+=segment*col*intensity*(.58+.42*inSun(path));
 }
 vec3 mid=vec3(.45,8.,-5.27);
 float u=clamp(dot(mid-eye,d),0.,depth);
 vec3 q=eye+d*u-mid;
 float fan=exp(-dot(q*vec3(.142,.074,.215),q*vec3(.142,.074,.215)));
 float mist=0.;
 for(int i=0;i<7;i++){
  vec3 p=eye+d*(u+float(i-3)*1.24);
  vec2 z=p.xz-vec2(.34,.39)*(18.24-p.y);
  float solid=smoothstep(-.62,.5,depth-u-float(i-3)*1.24);
  float key=gauss((z.x+2.)*.133)*gauss((z.y+9.51)*.198);
  mist+=key*solid*(.24+.76*inSun(p))*(1.-smoothstep(17.,19.,p.y));
 }
 float haze=fan*(.042+.021*mist)*smoothstep(1.55,10.,depth);
 return (vec3(.51,.713,.897)*(sum*.177/sqrt(perp)+haze))*shaftPower;
}
void main(){
 vec2 texel=1./pixels;
 vec4 w=worldFromClip*vec4(v*2.-1.,texture2D(dep,v).r*2.-1.,1.);
 vec3 P=w.xyz/w.w;
 vec3 D=normalize(P-eye);float dist=length(P-eye);
 vec3 c=texture2D(image,v).rgb;
 if(diagnostic>.5){gl_FragColor=vec4(c,1.);return;}
 if(quality>.5&&cinema<.5){
   vec3 n=texture2D(image,v+vec2(0.,texel.y)).rgb, s=texture2D(image,v-vec2(0.,texel.y)).rgb;
   vec3 l=texture2D(image,v-vec2(texel.x,0.)).rgb, r=texture2D(image,v+vec2(texel.x,0.)).rgb;
   float a=length(n-s)+length(l-r);
   c=mix(c,(l+r+n+s)*.25,.278*smoothstep(.048,.35,a));
 }
 float z=Z(v);float edge=0.,occ=0.;
 float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 vec3 scatter=vec3(0.);
 if(ao>.5||look>1.5){
   float rad=clamp(.49*pixels.y/z,3.,53.);
   for(int i=0;i<12;i++){
    float n=float(i)+.5;
    float a=n*2.39996+noise*.93;
    vec2 o=vec2(cos(a),sin(a))*(.92+rad*n*n/144.)*texel;
    float m=Z(v+o),q=Z(v-o);
    float b=max(.008,z*.0013);
    float f=smoothstep(b,3.*b,z-m)*(1.-smoothstep(.27,1.26,z-m));
    float g=smoothstep(b,3.*b,z-q)*(1.-smoothstep(.27,1.26,z-q));
    occ+=(f+g)*(.31+.69*smoothstep(b,4.*b,2.*z-m-q));
   }
   float feather=look>1.5?1.48:1.;
   for(int i=0;i<4;i++){
    float a=float(i)*1.570796;
    vec2 o=vec2(cos(a),sin(a))*texel*feather;
    edge=max(edge,smoothstep(.038,.071,(Z(v+o)-z)/z));
   }
   // Depth creases follow the subject. Cabin lighting and girders are deliberately finer.
   if(inkOn>.5&&look>.5){
    float hero=1.-smoothstep(.33,.84,texture2D(image,v).a);
    float weight=mix(.37,1.,hero);
    float radius=clamp((.67+.00068*pixels.y)*inkWidth,.01,3.41);
    float border=0.,fold=0.;
    for(int i=0;i<8;i++){
     float phase=float(i)*.7853982;
     vec2 dir=vec2(cos(phase),sin(phase));
     vec2 o=dir*texel*radius;
     float shift=(Z(v+o)-z)/max(z,.16);
     float inside=smoothstep(.009,.024,shift);
     border=max(border,smoothstep(.045,.137,shift));
     fold+=inside*.168;
    }
    edge=weight*max(smoothstep(.0,.69,border),min(.77,fold))*
       smoothstep(.01,.54,inkWidth)*(1.-.38*smoothstep(17.,38.,z));
   }
   if(cinema>.5){
    float bright=max(c.r,max(c.g,c.b));
    float guard=1.-smoothstep(.29,.87,bright);
    float shade=min(.64,occ*.091);
    if(ao>.5&&contactGain>0.&&guard>.005)shade+=(1.-shade)*contactRay(P,z)*.39;
    c*=1.-min(.79,shade*contactGain)*ao*guard*(look>1.5?.46:1.);
   }else c*=1.-min(.685,occ*.085)*ao*(look>1.5?.43:1.);
 }
 if(atmo>.5&&rig>.5&&airModel>.5){
  vec4 layer=sampleAir(z);
  float blend=look>1.5?(inkOn>.5?.84:.48):1.;
  if(lateAir<.5)c=mix(c,c*layer.a+layer.rgb,blend);
 }else if(atmo>.5){
  if(rig>.5){
   scatter=columnLight(D,dist);
  }else{
  float light=0.;
  float ds=min(dist,48.)/19.;
  for(int i=0;i<19;i++){
    vec3 p=eye+D*(float(i)+noise)*ds;
    vec2 r=p.xz+vec2(-.29,-.34)*(18.3-p.y);
    float window=shape(mod(r.x+2.5,5.)-2.5,1.62,.46)*shape(mod(r.y+3.5,7.)-3.5,1.,.51);
    float vol=gauss(r.x*.137)*gauss((r.y+4.)*.134);
    float detail=shape(mod(r.x+.45,.9)-.45,.31,.14);
    light+=vol*(.047+window*(.42+detail*.58))*(.53+.053*p.y)*step(.08,p.y)*step(p.y,18.54);
  }
  scatter+=vec3(.273,.379,.498)*light*ds*.068;
  // Integral of narrow parallel overhead shafts in the service volume.
  vec3 axis=normalize(vec3(-.222,1.,-.137));
  for(int j=-4;j<=4;j++){
    vec3 lp=vec3(float(j)*1.26,15.,-3.9);
    float h=dot(D,axis);
    float t=clamp(dot(lp-eye,D-axis*h)/(1.001-h*h),.0,dist);
    vec3 dx=eye+D*t-lp;
    float height=dot(dx,axis);
    float radius=length(dx-axis*height);
    scatter+=vec3(.079,.101,.129)*(.33+.67*hash(vec2(float(j),.355)))*gauss(radius/(.359-.009*height))*smoothstep(-17.,-4.,height)*(1.-smoothstep(1.,4.,height));
  }
  }
  // Local integration around the main purges, independent of spectator direction.
  vec3 center=vec3(0.,.64,-.44);
  float dt=clamp(dot(center-eye,D),0.,dist);
  if(length(eye+D*dt-center)<9.){
   float fog=0.;
   float from=max(.0,dt-7.),to=min(dist,dt+7.);
   float inc=(to-from)/13.;
   for(int i=0;i<13;i++)fog+=vents(eye+D*(from+(float(i)+noise)*inc))*inc;
   float f=1.-exp(-.36*fog);
   if(rig>.5){
      float jet=gauss((abs(P.x)-3.14)*.84);
      c=mix(c,vec3(.483,.61,.754),f*(.52+.26*jet));
   }else c=mix(c,vec3(.41,.508,.689),f);
  }
 }
 c+=scatter*(look>1.5?.41:1.);
 if(cinema>.5){
  if(any(isnan(c))||any(isinf(c)))c=vec3(0.);
  gl_FragColor=vec4(clamp(c,0.,48.),edge);return;
 }
 if(lightFX>.5){
  vec3 glow=vec3(0.);
  for(int i=0;i<6;i++){
   vec3 b=textureLod(image,v,float(i+1)).rgb;
   glow+=max(b-vec3(.49),vec3(0.))*.068;
  }
  if(rig>.5){
    float vFall=1.-.39*smoothstep(.28,.66,length(v-.5));
    c+=glow*(look>1.5?.3:.72)*vFall;
  }else c+=glow*(look>1.5?.49:1.);
 }
 float vignette=1.-.298*dot(v-.5,v-.5);
 c*=ev*vignette;
 if(look>1.5){
   c=pow(max(c,vec3(0.)),vec3(1.071))*vec3(.89,1.02,1.097);
   c=mix(c,vec3(.002,.006,.018),edge*.92);
 }else if(look>.5){
   c*=vec3(1.02,.997,1.066);
   c=mix(vec3(dot(c,vec3(.299,.587,.114))),c,1.235);
   c*=1.-.34*edge;
 }
 if(rig>.5&&look<1.5){
   // Let cool, low-intensity steel take a little reflected cyan; roll off
   // saturation before the shoulder of the display transfer function.
   float lum=dot(c,vec3(.2126,.7152,.0722));
   c=mix(c,vec3(lum),.057+.13*smoothstep(.6,2.2,lum));
   c*=mix(vec3(.888,.982,1.048),vec3(1.02,1.,.958),smoothstep(.027,.493,lum));
 }
 vec3 mapped=tone(max(vec3(0.),c));
 mapped=pow(mapped,vec3(.477));
 gl_FragColor=vec4(mapped+(noise-.5)*.004,1.);
}`;
