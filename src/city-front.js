// CITY FRONT. Only the first block is occupied by the launch camera. All
// materials in the city use the same world-space sun and the same azimuth
// for sky, window reflections and water. Coordinates in shaders are local
// to the pilot until yardOffset is added.
const harborDay=weatherBlock+`
uniform sampler2D cumulus,noiseMap;
uniform float seaTime;
`+weatherSky+`
vec3 harborSky(vec3 d,float lod){
 float a=atan(d.x,-d.z);
 float u=.335+a*.324+.005*sin(.014*seaTime);
 float v=.109+asin(clamp(d.y,0.,1.))*1.355;
 vec3 tex=textureLod(cumulus,vec2(u,clamp(v,.002,.998)),lod).rgb;
 vec3 c=tex;
 c=pow(c,vec3(2.4))*(.73+.87*c*c)/(1.18-.71*c);
 c*=vec3(.91,.88,.97);
 c=mix(c,vec3(.018,.095,.332),smoothstep(.81,1.18,v));
 float s=max(0.,dot(d,sunSea));
 c+=vec3(1.,.83,.585)*(.11*pow(s,6.)+.35*pow(s,68.)+4.3*pow(s,1380.));
 float h=max(d.y,0.);
 c=mix(c,vec3(.57,.91,1.46),.88*exp(-h*29.))*seaWeather.x;
 if(seaWeather.y>.0)c+=sundown(d,tex,h,v,min(1.,s),lod)*seaWeather.y;
 if(seaWeather.z>.0)c+=midnightSky(d,h,a,min(1.,s),lod)*seaWeather.z;
 if(seaWeather.w>.0)c+=rainClouds(d,h,lod)*seaWeather.w;
 return c;
}
`;
const streetShader=`
uniform sampler2D streetDepth;
uniform mat4 streetVP;
uniform float streetEye;
uniform vec4 streetFire[3];
vec3 fireBounce(vec3 W){
 vec3 light=vec3(0.);
 for(int i=0;i<3;i++){
  vec4 s=streetFire[i];vec3 v=W-s.xyz;
  light+=vec3(1.38,.316,.039)*s.w/(1.+.021*dot(v,v));
 }
 return light;
}
float streetSun(vec3 p,vec3 n){
 vec3 uv=(streetVP*vec4(p+n*.39,1.)).xyz*.5+.5;
 if(any(greaterThan(abs(uv.xy-.5),vec2(.498))))return 1.;
 vec2 size=vec2(textureSize(streetDepth,0)),du=1./size;
 vec2 ij=uv.xy*size-.5,lo=(floor(ij)+.5)*du,k=fract(ij);
 vec4 depth=vec4(texture2D(streetDepth,lo).r,texture2D(streetDepth,lo+vec2(du.x,0.)).r,
  texture2D(streetDepth,lo+vec2(0.,du.y)).r,texture2D(streetDepth,lo+du).r);
 vec4 lit=step(vec4(uv.z-.00028),depth);
 return mix(mix(lit.x,lit.y,k.x),mix(lit.z,lit.w,k.x),k.y);
}
`+streetLight+`
float frontLine(float d,float w){
 float a=clamp(fwidth(d)*.61,.002,1.5);
 return 1.-smoothstep(w-a,w+a,abs(d));
}
float frontGrid(float x,float pitch){
 float cell=abs(fract(x/pitch+.5)-.5)*pitch;
 float dx=fwidth(x);
 return mix(1.-smoothstep(.021,.067+dx*.46,cell),.054,smoothstep(pitch*.23,pitch*.71,dx));
}
// Cut away close pieces between the shoulder camera and the armour. Do not
// apply the cut to the planar reflection or to the fixed directional atlas.
void frontNear(vec3 p){
 if(cameraPosition.y<0.)return;
 vec3 v=p-cameraPosition;
 vec3 ray=vec3(0.,streetEye,0.)-cameraPosition;
 float k=clamp(dot(v,ray)/max(.01,dot(ray,ray)),0.,1.);
 if(dot(v,v)<1.35||length(v-k*ray)<mix(1.4,2.1,k))discard;
}
`;
const cityRoad=()=>squallNormals+`
uniform vec2 streetLamps[8];
uniform sampler2D streetCover;
uniform float seaTime;
uniform vec4 navGate;
uniform float apronEdge,apronDepth;
uniform vec3 kiteSpots[${kiteLights}];
float streetFoot(vec4 pad,float h){
 vec2 r=pos.xz-pad.xy;
 vec2 q=vec2(dot(r,pad.zw),dot(r,vec2(pad.w,-pad.z)));
 return exp(-dot(q*q,vec2(.28,.66))/(1.+.5*h)-h*.73);
}
float stamp(vec2 q,vec2 halfSize){
 vec2 d=abs(q)-halfSize;
 return 1.-smoothstep(-.046,.046,max(d.x,d.y));
}
void main(){
 vec3 W=pos+vec3(yardOffset.x,0.,yardOffset.y);
 vec2 p=W.xz,st=p-vec2(500.,0.);
 vec3 V=normalize(cameraPosition-pos);
 float dist=length(cameraPosition-pos);
 vec2 cell=mod(st+80.,160.)-80.;
 bool avenue=abs(cell.x)<abs(cell.y);
 vec2 road=avenue?cell:cell.yx;
 float x=abs(road.x),z=abs(road.y);
 vec2 uv=avenue?p:p.yx;
 float a=cloud(p*.006),b=cloud(p*.058),c=cloud(p*.223);
 float g=ns(p*.026),grain=ns(p*.0092),dust=ns(p*.077);
 float wear=.36*a+.34*b+.21*c+.09*grain;
 float lane=mod(x,5.6)-2.8,edge=abs(x-22.4);
 float gutters=frontLine(edge,.37);
 float curb=frontLine(edge-.56,.136);
 float line=frontLine(lane-2.72,.09)+frontLine(lane+2.72,.09);
 float dash=1.-smoothstep(2.25,2.36,abs(mod(uv.y+6.,12.)-6.));
 float arrowY=(road.y*(road.x>0.?1.:-1.))-46.;
 float arrow=stamp(vec2(lane,arrowY-.41),vec2(.23,2.57));
 arrow=max(arrow,stamp(vec2(abs(lane),arrowY+1.2-abs(lane)*1.57),vec2(1.36,.65)));
 float white=max(.92*line*dash*step(x,20.),arrow*(1.-smoothstep(66.,142.,dist)));
 white=max(white,frontLine(z-32.,.28));
 white*=smoothstep(30.75,31.,z)*step(x,22.);
 float crossing=frontLine(z-27.,2.55)*frontLine(mod(road.x+.8,1.6)-.8,.426)*step(x,22.6);
 white=max(white,crossing);
 float yellow=max(frontLine(x-20.9,.108),frontLine(abs(x-.25),.09))*step(31.,z);
 float scuff=cloud(uv*vec2(.29,.037));
 float track=frontLine(abs(lane)-.96,.32)*(.48+.5*scuff);
 float patches=hash(floor(uv/vec2(5.6,11.8)));
 float split=frontLine(mod(uv.y+1.8,11.8)-.06,.041);
 float pavement=step(24.,x);
 float tile=max(frontGrid(p.x,3.1),frontGrid(p.y,2.65));
 float seam=frontLine(mod(uv.x+.22,4.47)+.35*b-.23,.036)*smoothstep(.34,.62,c);
 float dirt=.42*scuff+.33*c+.25*g;
 float rough=clamp(.81+1.42*(b-.5)+.58*(grain-.5)+.57*(g-.5)+.55*(dust-.5)+.42*(a-.5),.27,1.28);
 vec3 col=vec3(.064,.071,.093)*rough*(.81+.33*patches);
 float grit=texture2D(noiseMap,p*.159).r;
 col*=.78+.46*grit;
 col*=1.-track*.234-.19*split-.42*seam;
 col=mix(col,vec3(.254,.233,.209)*(.57+wear)*(.97-.27*tile),pavement);
 col=mix(col,vec3(.034,.039,.049)*(.6+.55*sin(uv.y*40.)),gutters*.94);
 col+=vec3(.23,.225,.21)*curb;
 // Cast iron manholes and paired steel drain covers.
 float cap=length(vec2(x-8.43,mod(road.y+24.,49.)-24.));
 col=mix(col,vec3(.038,.041,.043)*(1.+.32*cos(42.*cap)),frontLine(cap,.61));
 col+=vec3(.094)*frontLine(cap-.53,.035);
 float ink=smoothstep(.195,.47,dirt);
 col=mix(col,vec3(.67,.655,.593)*(.61+.66*grain),ink*sat(white));
 col=mix(col,vec3(1.,.465,.037),yellow*(.43+.57*ink));
 // A stone compass rose spans the pedestrian square. Leave its approaches
 // and the passage under the viaduct open for the high-speed route.
 vec2 plaza=p-vec2(352.,32.);
 float r2=length(plaza);
 if(r2<86.){
  float spoke=atan(plaza.y,plaza.x)*5.092958;
  float join=frontLine(fract(spoke+.5)-.5,.006)*step(10.,r2);
  vec3 stone=mix(vec3(.125,.155,.18),vec3(.313,.285,.236),smoothstep(.2,.95,b));
  stone*=.85+.31*grain-.19*tile-.19*join;
  float arc=max(frontLine(r2-66.,.63),max(frontLine(r2-59.,.18),frontLine(r2-27.,.37)));
  arc=max(arc,step(58.,r2)*step(r2,64.3)*frontLine(fract(spoke+.5)-.5,.047));
  float dial=abs(plaza.x-.36*plaza.y)+abs(plaza.y+.36*plaza.x)*.22;
  arc=max(arc,step(dial,10.)*step(0.,plaza.x-.36*plaza.y));
  stone=mix(stone,vec3(.54,.332,.113)*(.7+.54*grain),arc);
  col=mix(col,stone,1.-smoothstep(76.,78.,r2));
 }
 vec3 N=normalize(vec3((c-.5)*.091+(grain-.5)*.085,1.,(scuff-.5)*.092+(g-.5)*.073));
 float shade=streetSun(W,vec3(0,1,0));
 float localSun=dist<64.?shadow(pos,vec3(0.,1.,0.),.57):1.;
 float direct=shade*localSun;
 vec3 hemi=vec3(.491,.645,.934)*(.84+.22*wear)*civicFill();
 float rain=seaWeather.w,pool=0.;
 vec3 ring=vec3(0.);
 if(rain>.0){
  float exposed=1.-smoothstep(.01,.24,texture2D(streetCover,p/1536.+.5).r);
  float level=.41*a+.35*b+.18*c+.06*grain+.085*track+.123*gutters-.076*pavement;
  pool=smoothstep(.441,.579,level)*(.37+.63*exposed);
  float size=length(fwidth(p));
  if(dist<76.){
   ring=rainRing(p*.77,seaTime*1.35,size*.77)+.66*rainRing(p*1.26+.32,seaTime*1.87,size);
   ring*=exposed*(1.-smoothstep(.18,.88,size));
  }
  vec2 ripple=vec2(c-.5,scuff-.5)*.019+vec2(grain-.5,dust-.5)*.015+ring.xy*.073;
  N=normalize(mix(N,vec3(ripple.x,1.,ripple.y),rain*(.51+.48*pool)));
  col*=1.-rain*(.34+.38*pool)*(.99-.68*max(white,yellow));
 }
 vec3 lit=col*(hemi+vec3(1.89,1.62,1.38)*direct*civicBeam());
 vec3 r=reflect(-V,N);
 float gloss=pow(sat(dot(r,sunSea)),44.)*(.27+.91*scuff);
 float film=clamp(1.32-rough*.76+(.43-.395*seaWeather.y-.33*seaWeather.z)*track,.21,1.);
 float view=pow(1.-sat(dot(N,V)),3.);
 lit+=vec3(1.49,1.148,.842)*(gloss*film*.9+.017*view)*direct*civicBeam();
 if(seaWeather.x<1.){
  lit+=vec3(1.99,.615,.166)*seaWeather.y*direct*film*pow(sat(dot(r,sunSea)),133.);
  lit+=vec3(.67,.888,1.)*ring.z*rain*(.102+.37*pool);
  if(dist<121.){
   vec3 pools=vec3(0.);
   for(int i=0;i<8;i++){
    vec2 q=streetLamps[i]-p;
    float d2=dot(q,q);
    float fall=exp(-.0067*d2);
    float gleam=pow(max(0.,dot(normalize(vec3(q.x,11.2,q.y)),r)),94.);
    pools+=vec3(1.21,.573,.205)*(col*2.57*fall+gleam*(.096+rain*.44)*film);
   }
   lit+=pools*shopHours()*(1.-smoothstep(74.,121.,dist));
  }
 }
 if(hasMirror>.5){
  vec4 m=mirrorVP*vec4(pos,1.);
  vec2 coord=m.xy/m.w*.5+.5+N.xz*vec2(.32,.65);
  float lod=mix(3.48-film*1.62,2.18-1.92*pool,rain);
  vec3 reflection=textureLod(reflectMap,coord,lod).rgb;
  float fr=(.03+.105*view+.031*track*seaWeather.x)*film*(.6+.7*grain)*smoothstep(0.,.06,min(coord.y,1.-coord.y));
  fr*=1.-.66*pavement;
  float edgeFade=smoothstep(-.008,.014,min(min(coord.y,1.-coord.y),min(coord.x,1.-coord.x)));
  fr+=edgeFade*(seaWeather.z*(.015+.062*view)+seaWeather.y*.058)*film;
  float wet=(.111+.43*pool+.278*view)*(.83+.17*grain)*(1.-.66*pavement);
  wet*=1.-.48*max(sat(white),yellow);
  lit=mix(lit,reflection,mix(fr,wet*edgeFade,rain));
 }
 lit*=1.-.66*max(streetFoot(padA,padHeights.x),streetFoot(padB,padHeights.y));
 vec2 under=pos.xz;
 float ao=exp(-dot(under,under)*.044-max(0.,streetEye-7.)*.41);
 lit*=1.-ao*.39;
 float gradient=smoothstep(23.,30.,x);
 lit*=1.-gradient*.22*exp(-.094*abs(x-31.));
 if(navGate.z>0.){
  vec2 ahead=p-yardOffset,dir=normalize(navGate.xy-yardOffset);
  float lengthwise=dot(dir,ahead),side=abs(dot(dir.yx*vec2(1.,-1.),ahead));
  float remaining=length(p-navGate.xy);
  float bar=frontLine(mod(remaining-.66*side+6.,12.)-6.,1.05)*step(side,3.2)*step(64.,remaining);
  float running=fract(remaining*.024-tm*1.2);
  float guide=bar*(.51+.55*running)+.6*frontLine(side-5.,.081);
  lit+=vec3(2.62,1.21,.08)*navGate.z*(guide*step(0.,lengthwise)*step(lengthwise,length(navGate.xy-yardOffset))+frontLine(remaining-66.,.5));
 }
 float rim=max(abs(p.x)-apronEdge,abs(p.y)-apronDepth);
 lit+=vec3(1.76,.408,.025)*(frontLine(rim+2.,.13)+.57*frontLine(rim+3.,.4)*step(.45,fract((p.x+p.y)*.25)));
 lit+=boostLight(pos)*.95+fireBounce(vec3(p.x,0.,p.y))*.53;
 lit+=vec3(.93,.186,.023)*pulseLight(pulseContact,pos,N,.022)*.55;
 lit+=vec3(1.14,.31,.056)*pulseLight(burstLight,pos,N,.0031)*.74;
 lit+=vec3(.047,.426,1.15)*pulseLight(pulseSource,pos,N,.017)*.56;
 for(int i=0;i<${kiteLights};i++){
  vec3 dotAt=kiteSpots[i];
  if(dotAt.z<0.)continue;
  float radius=length(p-dotAt.xy);
  lit*=1.-.45*exp(-.055*radius*radius);
  if(dotAt.z>.5)lit+=vec3(1.8,.61,.03)*frontLine(radius-5.58,.113);
 }
 gl_FragColor=vec4(harborHaze(lit,-V,dist),1.);
}
`;


