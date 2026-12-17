// METROPOLIS. City coordinates are surveyed on a 1254-square harbour plate.
// The visual depth is compressed below flight level so the parallax of the
// expressways reads within the existing 640 x 960 m play space.
const harborPlan={width:1254,pitch:5.15,east:484,south:887,depth:890};
function metropolisSky(group){
 const {width,pitch,east,south,depth}=harborPlan;
 const harbor=new T.TextureLoader().load('HARBOR_WEBP',()=>{dirty=true});
 harbor.anisotropy=4;harbor.wrapS=harbor.wrapT=T.MirroredRepeatWrapping;
 uniforms.harborMap={value:harbor};
 uniforms.harborFrame={value:new T.Vector4(east/width,1-south/width,1/(width*pitch),depth)};
 uniforms.cityPower={value:1};
 const mat=new T.ShaderMaterial({uniforms,depthWrite:false,side:T.BackSide,
  vertexShader:`varying vec3 ray;
   void main(){
    ray=position;
    gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
   }`,
  fragmentShader:weatherBlock+'uniform sampler2D noiseMap;\n'+marineSky+`
   uniform sampler2D harborMap;
   uniform vec4 harborFrame;
   uniform vec2 yardOffset;
   uniform float cityPower;
   varying vec3 ray;
   vec3 shoreline(vec3 d,vec3 air){
    float h=max(.008,-d.y);
    vec2 eye=yardOffset+cameraPosition.xz;
    vec2 pos=eye+d.xz*(harborFrame.w+cameraPosition.y)/h;
    float dist=length(pos);
    // Keep the first district registered to the tower and bridge meshes.
    // Distant streets merge into a shelf of light at the horizon.
    vec2 farField=pos/(1.+max(0.,dist-3650.)*.000084);
    vec2 uv=harborFrame.xy+farField*vec2(1.,-1.)*harborFrame.z;
    vec3 t=texture2D(harborMap,uv,-.38).rgb;
    vec3 area=textureLod(harborMap,uv,4.7).rgb;
    float water=(1.-smoothstep(.024,.154,t.x+t.y*.45))*(1.-smoothstep(.074,.35,area.x));
    float warm=smoothstep(.12,.53,t.r-t.b);
    float pearl=smoothstep(.36,.81,t.b);
    float block=windCloud(pos*.00105,1.);
    float arterial=smoothstep(.19,.43,t.r-t.b)*smoothstep(.47,.89,t.r);
    float lamps=windCloud(pos*.027,clamp(log2(length(fwidth(pos))*.52),.2,6.));
    vec3 arc=t*t*(.104+.75*t.r*t.r);
    arc*=.36+.78*lamps+1.08*arterial;
    arc*=mix(vec3(.85,1.07,1.29),vec3(2.17,.83,.33),warm);
    arc+=vec3(.075,.128,.189)*pearl*pearl;
    // Broad glow is driven by the same light map, never a screen halo.
    arc+=area*area*vec3(.11,.046,.059);
    vec3 road=vec3(.052,.069,.106)+.36*t+vec3(.017,.035,.045)*block;
    vec3 night=vec3(.0023,.006,.017)+.063*road;
    vec3 day=road*(.53+.65*block);
    vec3 city=day*seaWeather.x+(.51*road*vec3(1.3,.78,.61))*seaWeather.y+
              night*seaWeather.z+.47*road*seaWeather.w;
    float sun=pow(max(.0,dot(reflect(d,vec3(0.,1.,0.)),sunSea)),52.);
    float ripple=windCloud(vec2(pos.x*.0025,pos.y*.041+seaTime*.026),.84);
    vec3 bay=vec3(.009,.042,.104)*seaWeather.x+vec3(.057,.036,.047)*seaWeather.y+
      vec3(.0013,.006,.021)*seaWeather.z+vec3(.025,.061,.083)*seaWeather.w;
    bay+=oceanKey*(.01+sun*.48)*(.19+.86*ripple);
    city=mix(city,bay,water);
    // Narrow streaks extend from bright waterfronts along the viewing axis.
    vec2 along=vec2(d.x,-d.z)*(.018+.015*ripple);
    vec3 reflectors=textureLod(harborMap,uv+along,2.2).rgb;
    arc+=water*reflectors*reflectors*vec3(.63,.41,.35)*(.09+1.76*ripple*ripple);
    // Broken columns of reflected light follow the far bank.
    vec3 lights=textureLod(harborMap,uv+along*2.46,2.7).rgb;
    float align=windCloud(vec2(atan(d.x,-d.z)*4.1,seaTime*.024),1.);
    arc+=water*lights*vec3(.42,.24,.136)*pow(ripple,2.)*smoothstep(.32,.74,align);
    city+=cityPower*arc;
    float veil=smoothstep(.002,.234,h);
    float clear=.991-.42*seaWeather.w-.071*seaWeather.x;
    vec3 mist=mix(air,oceanHorizon,.54);
    vec3 inland=vec3(.071,.037,.016)*area.r*cityPower;
    vec3 edge=mist*(1.-.34*seaWeather.z)+inland;
    return mix(air,mix(edge,city,veil*clear),smoothstep(.002,.058,h));
   }
   void main(){
    vec3 d=normalize(ray);
    float h=max(0.,d.y);
    vec3 c=maritimeSky(d,0.);
    c=mix(c,vec3(.001,.003,.012)+vec3(.013,.041,.096)*exp(-13.*h),seaWeather.z*.82);
    // Constrain the lunar disk in viewing space to reduce edge stretch.
    vec3 moonRay=normalize(mix(sunSea,d,1.24));
    c+=nightDetail(moonRay,h)*seaWeather.z;
    float silver=pow(max(0.,dot(d,sunSea)),450.);
    c+=vec3(.034,.098,.197)*silver*seaWeather.z;
    float radius=.007+.012*seaWeather.y;
    c+=(vec3(14.,12.,9.)*seaWeather.x+vec3(18.,9.4,2.84)*seaWeather.y)*(1.-smoothstep(radius,radius+.002,length(d-sunSea)));
    c+=vec3(.032,.015,.005)*cityPower*exp(-22.*h);
    if(d.y<0.)c=shoreline(d,c);
    // Two dark ridgelines separate the distant suburb lights from the sky.
    if(abs(d.y)<.113){
     float az=atan(d.x,-d.z);
     float low=windCloud(d.xz*1.14,1.);
     float hill=windCloud(d.xz*5.8,1.);
     float edge=low*.068+hill*.022+windCloud(d.xz*23.,.7)*.011-.041;
     float peak=smoothstep(edge-.003,edge+.004,d.y);
     float far=1.-smoothstep(.0,.076,-d.y);
     vec3 ridge=mix(oceanHorizon*.38,c,.24)+cityPower*vec3(.028,.012,.009)*hill;
     c=mix(c,ridge,(1.-peak)*far*(1.-seaWeather.w*.63)*.75);
     float shore=low*.028+hill*.013-.046+.009*sin(az*16.);
     c=mix(c,ridge*.66,(1.-smoothstep(shore-.003,shore+.004,d.y))*far*(.87-.47*seaWeather.w));
    }
    gl_FragColor=vec4(c,1.);
   }`});
 const sky=new T.Mesh(new T.BoxGeometry(1,1,1),mat);
 sky.frustumCulled=false;sky.renderOrder=6;sky.name='Estuary / night lights';group.add(sky);
 return sky;
}

