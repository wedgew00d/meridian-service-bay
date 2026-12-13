// The two bakes are embedded at build time. Values are square-root packed in
// linear working space. Probe layers are independent, so mip levels never bleed.
function lightField(prev=false){
 function bytes(data,n){
   const payload=atob(data);
   if(payload.length!==n)throw Error('Bad probe volume');
   const result=new Uint8Array(n);
   for(let i=0;i<n;i++)result[i]=payload.charCodeAt(i);
   return result;
 }
 const bounceTex=new T.Data3DTexture(bytes(prev?'GI_PREV':'BOUNCE_DATA',33*19*37*6*4),33,19,37*6);
 bounceTex.magFilter=bounceTex.minFilter=T.LinearFilter;bounceTex.needsUpdate=true;
 const shineTex=new T.DataArrayTexture(bytes(prev?'ENV_PREV':'GLOSS_DATA',512*256*3*4),512,256,3);
 shineTex.generateMipmaps=true;shineTex.wrapS=T.RepeatWrapping;
 shineTex.minFilter=T.LinearMipmapLinearFilter;shineTex.magFilter=T.LinearFilter;shineTex.needsUpdate=true;
 return {bounceTex,shineTex,rig:1,bouncePower:1,reflectionPower:1,taskPower:1,shaftPower:1,
         liftWest:V(),liftEast:V(),cargoLamp:V(),bridgeLamp:V()};
}
const stageLight=`
uniform highp sampler3D bounceTex;
uniform highp sampler2DArray shineTex;
uniform vec3 liftWest,liftEast,cargoLamp,bridgeLamp;
vec3 lobeColor(vec3 q,float plane){
 vec3 e=texture(bounceTex,vec3(q.xy,(q.z+plane)/6.)).rgb;
 return e*e*.43;
}
// Ambient cube. Clamp the support of each brick to the included cell centres.
vec3 rebounded(vec3 p,vec3 n){
 vec3 q=clamp((p+n*.39-vec3(-16.,.37,-21.))*vec3(1.,1.,.8),vec3(0.),vec3(32.,18.,36.));
 q=(q+.5)/vec3(33.,19.,37.);
 vec3 w=n*n;
 return w.x*lobeColor(q,n.x<0.?1.:0.)+w.y*lobeColor(q,n.y<0.?3.:2.)+w.z*lobeColor(q,n.z<0.?5.:4.);
}
vec3 pano(vec3 end,float layer,float lod){
 vec3 d=normalize(end-vec3(0.,2.5+layer*4.5,0.));
 vec2 uv=.5+vec2(atan(d.x,d.z)*.15915494,asin(clamp(d.y,-1.,1.))*.31830989);
 vec3 s=textureLod(shineTex,vec3(uv,layer),lod).rgb;
 return 16.*s*s;
}
vec3 boxReflection(vec3 p,vec3 dir,float rough){
 vec3 lo=vec3(-16.,0.,-21.),hi=vec3(16.,18.24,24.);
 vec3 inside=clamp(p,lo+.04,hi-.04);
 vec3 inv=(step(vec3(0.),dir)*2.-1.)/max(vec3(.00001),abs(dir));
 vec3 farV=max((lo-inside)*inv,(hi-inside)*inv);
 vec3 end=inside+dir*min(farV.x,min(farV.y,farV.z));
 float layer=clamp((p.y-2.5)/4.5,0.,2.);
 float lod=clamp(.38+rough*rough*12.+rough*2.5+(1.-quality)*.64,0.,6.36);
 float i=min(1.,floor(layer));
 return mix(pano(end,i,lod),pano(end,i+1.,lod),smoothstep(0.,1.,layer-i));
}
// Finite width work lamps are attached to the two moving baskets and AGV.
// Broad, warm wrap and a narrower reflected strip share the same light centre.
vec2 practical(vec3 p,vec3 n,vec3 r,float rough,float metal,vec3 lamp,float flux){
 vec3 v=lamp-p;
 float d=dot(v,v);
 vec3 l=v*inversesqrt(.0001+d);
 float pool=(.091+.909*max(dot(l,n),0.))/(1.+d*.54);
 float glint=exp((dot(l,r)-1.)/(.003+rough*rough*.172))/(1.+d*.109);
 return flux*vec2(pool,glint*(.42+.58*metal));
}
vec2 taskLight(vec3 p,vec3 n,vec3 r,float rough,float metal){
 vec2 v=practical(p,n,r,rough,metal,p.x<0.?liftWest:liftEast,2.24);
 v+=practical(p,n,r,rough,metal,bridgeLamp,1.85);
 v+=practical(p,n,r,rough,metal,cargoLamp,1.64);
 return v*taskPower;
}
float gate(vec3 p){
 return gauss((p.z+7.)*.075)*gauss((p.y-8.)*.083)*smoothstep(-12.,14.,p.x);
}
float overhead(vec3 p){
 vec2 o=p.xz-vec2(.34,.39)*(18.-p.y);
 return exp(-dot(o*vec2(.116,.109),o*vec2(.116,.109)))*.85+.15;
}
// Wet aisle, uneven polish. The floor sees the live reflection pass only.
vec3 waterline(vec3 p,vec3 view,vec3 tint,float rough,float grain,float shadowed,vec3 gi){
 vec2 q=p.xz;
 float a=abs(p.x);
 float nearLamp=abs(a-5.94),outer=abs(a-11.81);
 float lane=gauss(nearLamp*1.75)+gauss(outer*1.93)*.62;
 float distanceZ=mod(p.z+21.105,2.21)-1.105;
 float foot=length(vec2((a-2.04)*.93,(p.z+.62*sign(p.x)-.4)*.71));
 float under=gauss(foot)+.81*gauss(length((q-vec2(sign(p.x)*10.29,-3.85))*.67));
 if(fullBay>.5){
  vec2 d=q-vec2(9.58,1.25);
  d=abs(vec2(.971*d.x+.24*d.y,-.24*d.x+.971*d.y));
  under+=.86*gauss(length(max(vec2(0.),d-vec2(1.63,.63))*2.21));
  under+=.83*gauss(length((q-vec2(-10.57,2.62))*vec2(.98,1.58)));
  under+=.71*gauss(length((q-vec2(-7.931,-.49))*vec2(1.45,.58)));
  under+=.69*gauss(length((q-vec2(p.x>0.?7.05:-9.41,2.01))*vec2(1.23,1.94)));
 }
 float mask=1.-.93*sat(under);
 float fine=cloud(q*vec2(.36,1.23));
 float patchy=.62*fine+.38*cloud(q*.166);
 float streak=cloud(q*vec2(2.3,.095));
 float glossy=1.-smoothstep(.367,.672,rough+.45*(patchy-.5));
 float fres=pow(1.-sat(view.y),4.);
 vec3 sheen=vec3(0.);
 if(hasMirror>.5){
  vec4 t=mirrorVP*vec4(p,1.);
  vec2 st=t.xy/t.w*.5+.5;
  vec2 bump=vec2(.006*(streak-.5)+.003*(fine-.5),.017*(fine-.5)+.004*grain);
  st+=bump*(1.57-.8*glossy);
  float lod=clamp(rough*5.63+1.88*(patchy-.49)-.79,.03,4.75);
  vec2 stride=vec2(0.,.001+.0048*rough);
  sheen=textureLod(reflectMap,clamp(st,.003,.997),lod).rgb;
  if(quality>.5){
   sheen=sheen*.56+.22*(textureLod(reflectMap,clamp(st+stride,.003,.997),lod+.77).rgb+
                    textureLod(reflectMap,clamp(st-stride,.003,.997),lod+.77).rgb);
  }
  sheen*=vec3(.88,.934,1.)*(.206+fres*.933)*(.29+.71*glossy);
 }
 float tile=smoothstep(.003,.047,tint.g);
 float hot=gauss(nearLamp*9.)+.58*gauss(outer*12.);
 float edge=gauss((a-5.61)*9.)+.44*gauss((a-5.44)*17.);
 float bulb=gauss(distanceZ*4.);
 vec3 copper=vec3(1.,.352,.058);
 vec3 tracks=copper*(edge*(.031+.095*fine)+hot*(.08+bulb*.79)+lane*(.032+.102*bulb));
 float fn=gauss(p.x*.18)*gauss((p.z+3.82)*.128);
 vec3 floorLight=vec3(.11,.151,.183)+.67*gi+vec3(.63,.765,1.)*(.23+.77*shadowed)*fn;
 vec3 reflection=tint*floorLight+sheen*tile;
 reflection+=vec3(.38,.55,.711)*fn*(.22+.76*glossy)*(.29+.71*shadowed);
 vec3 aisleLight=vec3(1.,.452,.146);
 float pylon=gauss((a-7.77)*.68)*gauss((p.z-1.54)*.28);
 float stripe=gauss((a-4.31+.18*p.z)*.69)*gauss((p.z-2.77)*.23);
 float amber=.047*(.25+.75*glossy)*(.5+.87*streak);
 reflection+=(tracks+aisleLight*amber*(stripe+1.45*pylon))*taskPower;
 return reflection*mask;
}
`;