// Instance styles 1..6 are curtain wall families. Opaque stone, signs and
// columns use the same batch but bypass glazing. Window frequencies are in
// metres so one floor retains its height across all the different towers.
const urbanVertex=`
 attribute vec4 grade;
 attribute float address;
 varying float blockIndex;
 varying vec4 finishType;
 varying vec3 p,n,local;
 void main(){
  vec4 v=modelMatrix*instanceMatrix*vec4(position,1.);
  n=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
  p=v.xyz;
  local=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz))*(position+.5);
  finishType=grade;blockIndex=address;
  gl_Position=projectionMatrix*viewMatrix*v;
 }
`;
const urbanFrag=harborDay+streetShader+`
 varying float blockIndex;
 uniform sampler2D cityMarks;

 varying vec4 finishType;
 varying vec3 p,n,local;
 uniform vec2 yardOffset;
 uniform vec4 burstLight,pulseSource,pulseContact;
 uniform sampler2D streetTops,smap;
 uniform mat4 sunVP;
 float padShade(vec3 v){
  vec3 uv=(sunVP*vec4(v+vec3(0,.046,0),1.)).xyz*.5+.5;
  if(max(abs(uv.x-.5),abs(uv.y-.5))>.494)return 1.;
  vec2 du=1./vec2(textureSize(smap,0));
  float lit=0.;
  for(int j=-1;j<=1;j++)for(int k=-1;k<=1;k++)
   lit+=step(uv.z-.00044,texture2D(smap,uv.xy+vec2(float(j),float(k))*du).r);
  return .39+.61*lit/9.;
 }
 float bin(vec2 uv){vec3 a=fract(uv.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.xxy+a.yzz).x*a.z);}
 // A low resolution plan of the actual towers anchors the reflected city
 // across the avenue. Raise the query point along the reflected sight line.
 vec3 windowView(vec3 W,vec3 r,float dist,float seed){
  vec3 col=harborSky(normalize(vec3(r.x,max(.01,r.y+.10),r.z)),1.28+dist*.003);
  vec3 ground=vec3(.066,.10,.147)*civicFill();
  float edge=sin(r.x*13.+r.z*24.)*.034+sin(r.z*41.-r.x*48.)*.019;
  float low=smoothstep(-.088,.04,r.y-edge);
  col=mix(ground,col,low);
  if(dist<330.){
   vec3 ray=W;
   float stop=0.;
   for(int i=0;i<10;i++){
    ray+=r*(9.+float(i)*3.6);
    vec2 tex=ray.xz/1536.+.5;
    float top=textureLod(streetTops,tex,0.).r*320.;
    if(ray.y<top&&top>.1&&max(abs(tex.x-.5),abs(tex.y-.5))<.5){
     stop=top;
     break;
    }
   }
   if(stop>.1){
    vec2 uv=vec2(ray.x+ray.z,ray.y);
    float windows=bin(floor(uv/vec2(3.25,4.05)));
    vec3 wall=vec3(.041,.083,.15)*(.69+.38*windows+.21*cos(.82*stop));
    wall+=vec3(.15,.184,.22)*smoothstep(.76,.94,fract(uv.y*.24))*.43;
    wall*=civicFill();
    wall+=vec3(.464,.261,.127)*smoothstep(.71,.81,windows)*shopHours();
    col=mix(col,wall,1.-smoothstep(195.,330.,dist));
   }
  }
  return col;
 }
 void main(){
  frontNear(p);
  vec3 W=p+vec3(yardOffset.x,0.,yardOffset.y);
  vec3 N=normalize(n),V=normalize(cameraPosition-p),albedo=finishType.rgb;
  vec3 r=reflect(-V,N);
  float f=length(p-cameraPosition);
  float sun=streetSun(W,N),s=max(0.,dot(N,sunSea))*sun;
  float fres=pow(1.-clamp(dot(N,V),0.,1.),3.);
  float type=finishType.w;
  float age=texture2D(noiseMap,vec2(W.z+W.x,W.y)*vec2(.093,.018)).g;
  float ambient=clamp(.5+.5*N.y,0.,1.);
  float ao=.54+.46*smoothstep(-.88,6.,W.y);
  vec3 fill=mix(vec3(.199,.217,.247),vec3(.563,.736,1.014),ambient);
  vec3 light=fill*ao*civicFill()+vec3(2.81,2.39,1.974)*s*civicBeam();
  vec3 c=albedo*light*(.84+.31*age);
  // Coordinates follow the pane as its floor falls. Five spatially
  // distinct impact zones are retained per building until the next sortie.
  float damage=0.,scar=0.,heat=0.,fall=0.;
  if(blockIndex>=0.&&f<430.){
   int id=int(blockIndex+.5);
   vec4 state=texelFetch(cityMarks,ivec2(0,id),0);
   if(state.x>0.){
    damage=state.x;fall=state.y;
    vec3 rest=W+vec3(0.,state.z,0.);
    for(int k=1;k<6;k++){
     vec4 h=texelFetch(cityMarks,ivec2(k,id),0);
     if(h.w>0.)scar=max(scar,1.-length(rest-h.xyz)/h.w);
    }
    heat=state.w;
    float scorch=smoothstep(.02,.5,scar+.15*(age-.5));
    c*=1.-.79*scorch;
   }
  }
  if(type>.5&&type<6.5&&abs(N.y)<.5){
   float seed=albedo.b*47.;
   vec2 uv=vec2(abs(N.x)>.6?local.z:local.x,local.y);
   float across=type<1.5?2.48:type<2.5?1.61:type<3.5?3.15:type<4.5?2.13:1.94;
   vec2 unit=vec2(across,3.76);
   vec2 panel=uv/unit;
   vec2 room=floor(panel);
   vec2 q=fract(panel);
   float id=bin(room+seed),datum=bin(vec2(floor(room.x*.21),room.y)+seed);
   vec2 fringe=abs(q-.5);
   float spandrel=smoothstep(.334,.36,fringe.y);
   float frame=max(frontGrid(uv.x,across),frontGrid(uv.y,3.76));
   float sheen=.75+.38*id;
   float fade=1.-smoothstep(155.,486.,f);
   float facing=max(.1,dot(V,N));
   // Parallax for the interior floor plate, recessed partition, lowered
   // blind and luminaire. The exterior stays locked to the glass grid.
   vec2 shift=vec2(abs(N.x)>.6?V.z:V.x,V.y)/facing;
   vec2 inside=fract((uv-shift*2.36)/vec2(across*2.,3.76));
   float screen=smoothstep(.42,.48,abs(inside.x-.5));
   float ceiling=step(.79,inside.y)*step(.34,inside.x)*step(inside.x,.72)*step(.25,1.-inside.y+.22);
   float blinds=step(q.y,.2+.8*datum)*smoothstep(.53,.76,id);
   vec3 interior=mix(vec3(.004,.014,.032),vec3(.055,.074,.093),screen+blinds*.65);
   interior+=vec3(1.,.658,.308)*ceiling*step(.53,datum)*(.17+.41*id);
   r.y+=.017*(id-.5)+.007*sin(uv.x*2.);
   r.x+=.024*(datum-.5);
   vec3 sky=windowView(W,r,f,seed);
   float glint=pow(max(0.,dot(r,sunSea)),285.)*sun;
   vec3 glass=sky*mix(vec3(.088,.166,.302),vec3(.42,.63,.88),fres)*sheen;
   glass*=mix(vec3(1.),vec3(.43,.63,.88),smoothstep(235.,676.,f));
   glass+=vec3(.82,.84,.91)*glint*4.21*civicBeam();
   glass+=mix(vec3(.026,.044,.074),interior,fade)*(.52+.39*sun)*civicFill();
   glass+=albedo*(.26+.46*ambient+.31*s)*civicFill();
   glass*=mix(.91,1.12,datum);
   glass*=1.-.37*spandrel*fade;
   // Office groups share a circuit and a colour temperature. Desks,
   // louvres and ceiling lights are at different depths behind the glass.
   // A fractional interpolation error in a per-instance ID is magnified
   // by a second hash. Stabilise inputs before deriving the floor circuit.
   float parcel=floor(blockIndex+.5),family=floor(seed*37.+.5);
   float power=shopHours()*(1.-.34*seaWeather.w)*(1.-smoothstep(.035,.34,fall))*(1.-smoothstep(.05,.47,scar));
   if(power>0.){
    float tower=bin(vec2(parcel,family));
    float circuit=bin(vec2(floor(room.x*.235),room.y)+vec2(parcel*5.3,tower*25.));
    float floorID=bin(vec2(room.y,parcel+family));
    float street=1.-smoothstep(4.,14.,W.y);
    float occupied=smoothstep(.617,.72,.65*circuit+.16*id+.19*floorID+.16*street+.09*tower);
    float temp=bin(vec2(floor(room.x*.093)+floorID,parcel));
    vec3 bulb=mix(vec3(1.36,.577,.193),vec3(1.03,.869,.594),smoothstep(.17,.47,temp));
    bulb=mix(bulb,vec3(.327,.746,1.17),smoothstep(.52,.87,temp));
    vec2 farSide=fract((uv-1.13*shift)/unit);
    float desk=(.27+.73*smoothstep(.254,.45,farSide.y))*mix(.45,1.,screen);
    float slats=.81+.16*cos((uv.y-.1*shift.y)*24.);
    float roomLight=mix(.38+1.76*ceiling+.43*desk,.44*slats,blinds);
    float detail=mix(.49,roomLight,fade);
    float pane=1.-spandrel*(.45+.55*fade);
    glass+=bulb*power*occupied*detail*pane*(.55+.96*id+.24*street);
    glass+=vec3(.041,.094,.165)*power*pane*(.18+.74*circuit);
   }
   vec3 rib=vec3(.33,.363,.413)*light*(.64+.37*age);
   float bay=frontGrid(uv.x,across*(type==2.?3.:5.));
   float floorBand=frontGrid(uv.y,3.76*4.);
   float thin=type<1.5?.81:type<2.5?.39:.59;
   c=mix(glass,rib,clamp((frame*thin+bay*.3)*(.16+.66*fade),0.,1.));
   c=mix(c,rib,clamp((floorBand*.51+bay*.39)*(.39+.61*fade),0.,1.));
   if(type==4.)c=mix(c,rib,(.32+.32*fade)*smoothstep(.33,.434,fringe.x));
   if(type==5.)c=mix(c,rib,.73*spandrel);
   if(type==6.)c*=.54+.61*id;
   if(power>0.){
    // Recessed blade lights and a two-tone fascia on the arcade level.
    float style=bin(vec2(parcel+2.2,family));
    vec3 line=mix(vec3(.041,1.7,3.37),vec3(3.48,.262,.077),step(.71,style));
    if(style<.21)line=vec3(1.48,.108,2.71);
    float strip=frontLine(uv.x-across*1.07,.148)*step(.57,style)*smoothstep(9.,14.,W.y);
    float aisle=frontLine(W.y-9.2,.118)+.49*frontLine(W.y-9.76,.048);
    float fascia=aisle*smoothstep(.11,.17,fract(uv.x/16.))*step(6.,W.y);
    if(W.y>6.6&&W.y<11.8&&f<158.){
     float sy=W.y-9.3,dx=uv.x-.46*sy;
     float panel=1.-smoothstep(3.57,3.71,abs(uv.x-8.));
     float mark=frontLine(mod(dx+.1,1.26)-.63,.373)*step(6.,dx)*step(dx,9.99);
     float border=frontLine(abs(sy)-1.65,.064)*panel;
     float emblem=mark*frontLine(sy,1.16);
     float box=panel*frontLine(sy,1.76);
     c=mix(c,vec3(.009,.021,.042),box*power);
     fascia=fascia*(1.-panel)+border+1.4*emblem;
     c+=line*power*.076*exp(-sy*sy*.77);
    }
    c+=line*power*(strip+1.1*fascia)*(1.-smoothstep(148.,378.,f));
   }
   if(W.y>166.&&W.z< -691.){
    float highlight=exp(-.021*pow(abs(uv.x-11.),2.));
    c+=vec3(.081,.235,.326)*highlight*(.46+.54*sheen);
   }
   if(damage>0.){
    float v=bin(room+vec2(41.,9.));
    float chip=scar*1.36+damage*.27+fall*.68-v*.76-.285;
    float ragged=texture2D(noiseMap,uv*.48).r-.5;
    float hole=smoothstep(-.095,.075,chip+.47*ragged+.055*age);
    // Recessed, scorched offices behind jagged teeth of remaining glass.
    vec3 roomC=vec3(.012,.015,.021)*(.4+1.5*id+.94*screen);
    roomC+=vec3(.053,.049,.043)*spandrel*(.42+age);
    roomC+=vec3(2.9,.43,.022)*smoothstep(.52,.89,id+ragged*.32)*heat*(.68+.32*sin(11.*seaTime+v*38.));
    roomC=mix(roomC,rib*.34,frame*.74);
    c=mix(c,roomC,hole);
    float edge=1.-smoothstep(.01,.072,abs(chip+.47*ragged));
    c+=edge*vec3(.47,.8,1.)*max(0.,scar)*(.54+.77*age);
    c*=1.-.34*smoothstep(.06,.66,scar+.11*age);
   }
   c*=ao*(.63+.37*sun);
  }else if(type>6.5&&type<7.5){
   c+=albedo*2.48;
  }else if(type>7.5&&type<8.5){
   c+=harborSky(r,3.)*vec3(.046,.12,.19)*(.5+.74*fres);
   c+=sun*vec3(1.42,1.04,.82)*pow(max(0.,dot(r,sunSea)),59.)*civicBeam();
  }else if(type>11.5){
   c+=vec3(.059,1.13,2.42)*shopHours();
  }else if(type>10.5){
   c+=vec3(6.23,2.97,1.07)*shopHours();
  }else if(type>9.5){
   c*=.72+.31*age-.23*max(frontGrid(W.x,4.),frontGrid(W.z,4.));
  }else if(type>8.5){
   vec2 q=vec2(local.x+local.z,local.y);
   c*=1.-.59*frontGrid(q.x,2.76)-.31*frontGrid(q.y,1.64);
   c+=vec3(.071,.083,.11)*fres*civicFill();
  }
  if(seaWeather.w>.0&&N.y>.77&&W.y>0.&&type<10.5){
   float wet=seaWeather.w*(.25+.38*age)*(.31+.69*fres);
   c=mix(c,vec3(.158,.268,.347)*(.66+.55*age),wet);
  }
  // The foundation stays at street level. Negative IDs below -1 refer to
  // the same parcel as its moving shell, but never inherit the drop.
  if(blockIndex< -1.5&&f<390.){
   float collapse=texelFetch(cityMarks,ivec2(0,int(-blockIndex-1.5)),0).y;
   if(collapse>.35){
    vec3 dust=texture2D(noiseMap,W.xz*.081).rgb;
    float fleck=texture2D(noiseMap,W.xz*.93+dust.gb*.081).r;
    float patchiness=.58*dust.r+.28*dust.b+.14*fleck;
    float soot=smoothstep(.20,.70,patchiness);
    vec3 burnt=vec3(.034,.029,.028)*light*(.43+.55*dust.g+.81*fleck);
    c=mix(c,burnt,(.48+.49*soot)*smoothstep(.35,.88,collapse));
   }
  }else if(fall>.0){
   float split=bin(floor(vec2(W.x+W.z,W.y)/vec2(2.4,3.76)));
   float crumble=(1.-smoothstep(.0,13.,W.y))*smoothstep(.04,.4,fall);
   c*=1.-(.51+.43*split)*crumble;
   if(crumble>.46+.49*split&&N.y<.25)discard;
  }
  if(N.y>.81&&f<81.&&W.y>3.){
   c*=padShade(p);
   float contact=exp(-dot(p.xz,p.xz)*.051-abs(p.y+6.62-streetEye)*.54);
   c*=1.-.56*contact;
  }
  if(f<195.)c+=fireBounce(W)*(.29+.67*ambient);
  if(f<125.){
   vec3 b=burstLight.xyz-p;
   vec3 u=pulseSource.xyz-p;
   c+=vec3(1.28,.43,.124)*burstLight.w/(1.+dot(b,b)*.007);
   c+=vec3(.027,.285,1.08)*pulseSource.w/(1.+dot(u,u)*.034);
  }
  gl_FragColor=vec4(harborHaze(c,-V,f),1.);
 }
`;