// The clouds are localised over the harbour, retaining sight lines to
// the crescent of bridges and the glass towers as the pilot banks.
function harborClouds(bank,random,light){
 const patch=(x,y,z,w,h,t,n,alpha)=>{
  bank(x,y,z,w,h,t,alpha);
  for(let i=0;i<n;i++){
   const a=i*2.4,s=.19+.43*random();
   bank(x+w*.42*Math.cos(a),y+h*(.33*Math.sin(a)-.09),z+w*(random()-.5)*.49,w*s,h*s*.93,(i+t+1)%8,alpha);
  }
 };
 patch(-1224,-72,-1285,928,815,0,7,1);
 patch(-1237,87,-1245,954,720,4,5,.86);
 patch(-1071,-221,-1163,711,573,3,4,.81);
 patch(1710,-346,-612,1360,668,7,7,.89);
 patch(894,-580,-396,729,487,1,6,.94);
 patch(-151,-221,641,519,273,6,5,.87);
 patch(-643,-489,-272,427,367,4,5,.89);
 patch(531,-664,-178,360,290,2,3,.93);
 patch(-795,86,920,1119,716,7,8,.98);
 patch(1205,-147,1525,1275,530,4,8,1);
 for(let i=0;i<27;i++){
  const a=i*2.4,d=2450+random()*920,x=d*Math.sin(a),z=d*Math.cos(a);
  if(z<0&&x>-.58*d&&x<.78*d)continue;
  bank(x,-273+random()*288,z,1200+random()*1130,330+random()*551,i%8,.77);
 }
 // Wisps interrupt the facades, below the cyan crowns.
 for(let i=0;i<10;i++){
  bank(750+random()*1450,-408+random()*193,-1100-random()*600,210+random()*396,42+random()*96,i%8,.12+random()*.34);
 }
 for(let i=0;i<(light?30:51);i++){
  const d=180+random()*1260,a=i*2.4;
  if(Math.cos(a)<-.46)continue;
  bank(Math.sin(a)*d,-180-random()*403,Math.cos(a)*d,69+random()*368,56+random()*113,i%8,.15+random()*.52);
 }
 for(let i=0;i<(light?38:66);i++)
  bank((random()-.5)*920,-9-random()*49,(random()-.5)*1120,42+random()*125,6+random()*15,i%8,.07+random()*.13);
}