function cityBuildings(root,detail,plan,light){
 let state=340;
 const rd=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 const paint=new T.ShaderMaterial({uniforms,vertexShader:urbanVertex,fragmentShader:urbanFrag});
 // Batch by district rather than object. Cull railings and street furniture
 // by distance, while retaining the architectural silhouettes on mobile.
 const batches=new Map(),tmp=new T.Object3D(),ink=new T.Color(),boxGeo=new T.BoxGeometry();
 let district=root,small=false,lot=-1,prop=null;
 const parcels=plan.lots.map(()=>[]),hardware=new Map();
 const props=(type,x,z)=>plan.addresses.get(type+'/'+x+'/'+z);

 function add(x,y,z,w,h,d,color,type=0,angle=0,bank=0,pitch=0){
  const sector=small?168:450;
  const id=Math.floor(x/sector)+'/'+Math.floor(z/sector)+'/'+Number(small)+'/'+Number(district===detail);
  if(!batches.has(id))batches.set(id,{m:[],c:[],id:[],short:small,district});
  const batch=batches.get(id);
  tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(pitch,angle,bank,'YXZ');tmp.updateMatrix();
  if(lot>=0||prop){
   const entry={batch,slot:batch.m.length};
   if(lot>=0)parcels[lot].push(entry);
   if(prop){
    if(!hardware.has(prop.id))hardware.set(prop.id,[]);
    hardware.get(prop.id).push(entry);
   }
  }
  batch.id.push(lot);
  batch.m.push(tmp.matrix.clone());
  ink.setHex(color);
  batch.c.push(ink.r,ink.g,ink.b,type);
 }
 function rail(a,b,w,h,color,type=0,lap=.04){
  const v=b.clone().sub(a),m=a.clone().lerp(b,.5);
  add(m.x,m.y,m.z,w,h,v.length()+lap,color,type,Math.atan2(v.x,v.z),0,-Math.atan2(v.y,Math.hypot(v.x,v.z)));
 }
 const limestone=0xdedbce,cream=0xf0eee3,rim=0x9299a2,trim=0x3a4857,base=0x66707a;
 const glazing=[0x234361,0x1d3458,0x345a6e,0x294863,0x2a394e,0x22344a];
 function office(x,z,w,d,h,style,rich){
  const color=glazing[style],stone=style%3===0?cream:style%3===1?0xc2bfb8:0x89969c;
  const podium=rich?12.36:0;
  const pad=rich&&h<75,width=pad?w:w*.86,depth=pad?d:d*.88;
  if(rich){
   add(x,2.93,z,w-2,5.86,d-2,0x182d46,6);
   add(x,6.16,z,w+.68,1.,d+.68,stone,9);
   add(x,9.24,z,w-.25,5.22,d-.25,color,1);
   add(x,12.25,z,w+.18,1.14,d+.18,stone);
   small=true;
   for(const s of [-1,1]){
    for(let j=-3;j<=3;j++){
     add(x+s*(w*.5-.48),3,z+d*j/6.8,.98,6,1.12,stone);
     add(x+w*j/6.8,3,z+s*(d*.5-.48),1.12,6,.98,stone);
    }
    add(x+w*s*.5,5.54,z,.36,.11,d*.94,0xffd6a3,7);
    add(x,5.54,z+s*d*.5,w*.94,.11,.36,0xffd6a3,7);
    add(x+w*s*.476,12.94,z,.82,.72,d*.91,0x65762a);
    add(x,12.94,z+s*d*.468,w*.96,.72,.71,0x72833c);
   }
   small=false;
  }
  const cap=h-podium,thick=Math.max(.98,w*.039);
  add(x,podium+cap*.5,z,width,cap,depth,color,style+1);
  if(rich||w>39){
   for(const s of [-1,1]){
    for(const v of [-1,1]){
     const X=x+s*(width*.5-.48),Z=z+v*(depth*.5-.48);
     add(X,podium+cap*.5,Z,thick,cap+1,thick,stone,9);
    }
    if(rich&&w>37)add(x+s*width*.5,podium+cap*.5,z,2.1,cap+2,3.,stone,9);
    if(rich&&d>37)add(x,podium+cap*.5,z+s*depth*.5,3.,cap+2,2.1,stone,9);
   }
   if(style===2||style===4)for(let y=27;y<h-7;y+=25)
    add(x,y,z,width+1.62,1.5,depth+1.62,stone);
  }
  add(x,h,z,width+1.16,1.89,depth+1.16,stone);
  if(pad){
   // Mark a clear touchdown zone, keeping plant rooms off the landing pads.
   add(x,h+.958,z,width-.4,.026,depth-.4,0x495763,10);
   const radius=Math.min(Math.min(width,depth)*.346,17);
   for(let i=0;i<32;i++){
    const a=i*Math.PI/16;
    add(x+radius*Math.cos(a),h+.99,z+radius*Math.sin(a),.45,.04,radius*.172,0xf2de9e,0,-a);
   }
   for(const s of [-1,1]){
    add(x+s*radius*.31,h+1,z,1.07,.042,radius*.94,0xe2e7dd);
    add(x,h+1,z+s*radius*1.12,.74,.055,2,0xffb248);
    for(const k of [-1,1]){
     const xx=x+s*(width*.5-2.1),zz=z+k*(depth*.5-2.1);
     add(xx,h+1.3,zz,1.18,.7,1.18,0x263747);
     add(xx,h+1.8,zz,1.12,.42,1.12,0x45edee,7);
    }
    add(x+s*(width*.5-.87),h+1,z,.32,.05,depth-1.7,0xffaa22);
    add(x,h+1,z+s*(depth*.5-.87),width-1.7,.05,.32,0xffaa22);
   }
   add(x,h+1,z,radius*.55,.048,.9,cream);
   return;
  }
  add(x,h+2.8,z,width*.68,4.57,depth*.64,base,9);
  if(!rich)return;
  for(let i=0;i<5;i++){
   const rx=x+(.5-rd())*width*.6,rz=z+(.5-rd())*depth*.5;
   add(rx,h+5.7,rz,3.1,1.7,3.5,rim);
   add(rx,h+6.6,rz,2.6,.15,2.84,trim);
  }
  if(h>75){
   const radio=7+21*rd();
   add(x,h+radio*.5,z,.53,radio,.53,trim);
   add(x,h+radio,z,.77,.93,.77,0xf14122,7);
   add(x-3,h+radio*.3,z,.24,radio*.6,.24,cream);
  }
 }
 for(const [i,b] of plan.lots.entries()){
  lot=i;office(b.x,b.z,b.w,b.d,b.h,b.style,true);
 }
 lot=-1;
 // The three cyan crowns are visible from both sides of the harbour.
 function crown(x,z,w,h){
  for(let tier=0;tier<4;tier++){
   const y=h*[0,.32,.74,.9][tier],rise=h*[.32,.42,.16,.093][tier];
   const r=w*[1,.84,.66,.46][tier];
   add(x,y+rise*.5,z,r,rise,r,0x08577a,2);
   add(x,y+rise,z,r*1.04,2.2,r*1.04,cream);
   for(const s of [-1,1])for(const k of [-1,1]){
    add(x+s*r*.49,y+rise*.5,z+k*r*.49,4.6,rise+7.7,4.6,cream);
    add(x+s*r*.51,y+rise*.5,z+k*r*.29,2.1,rise,1.6,0xc8dfdf,8);
    add(x+s*r*.29,y+rise*.5,z+k*r*.51,1.6,rise,2.1,0xf5ead2,8);
   }
   if(tier===3){
    add(x,y+rise*.63,z,r+.66,rise*.42,r+.66,0x24cffa,7);
    for(let i=-2;i<=2;i++)add(x+r*.206*i,y+rise*.5,z+r*.53,1.53,rise,2.7,cream);
   }
   for(let k=1;k<rise/11.7;k++)add(x,y+k*11.7,z,r+.66,1.16,r+.66,0x9eabb6,8);
  }
  add(x,h*1.026,z,w*.217,h*.065,w*.217,0x1e3543,8);
  add(x,h*1.07,z,2.44,h*.11,2.44,cream);
  add(x,h*1.124,z,2.6,3.8,2.6,0x6fffff,7);
 }
 crown(743,-760,86,392);crown(621,-803,69,304);crown(835,-806,66,282);
 // Dense second silhouette. Vary the skyline height by neighbourhood.
 for(let i=0;i<235;i++){
  const x=rd()*3130-1470,z=rd()*3070-1620;
  if(x<839&&x>-762&&Math.abs(z)<820||x<0&&Math.abs(z-160)<55)continue;
  if(x>604&&x<1380&&z>-648&&z<960)continue;
  const w=23+rd()*55,h=(28+rd()*178)*(x>1240?.56:1);
  office(x,z,w,w*(.68+rd()*.49),h,i%5,false);
 }


 // Red box girders, edge barriers, bearing shoes and branching pier heads.
 const redOxide=0xe45526;
 for(const {a,b,pier} of plan.spans){
  const A=V(a[0],a[2],a[1]),B=V(b[0],b[2],b[1]);
  const angle=Math.atan2(B.x-A.x,B.z-A.z);
  const right=V(Math.cos(angle),0,-Math.sin(angle));
  const point=(v,u,y)=>v.clone().addScaledVector(right,u).add(V(0,y,0));
  // Lap the girders across the outside of a 9° bend. Butt joints would
  // leave a wedge of sky visible from directly below the flyover.
  const along=(u,y,w,h,c,t=0)=>rail(point(A,u,y),point(B,u,y),w,h,c,t,.06+.162*(Math.abs(u)+w/2));
  along(0,0,17,1.13,0xa3a4a1);along(0,.61,16,.16,0x41424a);
  along(0,.70,.23,.025,0xf7b84e);
  for(const u of [-7.45,7.45])along(u,.70,.19,.025,0xe8ece0);
  for(const s of [-1,1]){
   along(8.31*s,1.19,.55,1.22,limestone);
   along(8.31*s,2.34,.18,.19,rim,12);
   along(7.92*s,-1.34,.84,2.62,redOxide);
   along(7.92*s,-2.64,1.13,.23,0x522f2a);
   along(4.11*s,-1.63,1.14,2.35,trim);
   small=true;
   along(7.9*s,-.42,1.22,.1,0xff974d);
   along(7.3*s,-2.2,.13,.16,0xe2b690,7);
   for(let i=0;i<5;i++){
    const v=point(A.clone().lerp(B,i/5),8.35*s,1.87);
    add(v.x,v.y,v.z,.17,1.21,.16,base);
   }
   small=false;
  }
  add(A.x,A.y-1.94,A.z,16,1.08,.7,base,0,angle);
  if(!pier)continue;
  const top=A.y-3.29;
  add(A.x,top*.34,A.z,3.84,top*.68,3.36,limestone,9,angle);
  add(A.x,top-.52,A.z,14.1,1.32,3.73,cream,9,angle);
  add(A.x,.45,A.z,5.7,1.16,5.4,rim,9,angle);
  for(const s of [-1,1]){
   rail(point(A,.56*s,top*.48-A.y),point(A,5*s,-4.),3.4,3.42,limestone,9);
   rail(point(A,.67*s,top*.48-A.y).add(V(0,0,-1.73)),point(A,5.2*s,-4.).add(V(0,0,-1.73)),.33,.24,trim);
   const v=point(A,s*4.1,-2.95);add(v.x,v.y,v.z,2.36,.61,1.88,trim,0,angle);
  }
 }
 // Port silhouette and cable-stayed span. The deck crosses the inlet,
 // leaving the player side of the seawall clear.
 const axis=V(.861,0,.508),bridge=V(1120,32,-211);
 const normal=V(-axis.z,0,axis.x);
 const br=(u,y,side)=>bridge.clone().addScaledVector(axis,u).addScaledVector(normal,side).add(V(0,y,0));
 rail(br(-573,0,0),br(855,0,0),25,5.2,0xe6e7de);
 rail(br(-573,-3.4,0),br(855,-3.4,0),18,2.,trim);
 for(let i=-5;i<9;i++)if(Math.abs(i)>3){
  rail(br(i*100,-33,0),br(i*100,0,0),10,9,limestone);
 }
 for(const x of [-176,176]){
  for(const s of [-1,1]){
   rail(br(x,-34,s*12),br(x,125,s*2.5),5.6,7.7,cream);
   for(let j=0;j<13;j++)for(const e of [-1,1]){
    rail(br(x,114-j*4.63,s*(3+j*.26)),br(x+e*(157-j*10.5),2,s*11),.52,.52,0xeceadd);
   }
  }
  rail(br(x,-3,-16),br(x,-3,16),9,7,base);
 }
 add(1024,2,-512,915,9,187,0x544f50,9);
 for(let i=0;i<9;i++){
  const x=657+62*i,z=-453-(i%2)*27;
  for(const k of [-1,1]){
   rail(V(x+k*12,5,z),V(x+k*4,52,z),2.8,3,redOxide);
   rail(V(x+k*4,51,z),V(x+k*5,83,z-11),1.97,1.97,redOxide);
   rail(V(x+k*4,83,z-11),V(x+k*4,51,z+54),.56,.56,trim);
  }
  add(x,51,z+18,8,3.6,90,redOxide);
  add(x,44,z+11,9,8,11,cream);
  add(x,37,z+42,.47,27,.47,trim);
  add(x,23,z+42,8,2,4,0xc36b20);
 }
 add(605,0,0,5,2,1390,0xa29e95,9);
 add(605,1.78,0,.21,.2,1390,trim);
 for(let j=-31;j<=34;j++){
  add(604.6,1.44,j*19,.42,1.04,.46,trim);
  add(604.6,2.03,j*19,.47,.25,.51,0xfbe2a1,7);
  add(595,.54,j*19,3.4,1.23,16,0x939182,9);
  add(595,1.37,j*19,2.88,.65,15.44,0x6a7e37);
 }
 // Arcade surrounding the civic square. Slim copper fascia picked up by
 // sunlight, a mirrored soffit and repeated supports at pedestrian scale.
 for(const s of [-1,1]){
  const edge=352+94*s;
  for(let i=-2;i<=2;i++){
   const z=27+i*18;
   add(edge,5.8,z,1.1,11.6,1.47,limestone,9);
   add(edge,11.8,z,9.43,1.62,17.93,0xab6936,8);
   add(edge,12.77,z,8.8,.43,17.38,0x718442);
   add(edge-s*4.73,11.6,z,.24,.21,17.54,0xf2d8a1,7);
   add(edge,1.09,z+4.22,3.88,2.18,6,0x889663,9);
  }
 }
 // Low skyline in the far port and stacks of marine containers.
 for(let i=0;i<78;i++){
  const x=566+(i%5)*6,z=-466-Math.floor(i/5)*8.5;
  const h=(1+(i%3))*2.77;
  add(x,h*.5,z,5.76,h,8.05,[0xa84e32,0x25617c,0xb9afa1,0x304c65][i%4],9);
 }
 for(let i=0;i<32;i++)add(560+36*i,10,-544,32,16+8*rd(),40,0x788797,9);
 // Thresholds, wayfinding panels and arcades.
 small=true;
 for(const [i,r] of plan.lots.entries()){
  if(Math.max(Math.abs(r.x),Math.abs(r.z))>700)continue;
  lot=-2-i;
  add(r.x,.116,r.z,r.w+9,.31,r.d+9,0x9b9893,9);
 }
 lot=-1;
 for(const x of [500,340,180,20,-140,-300,-460])for(let j=-3;j<=3;j++){
  const z=160*j;
  for(const s of [-1,1]){
   const edge=x+26*s;
   if(x===20&&Math.abs(z)<240)continue;
   add(edge,.08,z+80,1.45,.22,111,0x8f9299,9);
   prop=props("signal",edge,z-24*s);
   add(edge,3.86,z-24*s,.23,7.72,.23,trim);
   add(edge-4.4*s,7.25,z-24*s,9.3,.17,.17,trim);
   add(edge-8*s,6.9,z-24*s,2.56,.95,.55,0x1b242a);
   for(let k=0;k<3;k++)add(edge+(.76*k-8.7)*s,6.92,z-24*s,.52,.53,.65,k===0?0x19ffcb:0x272e32,k===0?7:0);
   for(const u of [-28,13,47]){
    const zz=z+80+u;
    prop=props("lamp",edge,zz);
    add(edge,5.68,zz,.16,11.4,.16,0x454852);
    add(edge-1.46*s,11.39,zz,3.13,.15,.21,rim);
    add(edge-2.76*s,11.25,zz,1.22,.18,.49,cream,11);
   }
   for(let k=-5;k<5;k++){
    const zz=z+85+k*10;
    prop=props("rail",edge,zz);
    add(edge,1.22,zz,.086,.098,10,trim);
    add(edge,.62,zz,.06,.064,10,base);
    add(edge,.64,zz-5,.117,1.28,.115,0x595856);
    if(k===4)add(edge,.64,zz+5,.117,1.28,.115,0x595856);
   }
   prop=null;
  }
 }
 district=detail;
 for(const [x,z,r,s] of plan.cars){
  prop=props("car",x,z);
  const col=[0xc5d0de,0x363c47,0xe9e8e3,0x416189,0xb8542f][Math.floor(r*5)];
  add(x,.73,z,2.,.69,4.92,col,8);
  add(x,.42,z,1.98,.22,4.98,0x222631);
  add(x,1.28,z+.19*s,1.83,.62,2.25,0x101924,8);
  add(x,1.61,z+.19*s,1.79,.126,2.27,col,8);
  for(const k of [-1,1]){
   add(x,1.31,z+.19*s+k*1.31,1.816,.11,.983,0x182d41,8,0,0,.751*k);
   add(x,1.25,z+.19*s+k*.09,1.88,.5,.11,0x1e2329);
   add(x,.64,z+k*2.48,1.2,.139,.035,0x151d22);
   add(x,.67,z+k*2.51,.49,.24,.026,0xd6d6ca);
  }
  for(let d of [-1,1]){
   add(x+.74*d,.81,z+s*2.455,.44,.21,.08,0xda2a12,7);
   add(x+.69*d,.82,z-s*2.455,.54,.19,.087,0xf5ede0,7);
   for(const k of [-1,1]){
    add(x+d*.926,.407,z+1.52*k,.232,.785,.749,0x181820);
    add(x+d*1.05,.407,z+1.52*k,.04,.452,.46,0xa5adbb);
   }
  }
 }
 prop=null;
 for(const [x,z] of plan.trees){
  add(x,.36,z,2.89,.69,4.8,0xbbafa2,9);
  add(x,.81,z,2.56,.43,4.32,0x647636);
 }
 const localItems=[];
 let count=0;
 for(const group of batches.values()){
  const geometry=boxGeo.clone();
  geometry.setAttribute('grade',new T.InstancedBufferAttribute(new Float32Array(group.c),4));
  geometry.setAttribute('address',new T.InstancedBufferAttribute(new Float32Array(group.id),1));
  const mesh=group.mesh=new T.InstancedMesh(geometry,paint,group.m.length);
  group.m.forEach((m,i)=>mesh.setMatrixAt(i,m));
  mesh.computeBoundingSphere();
  mesh.name=group.short?'Street furniture':'Harbor district';
  group.district.add(mesh);
  if(group.short)localItems.push(mesh);
  count+=mesh.count;
 }
 boxGeo.dispose();
 return {count,hardware,parcels,update(p){
  for(const m of localItems){
   const s=m.boundingSphere;
   m.visible=Math.hypot(p.x-s.center.x,p.z-s.center.z)<(light?160:270)+s.radius;
  }
 },showAll(){for(const m of localItems)m.visible=true}};
}


// Two intersecting alpha-tested planes give each tree a trunk and a
// readable canopy when looking down a cross street. The sun uses the same
// silhouettes as the main view.
function streetTrees(parent,plan,light){
 const material=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
  vertexShader:treeViewVertex+`varying vec2 st;varying vec3 p;varying float shade;
   attribute vec2 choice;
   void main(){
    st=vec2(mix(.005,.995,uv.x)*.5+choice.x*.5,uv.y);
    shade=choice.y;treeVisibility=crownVisibility(.168);
    vec4 v=modelMatrix*instanceMatrix*vec4(position,1.);
    p=v.xyz;gl_Position=projectionMatrix*viewMatrix*v;
   }`,
  fragmentShader:weatherBlock+streetShader+treeViewFragment+`
   varying vec3 p;
   varying vec2 st;
   varying float shade;
   uniform sampler2D streetLeaves;
   uniform vec2 yardOffset;
   void main(){
    vec4 leaf=texture2D(streetLeaves,st);
    if(leaf.a<.48)discard;
    treeFade();
    float d=length(p-cameraPosition);
    vec3 w=p+vec3(yardOffset.x,0.,yardOffset.y);
    float light=streetSun(w+sunSea*2.,vec3(0,1,0));
    vec3 c=pow(leaf.rgb,vec3(2.27))*shade;
    c*=mix(vec3(.333,.416,.502),vec3(1.34,1.22,.95),light);
    c*=(.63+.66*st.y)*mix(civicFill(),civicBeam(),.6*light);
    gl_FragColor=vec4(harborHaze(c,normalize(p-cameraPosition),d),1.);
   }
  `});
 const treeList=plan.trees.filter(([x,z,h],i)=>!light||i%2||x>280);
 const planes=new T.PlaneGeometry();
 const num=treeList.length*2;
 const color=new T.InstancedBufferAttribute(new Float32Array(num*2),2);
 planes.setAttribute('choice',color);
 const mesh=new T.InstancedMesh(planes,material,num),tmp=new T.Object3D();
 let index=0;
 for(const [x,z,h,seed] of treeList){
  for(let j=0;j<2;j++){
   tmp.rotation.y=(j-.5)*1.571+seed*.56;
   tmp.position.set(x,h*.5+.81,z);tmp.scale.set(h*(.88+.21*seed),h,1);
   tmp.updateMatrix();mesh.setMatrixAt(index,tmp.matrix);
   color.setXY(index++,seed>.49?1:0,.74+.41*seed);
  }
 }
 mesh.name='Zelkova / plane trees';parent.add(mesh);
 return mesh;
}
function buildCityFront(parent,material){
 const group=new T.Group(),stock=new T.Group(),detail=new T.Group();
 group.name='CITY FRONT';parent.add(group);group.add(stock);stock.add(detail);
 initWeatherMaps();
 const plan=surveyFront(),day=streetClimate(cockpit.climate);
 const light=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
 const sky=new T.Mesh(new T.BoxGeometry(1,1,1),new T.ShaderMaterial({uniforms,side:T.BackSide,depthWrite:false,
  vertexShader:`varying vec3 ray;void main(){ray=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}`,
  fragmentShader:harborDay+`
   varying vec3 ray;
   void main(){
    vec3 r=normalize(ray);
    vec3 c=harborSky(r,0.);
    float disk=1.-smoothstep(.012,.014,length(r-sunSea));
    c+=vec3(19.,14.,9.)*disk*seaWeather.x;
    if(seaWeather.y>.0)c+=vec3(23.,12.,3.6)*seaWeather.y*(1.-smoothstep(.019,.021,length(r-sunSea)));
    if(seaWeather.z>.0)c+=nightDetail(r,max(0.,r.y))*seaWeather.z;
    gl_FragColor=vec4(c,1.);
   }
  `}));
 sky.name='Pacific / waterfront';sky.frustumCulled=false;sky.renderOrder=6;group.add(sky);
 // Texture of contiguous roof heights for the distant glass query.
 const side=512,map=new Uint8Array(side*side);
 for(const r of plan.lots){
  for(let j=Math.max(0,Math.floor((r.z-r.d*.5)/3+256));j<Math.min(512,(r.z+r.d*.5)/3+256);j++)
   for(let i=Math.max(0,Math.floor((r.x-r.w*.5)/3+256));i<Math.min(512,(r.x+r.w*.5)/3+256);i++)
    map[i+j*side]=Math.min(255,Math.round(r.h*255/320));
 }
 const tops=new T.DataTexture(map,side,side,T.RedFormat);tops.needsUpdate=true;
 const targetWidth=light?1792:3328;
 const lightMap=new T.WebGLRenderTarget(targetWidth,targetWidth*.75,{format:T.RedFormat,type:T.UnsignedByteType});
 lightMap.depthTexture=new T.DepthTexture(targetWidth,targetWidth*.75,T.UnsignedIntType);
 lightMap.depthTexture.magFilter=lightMap.depthTexture.minFilter=T.NearestFilter;
 const key=new T.OrthographicCamera(-906,906,682,-682,1,3120);
 const baked=V();
 let pending=true;
 const leaves=new T.TextureLoader().load('ZELKOVA_WEBP',()=>{pending=true;dirty=true});
 Object.assign(uniforms,{streetEye:{value:7},streetLeaves:{value:leaves},streetTops:{value:tops},
   streetVP:{value:new T.Matrix4().multiplyMatrices(key.projectionMatrix,key.matrixWorldInverse)},
   streetDepth:{value:lightMap.depthTexture}});
 const architecture=cityBuildings(stock,detail,plan,light),trees=streetTrees(detail,plan,light);
 const damage=buildFracture(group,architecture,plan,light,tops);
 const weather=streetWeather(group,plan,light);
 // The alpha atlas selection lives in the instance attribute.
 const leafMask=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{leaf:{value:leaves}},colorWrite:false,
  vertexShader:`attribute vec2 choice;varying vec2 st;void main(){
    st=vec2(mix(.005,.995,uv.x)*.5+choice.x*.5,uv.y);
    gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);
   }`,fragmentShader:`uniform sampler2D leaf;varying vec2 st;void main(){if(texture2D(leaf,st).a<.48)discard;gl_FragColor=vec4(1.);}`});
 const grove=streetGrove(detail,plan,light);
 const sunScene=new T.Scene();
 function bake(){
  baked.copy(day.dir);
  key.position.copy(baked).multiplyScalar(1520);key.position.y+=86;
  key.lookAt(0,86,0);key.updateMatrixWorld();
  uniforms.streetVP.value.multiplyMatrices(key.projectionMatrix,key.matrixWorldInverse);
  const previous=renderer.getRenderTarget();
  const original=[];
  architecture.showAll();grove.shadows(true);
  sunScene.add(stock);
  stock.traverse(o=>{
   if(!o.isMesh)return;
   original.push([o,o.material]);o.material=o===trees?leafMask:shadowMat;
  });
  try{
   renderer.setRenderTarget(lightMap);renderer.render(sunScene,key);
   pending=false;
  }finally{
   for(const [o,m] of original)o.material=m;
   grove.shadows(false);group.add(stock);renderer.setRenderTarget(previous);
  }
 }
 const floorMat=material(streetShader+cityRoad());
 floorMat.side=T.FrontSide;
 begin();box(-335,-.22,0,1880,.44,1540,0x666666);
 const floor=finish('Marine avenue',group,floorMat);
 const waterMat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
  vertexShader:`varying vec3 p;void main(){vec4 v=modelMatrix*vec4(position,1.);p=v.xyz;gl_Position=projectionMatrix*viewMatrix*v;}`,
  fragmentShader:harborDay+streetLight+`
   varying vec3 p;
   uniform vec2 yardOffset;
   void main(){
    // Fade the legacy clear-day probe out of the reflected pass only.
    // The reflection mip chain integrates this screen-stable coverage.
    if(cameraPosition.y<0.){
     if(seaWeather.x<=0.)discard;
     float coverage=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))));
     if(coverage>=seaWeather.x)discard;
    }
    vec2 w=p.xz+yardOffset;
    vec3 v=normalize(cameraPosition-p);
    vec3 a=texture2D(noiseMap,w*vec2(.004,.021)+seaTime*.006).rgb;
    float b=texture2D(noiseMap,w.yx*vec2(.003,.011)-seaTime*.004).g;
    vec3 n=normalize(vec3((a.g-.49)*.63,1.,(b-.49)*.58));
    vec3 r=reflect(-v,n);
    float lit=pow(max(0.,dot(sunSea,r)),442.);
    vec3 c=mix(vec3(.011,.31,.39)*civicFill(),harborSky(r,2.)*.47,pow(1.-max(0.,dot(v,n)),2.5));
    c+=vec3(4.,3.13,2.18)*lit*civicBeam();
    c=mix(c,vec3(.45,.74,1.08)*civicFill(),smoothstep(413.,2390.,length(cameraPosition-p)));
    gl_FragColor=vec4(c,1.);
   }`});
 const bay=new T.Mesh(new T.PlaneGeometry(6700,6700),waterMat);
 bay.rotation.x=-Math.PI/2;bay.position.y=-1.24;group.add(bay);
 function update(p,t){
  day.apply(p);
  weather.update(p,day.mix);
  // A small elevation change near the horizon can move a cast shadow
  // across the whole road. Tighten the tolerance at grazing incidence.
  const tolerance=cockpit.climate.moving?(light?.083:.034)*day.dir.y:1e-6;
  if(baked.distanceToSquared(day.dir)>tolerance*tolerance)pending=true;
  if(trees.visible===cockpit.deepTrees||grove.root.visible!==cockpit.deepTrees){
   trees.visible=!cockpit.deepTrees;grove.root.visible=cockpit.deepTrees;pending=true;
  }
  grove.update(p);
  const u=uniforms;
  u.streetEye.value=p.y+6.62;
  u.seaTime.value=t;
  if(detail.visible!==cockpit.streetDetail){detail.visible=cockpit.streetDetail;pending=true}
  if(damage(p))pending=true;
  if(pending)bake();
  architecture.update(p);
  // Sample the direct sun over the biped before applying it to its metal.
  // The window shader uses the matching shadow from the static depth atlas.
  const ray=day.colors.light;
  let brightness=1;
  for(const rect of plan.blocks){
   const top=p.district?.facades[rect.lot]?.h??rect.h;
   if(top<=0)continue;
   const x=(rect.x-p.x)/ray[0],z=(rect.z-p.z)/ray[2];
   const nx=rect.w/ray[0],nz=-rect.d/ray[2];
   const near=Math.max(0,x-nx,z-nz);
   if(near<Math.min(x+nx,z+nz)){
    brightness=Math.min(brightness,.28+.72*gaitEase((p.y+11.6+near*ray[1]-top)/9.));
   }
  }
  for(const {a,b} of plan.spans){
   const y=a[2]-p.y-7.4;
   if(y<0)continue;
   const dx=p.x+ray[0]*y/ray[1]-a[0],dz=p.z+ray[2]*y/ray[1]-a[1];
   const x=b[0]-a[0],z=b[1]-a[1],k=gaitSat((x*dx+z*dz)/(x*x+z*z));
   brightness=Math.min(brightness,.3+.7*gaitEase((Math.hypot(dx-x*k,dz-z*k)-6.)/4.4));
  }
  u.oceanKey.value.multiplyScalar(brightness);

 }
 return {group,sky,floor,update,count:architecture.count,weather:()=>({...weather.stats})};
}