function buildMetropolis(group,light){
 const district=harborArchitecture(group,light);
 return (t,p)=>{
  const u=uniforms,w=u.seaWeather.value;
  // Fade into the combat grade across the launch orbit. The input
  // clock, including pause and deterministic demos, owns this envelope.
  const combat=p.cruise||p.mission?.brief?0:gaitEase(p.time/1.12);
  u.cityPower.value=cockpit.cityLight?(w.z+.38*w.y+.19*w.w+.035*w.x)*(1-.265*combat):0;
  const strength=u.cityPower.value;
  u.oceanBounce.value.addScaledVector(warmHarbor,strength);
  u.oceanAmbient.value.addScaledVector(coldHarbor,strength);

  district(t,p);
 };
}
const moonOverBay=new T.Vector3(.47,.089,-1).normalize();
const warmHarbor=new T.Vector3(.239,.089,.031),coldHarbor=new T.Vector3(.012,.025,.036);


// All permanent volumes share a draw. The building seed is constant per
// facade. Integrate unresolved window rows into the average at distance.
function harborArchitecture(group,light){
 const {width,pitch,east,south,depth}=harborPlan;
 const world=(u,v,h=0)=>V((u-east)*pitch,h-depth,(v-south)*pitch);
 const civil=new T.Group();civil.name='Tidal basin';group.add(civil);
 const blocks=[],beacons=[],lanes=[],m=new T.Matrix4(),axis=V(0,1,0);
 let seed=6773;
 const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const block=(p,w,h,d,yaw=0,kind=0,variation=rnd())=>{
  m.makeRotationY(yaw).scale(V(w,h,d)).setPosition(p.x,p.y+h*.5,p.z);
  blocks.push({matrix:m.clone(),kind,variation});
 };
 const line=(a,b,w,kind=4,thick=w)=>{
  m.makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(axis,b.clone().sub(a).normalize()));
  m.scale(V(w,a.distanceTo(b),thick)).setPosition(a.clone().lerp(b,.5));
  blocks.push({matrix:m.clone(),kind,variation:.7});
 };
 const beacon=(p,k=0,r=1)=>beacons.push([p,k,r,rnd()]);
 function spire(u,v,w,h,tone=1,yaw=.16){
  const root=world(u,v),dx=V(Math.cos(yaw),0,-Math.sin(yaw)),dz=V(-dx.z,0,dx.x);
  const point=(x,z,y)=>root.clone().addScaledVector(dx,x*w).addScaledVector(dz,z*w).addScaledVector(axis,y*h);
  const put=(x,z,y,a,b,c,type)=>block(point(x,z,y),a*w,b*h,c*w,yaw,type);
  const bright=tone===1?5:4;
  put(0,0,0,1.72,.067,1.55,0);
  put(0,0,.066,1.43,.136,1.32,1);
  put(0,0,.199,1.49,.004,1.39,4);
  put(0,0,.2,1,.435,.94,1);
  put(0,0,.631,.86,.166,.8,1);
  put(0,0,.791,.62,.077,.59,1);
  put(0,0,.866,.58,.037,.56,bright);
  put(0,0,.902,.41,.028,.39,3);
  put(0,0,.929,.24,.026,.23,1);
  put(0,0,.953,.042,.079,.042,3);
  for(const s of [-1,1]){
   put(s*.52,0,.089,.225,.544,.64,1);
   put(s*.475,0,.622,.133,.098,.56,3);
   put(0,s*.45,.38,.526,.41,.15,1);
   put(0,s*.533,.726,.066,.103,.036,4);
   for(const j of [-1,1]){
    put(s*.398,j*.372,.156,.32,.441,.33,1);
    put(s*.392,j*.387,.591,.162,.204,.163,3);
    put(s*.378,j*.365,.788,.09,.114,.092,1);
    put(s*.387,j*.476,.623,.025,.166,.021,4);
    put(s*.417,j*.384,.84,.015,.091,.021,bright);
    put(s*.186,j*.299,.751,.079,.161,.083,3);
    put(s*.186,j*.344,.844,.041,.066,.026,bright);
    put(s*.506,j*.535,.169,.023,.419,.024,3);
    put(s*.34,j*.545,.16,.025,.193,.025,4);
    put(s*.28,j*.587,.063,.014,.131,.024,4);
    put(s*.544,j*.371,.589,.031,.038,.035,bright);
   }
  }
  beacon(point(0,0,1.032),0,1.37);
  beacon(point(.36,.37,.907),0,.62);
  beacon(point(-.36,-.37,.907),0,.62);
  beacon(point(0,.29,.88),tone,1.96);
  beacon(point(0,-.29,.88),tone,1.96);
  beacon(point(0,.688,.193),2,1.25);
  lanes.push([point(-.9,.85,.08),point(.9,.85,.08)]);
 }
 const landmarks=[
  [786,505,131,996,1,-.23],[732,511,100,741,2,.08],[840,522,99,712,1,.23],
  [691,464,81,597,1,.3],[888,561,82,553,2,.12],[795,552,70,462,2,-.23],
  [712,536,79,374,2,-.28],[748,575,59,315,1,.18],
  [307,349,104,415,2,.14],[349,357,67,265,1,.14],
  [182,593,82,610,1,-.23],[217,572,57,452,2,-.23],
  [945,768,105,676,2,.12],[894,757,67,353,1,.06],
  [864,1098,104,725,1],[829,1113,71,510,2],[361,1225,88,455,2],
  [229,1106,95,679,1],[197,1077,70,417,2],[63,855,88,499,1]
 ];
 for(const args of landmarks)spire(...args);
 function crossing(u,v,q,r,H){
  const a=world(u,v,13),b=world(q,r,13),dir=b.clone().sub(a).normalize();
  const edge=V(-dir.z,0,dir.x);
  const at=(f,s,h=0)=>a.clone().lerp(b,f).addScaledVector(edge,s).addScaledVector(axis,h);
  line(a,b,23,3,9);
  for(const s of [-1,1]){
   line(at(0,11*s,4),at(1,11*s,4),2.05,4);
   lanes.push([at(0,6*s,7),at(1,6*s,7)]);
   for(const f of [.31,.69]){
    const top=at(f,8*s,H);
    line(at(f,15*s,-13),top,5.5,3);
    line(at(f,17*s,1),at(f,10*s,H*.89),1.62,5);
    if(s>0){
     line(at(f,8,H*.8),at(f,-8,H*.8),4,3);
     line(at(f,8,H*.98),at(f,-8,H*.98),3,4);
     beacon(top,0,.76);
    }
    for(let j=1;j<=5;j++)for(const sign of [-1,1])
     line(at(f,9*s,H*(.59+.077*j)),at(f+sign*(.029+j*.031),10*s,5),1.15,6);
   }
  }
 }
 crossing(541,727,686,685,87);
 crossing(384,522,575,451,108);
 crossing(186,309,318,317,65);
 crossing(952,951,1072,905,84);
 function road(path){
  for(let i=1;i<path.length;i++)lanes.push([world(...path[i-1],6),world(...path[i],6)]);
 }
 road([[430,804],[478,794],[485,784],[487,751],[497,740],[541,727]]);
 road([[686,685],[723,693],[779,684],[917,657],[945,662],[979,694]]);
 road([[575,451],[598,455],[696,532],[717,557],[728,604],[722,633],[692,684]]);
 road([[196,514],[266,546],[310,549],[384,522]]);
 road([[357,1024],[374,1001],[431,978],[469,929],[493,912],[532,894],[591,895],[641,923],[695,940],[801,939],[843,960]]);
 road([[157,960],[268,1054],[332,1074],[480,1092],[525,1085],[581,1054],[635,1047],[742,1070],[859,1025]]);
 // The image is sampled once when decoded. Water, parks and bright highway
 // pixels are kept clear. Thin neighbourhoods use the same seed on phones.
 function district(image){
  const atlas=document.createElement('canvas');
  atlas.width=atlas.height=width;
  const ctx=atlas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(image,0,0,width,width);
  const bytes=ctx.getImageData(0,0,width,width).data;
  const tex=(u,v)=>4*(Math.floor(u)+Math.floor(v)*width);
  const core=[[771,470],[426,685],[318,787],[391,365],[952,748],[198,597],[862,1102],[229,1118],[133,871],[537,1174]];
  const buffers=lanes.map(([a,b])=>{
   const d=b.clone().sub(a);
   return [a,d,1/d.lengthSq()];
  });
  // Preserve the dark channel even at bridge pylons, ship or
  // reflection pixels. These banks are in the source map's pixel space.
  const channel=[[220,343],[276,343],[284,387],[345,447],[413,456],[439,423],
   [535,434],[600,506],[688,572],[698,613],[674,681],[670,764],[749,823],[922,774],
   [991,772],[1057,845],[1081,998],[1174,1077],[1254,1044],[1254,1160],[1150,1160],
   [1019,1090],[964,904],[916,832],[708,889],[622,837],[594,765],[609,610],[542,555],
   [445,542],[420,518],[321,507],[257,475]];
  function offshore(x,z){
   let inside=false;
   for(let j=0,k=channel.length-1;j<channel.length;k=j++){
    const [a,b]=channel[j],[c,d]=channel[k];
    if((b>z)!==(d>z)&&x<a+(z-b)*(c-a)/(d-b))inside=!inside;
   }
   return inside;
  }
  const parcel=7;
  for(let j=232;j<1370;j+=parcel)for(let i=-155;i<1140;i+=parcel){
   const u=i+rnd()*2,v=j+rnd()*2,dx=u-east,dz=v-south,dist2=dx*dx+dz*dz;
   if(dist2>635*635)continue;
   const a=u<0?-u:u,b=v>=width?width*2-v-1:v;
   const offset=tex(a,b),r=bytes[offset],g=bytes[offset+1],blue=bytes[offset+2];
   let near=1e5;
   for(const [x,z] of core)near=Math.min(near,(u-x)*(u-x)+(v-z)*(v-z));
   const cbd=Math.exp(-near*.000118),chance=rnd();
   if(offshore(a,b)||r+g<86||r>197&&r-blue>76||rnd()<.29-.2*cbd)continue;
   const px=world(u,v);
   if(buffers.some(([a,d,inv])=>{
    const x=px.x-a.x,z=px.z-a.z,t=Math.max(0,Math.min(1,(x*d.x+z*d.z)*inv));
    return (x-t*d.x)**2+(z-t*d.z)**2<26*26;
   }))continue;
   // Reject lots that straddle the deep-blue edge of a quay.
   const blueWater=k=>bytes[k]+bytes[k+1]<47&&bytes[k+2]>bytes[k+1]+12;
   if(blueWater(tex(a+3,b))||blueWater(tex(a-3,b))||blueWater(tex(a,b+3))||blueWater(tex(a,b-3)))continue;
   if(landmarks.some(([x,z,w])=>(u-x)**2+(v-z)**2<(w*.163)**2))continue;
   const h=5+21*rnd()+Math.pow(chance,3)*(49+158*cbd)+cbd*13;
   const w=13+rnd()*16,d=13+rnd()*17,yaw=.31*Math.sin(.035*(i+j));
   const alt=rnd(),antenna=rnd();
   if(light&&h<46&&dist2>172*172&&alt<.65)continue;
   block(world(u,v),w,h,d,yaw,0,alt);
   if(h>81){
    block(world(u,v,h-.25),w*.61,h*.091,d*.57,yaw,3,alt);
    if(antenna>.68)beacon(world(u,v,h*1.1),0,.48);
   }
  }
 }
 const architectureMaterial=new T.ShaderMaterial({uniforms,
  vertexShader:weatherBlock+`
   attribute vec2 style;
   varying vec4 trim;
   varying vec4 glass;
   varying vec3 ambient;
   varying vec2 face;
   void main(){
    vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.);
    vec3 n=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
    float f=length(p.xyz),day=seaWeather.x+.46*seaWeather.y+.48*seaWeather.w;
    float side=abs(normal.x);
    float width=mix(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz),side);
    float spec=pow(max(0.,dot(n,sunSea)),5.);
    float a=.23+.4*max(0.,n.y)+.25*n.x+.18*n.z;
    vec3 base=vec3(.001,.004,.012)+vec3(.012,.024,.056)*a;
    base+=day*(oceanAmbient*(.17+.31*a)+oceanKey*spec*.11);
    float haze=smoothstep(970.,4720.,f)*(.26+.47*seaWeather.w+.19*seaWeather.x);
    ambient=mix(base*(.68+.52*style.y),oceanHorizon,haze);
    float k=length(instanceMatrix[1].xyz);
    face=uv;
    glass=vec4(uv*vec2(width/4.6,k/5.2),style);
    trim=vec4(normal.y,haze,side,k);
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:weatherBlock+`
   uniform float cityPower;
   varying vec4 trim,glass;
   varying vec3 ambient;
   varying vec2 face;
   float lottery(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
   }
   void main(){
    float kind=glass.z,seed=glass.w;
    vec3 c=ambient;
    vec2 f=glass.xy;
    vec2 aa=fwidth(f);
    if(kind<2.5&&trim.x<.1){
     vec2 cell=floor(f);
     float lit=lottery(cell+floor(seed*1987.)+trim.z*21.);
     float block=lottery(floor(f/vec2(3.,4.))+seed*112.);
     vec2 pane=abs(fract(f)-.5);
     vec2 gate=1.-smoothstep(vec2(.28,.23)-aa*.22,vec2(.36,.32)+aa*.32,pane);
     float distant=smoothstep(.36,1.69,max(aa.x,aa.y));
     float scatter=lottery(floor(f*.35)+seed*52.);
     float brightness=mix((.018+.92*step(.65,lit))*gate.x*gate.y,.034+.29*scatter*scatter,distant);
     float floorLight=mix(.14+.96*step(.49,block),.43,smoothstep(.6,2.3,aa.y));
     brightness=mix(brightness,.109+.034*seed,smoothstep(1.24,2.36,max(aa.x,aa.y)));
     float bay=abs(face.x-.5)*2.;
     float mullion=1.-smoothstep(.29,.48,abs(fract(face.x*5.)-.5));
     float glowing=kind>.5?.72+.36*mullion:.48+.32*seed;
     vec3 tint=mix(vec3(1.65,.71,.24),vec3(.38,.67,1.41),smoothstep(.19,.86,seed));
     tint=mix(tint,vec3(1.,.88,.64),smoothstep(.39,.54,block)*.56);
     vec3 emit=tint*brightness*floorLight*glowing*(.91+1.97*seed);
     if(kind>.5){
      c*=.67+.52*mullion;
      emit*=.65+.65*mullion;
      emit+=vec3(1.,.62,.26)*(.85*smoothstep(.83,.97,bay)+.59*smoothstep(.96,1.,face.y));
      emit+=vec3(.047,.14,.21)*mullion*pow(face.y,2.);
     }
     c+=emit*cityPower*(1.-trim.y);
    }else if(kind>3.5){
     vec3 lamp=kind<4.5?vec3(3.2,1.67,.55):kind<5.5?vec3(.076,2.21,4.35):vec3(.83,.61,.37);
     c+=lamp*cityPower*(1.-trim.y);
    }else if(trim.x>.5){
     c+=vec3(.004,.008,.014)*seed+cityPower*vec3(.67,.3,.09)*pow(seed,13.)*step(.39,abs(face.y-.5));
    }
    gl_FragColor=vec4(c,1.);
   }`});
 const traffic=harborTraffic(civil,lanes);
 let ready=false;
 return (t,p)=>{
  if(!ready&&uniforms.harborMap.value.image?.naturalWidth){
   ready=true;
   district(uniforms.harborMap.value.image);
   const geom=new T.BoxGeometry(),data=new T.InstancedBufferAttribute(new Float32Array(blocks.length*2),2);
   geom.setAttribute('style',data);
   const mesh=new T.InstancedMesh(geom,architectureMaterial,blocks.length);
   mesh.name='Waterfront / windows and bridges';mesh.frustumCulled=false;
   for(let i=0;i<blocks.length;i++){
    const b=blocks[i];
    mesh.setMatrixAt(i,b.matrix);data.setXY(i,b.kind,b.variation);
   }
   civil.add(mesh);blocks.length=0;
   harborBeacons(civil,beacons);
  }
  traffic(t,p);
 };
}

// Split road traffic and aviation lights from the facade material.
// Vehicle phases are in metres per second and freeze with the pilot.
function harborBeacons(parent,lamps){
 const points=[],handles=[];
 for(const [v,kind,size,phase] of lamps){
  points.push(...v.toArray());handles.push(kind,size,phase);
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
 geo.setAttribute('lamp',new T.Float32BufferAttribute(handles,3));
 const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
   attribute vec3 lamp;
   uniform float seaTime,cityPower;
   uniform vec2 pixels;
   varying vec4 light;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    float red=1.-step(.5,lamp.x);
    float flash=.087+1.15*pow(.5+.5*cos(4.28*seaTime+lamp.z*6.28),9.);
    vec3 col=lamp.x<.5?vec3(4.9,.052,.018):lamp.x<1.5?vec3(.08,1.13,2.02):vec3(1.33,.56,.16);
    light=vec4(col,mix(cityPower,flash,red)*(.38+.54*lamp.y));
    gl_Position=projectionMatrix*p;
    gl_PointSize=clamp(lamp.y*pixels.y*39./max(550.,-p.z),3.8,37.);
   }`,
  fragmentShader:`
   varying vec4 light;
   void main(){
    vec2 q=gl_PointCoord*2.-1.;
    float d=dot(q,q);
    float a=exp(-d*105.)+.18*exp(-d*7.)+.14*exp(-23.*abs(q.y)-abs(q.x)*3.);
    gl_FragColor=vec4(light.rgb,a*light.a);
   }`});
 const cloud=new T.Points(geo,mat);
 cloud.renderOrder=-8;cloud.name='Roof signals';parent.add(cloud);
}
function harborTraffic(parent,lanes){
 const start=[],ends=[],params=[];
 let seq=0;
 for(const [a,b] of lanes){
  const n=Math.ceil(a.distanceTo(b)/51),delta=b.clone().sub(a).normalize();
  for(const side of [-1,1])for(let i=0;i<n;i++){
   const v=V(-delta.z,0,delta.x).multiplyScalar(side*3.4);
   start.push(...a.clone().add(v).toArray());
   ends.push(...b.clone().add(v).toArray());
   const t=Math.abs(Math.sin(++seq*19.7));
   params.push((i+.03+t*.67)/n,side*(33+t*17)/a.distanceTo(b),.54+t*.65);
  }
 }
 const geo=new T.BufferGeometry();
 for(const [key,data] of [['position',start],['otherSide',ends],['route',params]])
  geo.setAttribute(key,new T.Float32BufferAttribute(data,3));
 const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
   attribute vec3 otherSide,route;
   uniform float seaTime,cityPower;
   uniform vec2 pixels;
   varying vec4 light;
   varying vec2 axis;
   void main(){
    float t=fract(route.x+route.y*seaTime);
    vec3 v=mix(position,otherSide,t);
    vec4 a=projectionMatrix*modelViewMatrix*vec4(v,1.);
    vec4 b=projectionMatrix*modelViewMatrix*vec4(otherSide,1.);
    axis=normalize((b.xy*a.w-a.xy*b.w)*pixels*vec2(1.,-1.)+vec2(.001,0.));
    gl_Position=a;
    gl_PointSize=clamp(pixels.y*16./max(460.,a.w),3.,16.);
    light=vec4(route.y>0.?vec3(4.,3.,2.3):vec3(4.7,.21,.046),route.z*cityPower*smoothstep(0.,.08,min(t,1.-t)));
   }`,
  fragmentShader:`varying vec4 light;varying vec2 axis;
   void main(){
    vec2 q=gl_PointCoord*2.-1.;
    float a=dot(q,axis),b=dot(q,vec2(-axis.y,axis.x));
    gl_FragColor=vec4(light.rgb,light.w*(exp(-6.*a*a-39.*b*b)+.097*exp(-5.*dot(q,q))));
   }`});
 const cars=new T.Points(geo,mat);cars.frustumCulled=false;
 cars.name='Expressway';cars.renderOrder=-8;parent.add(cars);

 // A civil transport traverses the approach below the combat volume.
 // Start and end the visible pass in haze, well outside the arena.
 const flyby=new T.Group();parent.add(flyby);
 const jetMaterial=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
  vertexShader:weatherBlock+`
   attribute vec3 tint;
   attribute float kind;
   varying vec3 jet;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    vec3 n=mat3(modelMatrix)*normal;
    jet=tint*(oceanAmbient*1.31+oceanBounce+oceanKey*max(.0,dot(n,sunSea))*.53);
    if(kind>2.5)jet=tint*kind;
    jet=mix(jet,oceanHorizon,.54*smoothstep(1250.,3350.,length(p.xyz)));
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`varying vec3 jet;void main(){gl_FragColor=vec4(jet,1.);}`});
 const enamel=0xc7d9ea,trim=0x1e4167;
 begin();
 bar([-30,0,0],[21,0,0],3.34,enamel,1,10);
 bar([21,0,0],[30,-.6,0],3.34,enamel,1,10,1.42);
 bar([-45,2,0],[-30,0,0],.92,enamel,1,10,3.34);
 for(const s of [-1,1]){
  face([V(9,0,0),V(-13,2,s*35),V(-17,2,s*35),V(-7,0,0)],enamel);
  face([V(-33,2,0),V(-44,3,s*13),V(-46,3,s*13),V(-40,2,0)],enamel);
  bar([-2,-2,s*13],[6,-2,s*13],2.31,trim,1,12);
  box(-15,2,35*s,3,.61,1,s===1?ruby:led,5);
  box(-1,.68,3.3*s,41,.5,.34,0xffddac,4);
 }
 face([V(-26,2,0),V(-41,14,0),V(-45,14,0),V(-41,2,0)],trim);
 finish('Passenger liner',flyby,jetMaterial);
 harborBeacons(flyby,[[V(0,3.9,0),0,.55,0],[V(-15,2.6,35),0,.52,.47],[V(-15,2.6,-35),1,.43,.7]]);
 flyby.rotation.y=-.12;
 return t=>{
  const angle=.044*t+.037;
  flyby.position.set(1670*Math.sin(angle),-110+11*Math.sin(angle*3),-950*Math.cos(angle)-126);
  flyby.rotation.y=Math.atan2(-950*Math.sin(angle),1670*Math.cos(angle));
  flyby.rotation.z=.022*Math.cos(angle);
 };
}
