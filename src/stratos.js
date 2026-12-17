// STRATOS / the airframe remains in the simulator's local coordinates.
// The islands, cloud banks, vapour and fleet use the same world offset.
// This backdrop is below the lowest playable altitude, never a collider.
function stratosphere(group){
 const tex=new T.TextureLoader().load('ISLES_WEBP',()=>{dirty=true});
 tex.anisotropy=4;tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping;
 uniforms.isles={value:tex};
 const mat=new T.ShaderMaterial({uniforms,depthWrite:false,side:T.BackSide,
  vertexShader:`varying vec3 ray;
   void main(){
    ray=position;
    gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
   }`,
  fragmentShader:weatherBlock+'uniform sampler2D noiseMap;\n'+marineSky+`
   uniform sampler2D isles;
   uniform vec2 yardOffset;
   varying vec3 ray;
   void main(){
    vec3 r=normalize(ray),rUp=normalize(vec3(r.x,max(0.,r.y)*2.26+.002,r.z));
    float hot=max(0.,dot(r,sunSea)),h=max(0.,-r.y);
    vec3 c=maritimeSky(r,0.);
    // Lower the distant cloud shelf in the clear sky, leaving large gaps.
    if(seaWeather.x>0.){
     vec3 blue=mix(vec3(.003,.043,.256),vec3(.19,.54,1.31),exp(-7.3*max(0.,r.y)));
     vec3 far=maritimeSky(rUp,0.);
     blue+=vec3(1.,.93,.79)*(.133*pow(hot,7.)+.48*pow(hot,69.)+2.3*pow(hot,750.));
     float thin=windCloud(r.xy*vec2(.28,1.34)+r.z*vec2(.54,.36)+seaTime*.0004,0.);
     blue+=smoothstep(.52,.83,thin)*vec3(.069,.106,.158);
     vec3 day=mix(blue,far,(1.-smoothstep(.075,.24,r.y))*.17);
     c=mix(c,day,seaWeather.x*seaWeather.x);
    }
    float radius=.007+.015*seaWeather.y;
    c+=(vec3(14.,12.,9.)*seaWeather.x+vec3(18.,9.4,2.84)*seaWeather.y)*(1.-smoothstep(radius,radius+.002,length(r-sunSea)));
    if(seaWeather.z>0.)c+=nightDetail(r,max(0.,r.y))*seaWeather.z;
    if(r.y<0.){
     vec2 eye=yardOffset+cameraPosition.xz;
     vec2 loc=eye+r.xz*(4200.+cameraPosition.y)/max(.07,h);
     // Compress the far field towards the haze. Fade it before the
     // horizon so there is no visible edge when looking straight ahead.
     vec2 uv=vec2(.41,.159)+vec2(loc.x,-loc.y)/(20900.+.68*length(loc));
     vec3 rgb=texture2D(isles,uv).rgb;
     vec3 ground=pow(rgb,vec3(2.15));
     float land=smoothstep(.0,.25,rgb.g+rgb.r-rgb.b-.154);
     float glint=pow(max(0.,dot(reflect(r,vec3(0.,1.,0.)),sunSea)),47.)*(1.-land);
     float mask=windCloud(loc*.000043+vec2(.63,seaTime*.00074),1.4);
     vec3 lit=ground*vec3(1.19,1.18,1.)+vec3(.032,.106,.209);
     vec3 dying=ground*vec3(.78,.4,.41)+vec3(.093,.042,.071);
     vec3 dark=ground*vec3(.024,.061,.131)+vec3(.001,.004,.018);
     float lights=smoothstep(.47,.71,rgb.r)*smoothstep(.2,.41,rgb.b)*land;
     vec2 lampCell=floor(loc*.056);
     float city=fract(52.982*fract(.06711056*lampCell.x+.00583715*lampCell.y));
     float area=windCloud(loc*.00016,1.);
     lights*=smoothstep(.38,.75,area)*(.08+.92*smoothstep(.81,.99,city));
     dark+=vec3(1.74,.722,.216)*lights;
     vec3 low=(lit*seaWeather.x+dying*seaWeather.y+dark*seaWeather.z+
      (vec3(.058,.106,.142)+ground*.38)*seaWeather.w)*(.62+.49*mask);
     low+=oceanKey*glint*(.044+.83*rgb.g)*(.56+.73*seaWeather.y);
     vec3 air=mix(c,oceanHorizon,.46);
     low=mix(air,low,smoothstep(.008,.394,h)*(.955-.46*seaWeather.w));
     c=mix(c,low,smoothstep(.0,.092,h));
    }
    gl_FragColor=vec4(c,1.);
   }`});
 const sky=new T.Mesh(new T.BoxGeometry(1,1,1),mat);
 sky.frustumCulled=false;sky.renderOrder=6;sky.name='Windward / 4200 m';group.add(sky);
 return sky;
}

function islandClouds(bank,random,light){
 // Leave a descending window through the shelves ahead of the first launch.
 for(let i=0;i<53;i++){
  const az=i*2.4,r=2210+random()*1100;
  bank(Math.sin(az)*r,-274-random()*100,Math.cos(az)*r,1510+random()*900,444+random()*595,i%8);
 }
 for(let i=0;i<67;i++){
  const a=i*2.4,r=500+random()*1410,w=317+random()*674;
  const x=Math.sin(a)*r,z=Math.cos(a)*r;
  if(z<100&&x>-.27*r&&x<.84*r)continue;
  bank(x,-313-random()*246,z,w,w*(.4+random()*.34),i%8);
 }
 // Several overlapping banks build a single anvil instead of repeating a
 // whole skyline. The lower sections separate as the camera gains height.
 function tower(x,y,z,s,tile){
  bank(x,y,z,1120*s,990*s,tile);
  for(let i=0;i<10;i++){
   const ang=i*2.4,w=426+random()*413;
   bank(x+s*409*Math.cos(ang),y-s*(148+random()*223),z+s*335*Math.sin(ang),w*s,w*s*(.47+random()*.41),(tile+i)%8);
  }
 }
 tower(-948,34,-1100,1.52,0);
 tower(-650,-187,-861,.78,4);
 tower(1580,-113,-803,1.11,6);
 tower(1180,0,836,1.13,4);
 tower(-455,-50,1543,1.12,2);
 for(let i=0;i<18;i++){
  const x=i%2?1:-1;
  bank(x*(398+random()*270),-109-random()*149,random()*1310-655,324+random()*401,151+random()*180,i%8);
 }
 bank(381,-143,-114,471,238,1);bank(-264,-133,115,409,212,5);
 bank(-155,-101,-314,331,139,2);bank(63,-160,-659,348,139,7);
 bank(-61,-48,200,128,55,5,.81);bank(-73,-42,-78,123,54,4,.86);
 bank(140,-57,-315,193,99,0,.73);bank(419,-74,262,339,200,6);
 bank(-129,-78,236,191,135,4);bank(175,-92,244,191,144,2);
 bank(113,-60,342,135,88,1);bank(47,-40,345,76,49,0);
 bank(159,-74,166,159,118,4);bank(126,-84,212,124,89,1);
 bank(-228,-51,87,276,136,2);bank(-304,-87,75,236,119,6);
 bank(89,-78,-140,85,64,4);bank(114,-91,-147,103,64,0);
 bank(355,-119,-957,430,201,0);
 bank(178,-141,-1098,530,281,4);
 bank(-620,24,-1001,641,616,0);bank(-393,-62,-809,296,359,4);
 bank(-425,5,-966,383,328,1);bank(-646,-47,-894,506,314,2);
 bank(-551,103,-886,336,276,6);bank(-833,92,-868,532,349,0);
 bank(-745,262,-979,420,313,4);bank(-700,413,-987,390,260,1);
 bank(373,-195,-904,547,199,3);
 for(let i=0;i<(light?31:58);i++){
  const x=(random()-.5)*869,z=(random()-.5)*1205;
  bank(x,-19-random()*40,z,48+random()*108,12+random()*27,i%8,.28+random()*.44);
 }
 // The thinnest layer gives the pilot a nearby speed reference.
 for(let i=0;i<(light?42:80);i++){
  bank((random()-.5)*756,-4-random()*6,(random()-.5)*1056,32+random()*59,3+random()*8,i%8,.09+random()*.15);
 }
}

// Back to front premultiplied cloud sections. Each packed scanline was
// integrated against the light and the zenith in tools/stratus.cpp.
function buildClouds(parent,random,light,city){
 const clouds=[];
 function bank(x,y,z,width,height,tile,alpha=1){
  clouds.push({x,y,z,width,height,tile,alpha,phase:random()*tau,speed:.31+random()*.69});
 }
 if(city)harborClouds(bank,random,light);
 else islandClouds(bank,random,light);
 uniforms.cloudData??={value:new T.TextureLoader().load('STRATUS_WEBP',()=>{dirty=true})};
 const mat=new T.ShaderMaterial({uniforms,depthWrite:false,transparent:true,defines:city?{URBAN:1}:{},
  vertexShader:`
   attribute vec4 param;
   varying vec2 uvCloud;
   varying vec3 info;
   varying float facing;
   uniform vec3 sunSea;
   uniform float seaTime;
   #ifdef URBAN
    varying vec3 local;
    varying float below;
   #endif
   void main(){
    vec3 pos=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
    vec3 dir=pos-cameraPosition;
    float d=length(dir);
    dir/=max(1.,d);
    vec3 side=normalize(vec3(-dir.z,0.,dir.x)+vec3(.00001,0.,0.));
    vec3 up=cross(side,dir);
    vec2 scale=vec2(instanceMatrix[0].x,instanceMatrix[1].y);
    #ifdef URBAN
     float roll=.19*sin(param.z*3.);
     vec3 tangent=side+roll*up;
     pos+=tangent*position.x*scale.x+(up-roll*side)*position.y*scale.y;
    #else
     pos+=side*position.x*scale.x+up*position.y*scale.y;
    #endif
    #ifdef URBAN
     local=pos;
     below=uv.y;
    #endif
    vec2 offset=vec2(mod(param.x,4.),floor(param.x/4.));
    vec2 st=uv;
    if(param.w<.0)st.x=1.-st.x;
    // Keep the lighting direction fixed during time of day blending.
    uvCloud=(offset+mix(vec2(.007),vec2(.993),st))/vec2(4.,2.);
    info=vec3(min(1.,d*.00029),param.y*smoothstep(4.,22.,d),param.z);
    facing=max(0.,dot(dir,sunSea));
    gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);
   }`,
  fragmentShader:weatherBlock+`
   uniform sampler2D cloudData,noiseMap;
   #ifdef URBAN
    uniform sampler2D harborMap;
    uniform vec4 harborFrame,burstLight,pulseSource;
    uniform vec2 yardOffset;
    uniform float cityPower;
    varying vec3 local;
    varying float below;
   #endif
   uniform float seaTime;
   varying vec2 uvCloud;
   varying vec3 info;
   varying float facing;
   void main(){
    vec2 uv=uvCloud;
    float shift=texture2D(noiseMap,uv*3.+info.z+vec2(.0017,-.00096)*seaTime).g-.5;
    vec4 q=texture2D(cloudData,uv+vec2(.0011,.0026)*shift);
    if(q.a<.012)discard;
    vec3 rgb=clamp(q.rgb/max(.093,q.a),0.,1.);
    float key=rgb.x*rgb.x*.39+rgb.x*.68,ao=rgb.y,edge=pow(key,2.)*(.59+.84*pow(facing,6.));
    vec3 blue=vec3(.019,.073,.252)+vec3(.214,.355,.69)*ao+vec3(1.79,1.54,1.395)*key;
    blue+=edge*vec3(1.23,1.02,.8);
    vec3 coral=vec3(.043,.031,.095)+vec3(.322,.123,.171)*ao+vec3(1.49,.425,.168)*key;
    coral+=vec3(3.09,1.43,.446)*edge;
    vec3 lunar=vec3(.002,.006,.029)+vec3(.015,.042,.108)*ao+vec3(.085,.163,.306)*key;
    lunar+=vec3(.187,.354,.642)*edge;
    vec3 rain=vec3(.023,.053,.076)+vec3(.127,.164,.185)*ao+vec3(.14,.187,.198)*key;
    vec3 col=seaWeather.x*blue+seaWeather.y*coral+seaWeather.z*lunar+seaWeather.w*rain;
    col=mix(col,oceanHorizon*(1.+.23*seaWeather.x),info.x*(.61+.32*seaWeather.w));
    #ifdef URBAN
     vec2 district=harborFrame.xy+(local.xz+yardOffset)*vec2(1.,-1.)*harborFrame.z;
     vec3 road=textureLod(harborMap,district,5.7).rgb;
     float pocket=texture2D(noiseMap,uv*1.11+info.z*3.6).g;
     float pools=smoothstep(.31,.74,pocket+.51*shift);
     float broad=(.22+.78*smoothstep(.06,.53,road.r))*(.64+.34*cos(3.*info.z));
     float scatter=(.22+.95*(1.-ao))*(1.-smoothstep(.12,.69,below+.37*shift+.22*(rgb.z-.52)));
     float glow=(.08+1.48*pools*pools)*broad;
     vec3 hue=mix(vec3(1.1,.33,.061),vec3(.23,.53,1.04),smoothstep(.015,.164,road.b-road.r));
     col*=1.-seaWeather.z*.35;
     col+=hue*scatter*cityPower*glow*(.32+.82*rgb.z+.28*key)*smoothstep(.04,.52,q.a);
     col+=seaWeather.z*vec3(.1,.17,.32)*edge;
     vec3 toBurst=local-burstLight.xyz;
     vec3 toMuzzle=local-pulseSource.xyz;
     float heat=clamp(burstLight.w*.27,0.,1.);
     float charge=smoothstep(1.44,4.7,pulseSource.w);
     vec3 pulse=vec3(1.21,.295,.048)*heat/(1.+dot(toBurst,toBurst)*.000019)
               +vec3(.057,.466,1.51)*charge/(1.+dot(toMuzzle,toMuzzle)*.000048);
     col+=pulse*(.3+.84*ao+.69*key)*(1.-.69*seaWeather.x);
    #endif
    gl_FragColor=vec4(col,q.a*info.y);
   }`});
 const geo=new T.PlaneGeometry(),n=clouds.length;
 const attr=new T.InstancedBufferAttribute(new Float32Array(n*4),4);
 geo.setAttribute('param',attr);
 const batch=new T.InstancedMesh(geo,mat,n);batch.frustumCulled=false;
 batch.name='Trade inversion';batch.renderOrder=-6;parent.add(batch);
 const m=new T.Matrix4();
 return function(p,t){
  for(const c of clouds){
   c.u=c.x+Math.sin(t*.048+c.phase)*c.speed*22;
   c.v=c.z+Math.cos(t*.059+c.phase)*c.speed*7;
   c.d=(c.u-p.x)**2+(c.y-p.y)**2+(c.v-p.z)**2;
  }
  clouds.sort((a,b)=>b.d-a.d);
  for(let i=0;i<n;i++){
   const c=clouds[i];
   m.makeScale(c.width,c.height,1).setPosition(c.u,c.y,c.v);
   batch.setMatrixAt(i,m);attr.setXYZW(i,c.tile,c.alpha,c.phase,c.x< -1330&&c.z>0?-1:1);
  }
  attr.needsUpdate=batch.instanceMatrix.needsUpdate=true;
 };
}

// The carrier and its escorts are solid geometry, outside all playable
// sectors. Fold the static panels into one batch per formation.
function stratosFleet(parent){
 const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,
  vertexShader:`attribute vec3 tint;
   attribute float kind;
   varying vec3 color;
   `+weatherBlock+`
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    vec3 n=mat3(modelMatrix)*normal;
    float a=clamp(.55+.45*n.y,.0,1.);
    vec3 light=oceanAmbient*(.52+.78*a)+oceanKey*(.12+.61*max(0.,dot(sunSea,n)));
    vec3 c=tint*light;
    if(kind>=3.)c=tint*(kind-1.)*(1.8-.67*seaWeather.x);
    color=mix(c,oceanHorizon,(.16+.36*seaWeather.w)*smoothstep(275.,1730.,length(p.xyz)));
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`varying vec3 color;void main(){gl_FragColor=vec4(color,1.);}`});
 const ice=0xe4f1fa,gray=0x869ab3,dark=0x18263c,sky=0x2d5778,signal=0xffad55;
 // A section is x, y, half breadth and half height. Facets are flat shaded.
 function loft(rows,col,z=0){
  let prev;
  for(const [x,y,b,h] of rows){
   const row=[[-.73,1],[.73,1],[1,.26],[.87,-.48],[.51,-1],[-.51,-1],[-.87,-.48],[-1,.26]]
    .map(([a,d])=>V(x,y+h*d,z+b*a));
   if(prev)for(let j=0;j<8;j++){
    const k=(j+1)%8;face([prev[k],row[k],row[j],prev[j]],col);
   }
   else face(row,col,0,false,true);
   prev=row;
  }
  face(prev,col);
 }
 function vane(z,outline,c,d=3){
  const a=outline.map(([x,y])=>V(x,y,z-d)),b=outline.map(([x,y])=>V(x,y,z+d));
  face(a,c,0,false,true);face(b,c);
  for(let j=0;j<a.length;j++){const k=(j+1)%a.length;face([a[j],a[k],b[k],b[j]],gray)}
 }
 begin();
 loft([[-302,3,2,1],[-217,1,20,4],[-37,-3,45,13],[78,-6,67,25],[163,-6,51,21],[219,-1,24,9]],dark);
 loft([[-315,6,1,1],[-187,8,27,3],[-65,7,35,6],[31,10,48,8],[133,12,47,14],[237,9,12,2]],ice);
 loft([[-157,-8,9,1],[-118,-14,23,4],[39,-16,43,10],[156,-22,26,7],[182,-18,8,1]],gray);
 for(let i=0;i<4;i++){
  const y=24+5*i,x=91+9*i,w=88-14*i;
  box(x,y,0,w,4,39-5*i,i===0?gray:dark);
  box(x-6,y+2,0,w+17,1.7,42-5*i,ice);
  for(let j=-3;j<=3;j++)box(x+j*w/8,y,0,3,.7,40-5*i,signal,3);
 }
 for(let i=0;i<7;i++){
  const x=75+i*8,h=[13,25,8,21,28,13,17][i];
  bar([x,38,2],[x+4,38+h,2],1.04,ice,0,5,.42);
  if(i%3===1)box(x+4,38+h,2,1.8,1.6,1.8,signal,5);
 }
 for(const s of [-1,1]){
  const z=42*s;
  vane(z,[[119,16],[201,72],[241,85],[174,16]],ice);
  vane(z,[[129,17],[188,56],[205,62],[157,16]],gold,3.4);
  vane(z,[[91,-14],[150,-44],[197,-60],[156,-13]],gray,4);
  vane(z,[[136,-19],[182,-55],[199,-60],[158,-23]],ice,4.2);
  loft([[-74,1,2,1],[-9,0,25,5],[69,-2,43,12],[153,-4,37,11],[210,-3,13,6]],gray,z);
  loft([[-98,5,1,1],[-22,4,22,3],[86,6,46,6],[159,10,29,6],[271,20,1,1]],ice,z);
  loft([[-42,5,1,1],[96,10,31,5],[167,16,22,4],[225,24,1,1]],ice,69*s);
  for(let i=0;i<13;i++){
   const x=18+i*10.5;
   box(x,1,82*s,8,3.3,2,dark);
   box(x,1,83*s,4.2,1,1.2,i%5?signal:cool,4);
   box(x,-7+Math.cos(i)*.92,68*s,7,4,8,i%3?gray:ice);
  }
  for(let j=0;j<4;j++){
   const x=-268+41*j;
   box(x,1,(11+5*j)*s,36,2.7,3,dark);
   for(let i=0;i<6;i++)box(x+i*5-13,1,(12+5*j)*s,2.7,1,2,signal,4);
  }
  bar([147,0,z],[211,0,z],16,dark,1,12,11);
  bar([210,0,z],[220,0,z],10,gray,1,12,9);
  bar([219,0,z],[224,0,z],7,led,8,12,7);
  bar([224,0,z],[249,0,z],4,led,5,9,.3);
  bar([224,0,z],[309,0,z],1.2,led,4,5,.06);
  for(let i=0;i<2;i++){
   const x=i?-360:336,y=i?27:-31,z=(i?122:36)*s;
   local(x,y+s*13,z,.05*s,.16*s,.09*s,()=>{
    loft([[-32,0,1,.3],[4,0,6,3],[14,0,5,2]],ice);
    face([V(-6,0,0),V(16,1,18),V(11,0,0),V(16,1,-18)],ice);
    vane(0,[[4,2],[17,8],[14,2]],ice,.7);
    bar([14,0,0],[75,0,0],1.55,led,4,5,.06);
   });
  }
 }
 const fleet=finish('HORIZON / cloud carrier',parent,mat);
 fleet.rotation.y=.225;fleet.scale.setScalar(1.18);
 const plume=new T.BufferGeometry();
 plume.setAttribute('position',new T.Float32BufferAttribute([228,0,-42,228,0,42],3));
 const halo=new T.Points(plume,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
  blending:T.AdditiveBlending,
  vertexShader:`uniform vec2 pixels;
   void main(){
    vec4 q=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*q;
    gl_PointSize=clamp(pixels.y*92./max(60.,-q.z),4.,128.);
   }`,
  fragmentShader:`void main(){
    vec2 d=gl_PointCoord*2.-1.;
    float a=exp(-dot(d,d)*7.)*.46+exp(-dot(d,d)*75.)*1.84+exp(-abs(d.y)*51.-abs(d.x)*3.);
    gl_FragColor=vec4(.18,1.6,3.49,a);
   }`}));
 halo.renderOrder=-4;fleet.add(halo);
 return t=>fleet.position.set(598-101*Math.sin(t*.029),76+7*Math.sin(t*.21),-873-52*Math.sin(t*.054));
}

function buildStratos(horizon,city=false){
 const group=new T.Group();group.name=city?'METROPOLIS':'STRATOS';horizon.add(group);
 initWeatherMaps();
 const sky=city?metropolisSky(group):stratosphere(group);
 let seed=1742;
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const light=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
 const clouds=buildClouds(group,random,light,city),carrier=city?buildMetropolis(group,light):stratosFleet(group);
 const showers=squallLines(group,light,true);
 const trail=flightCondensation(group),lane=airLane(group,random,light);
 function update(p,t){
  uniforms.seaTime.value=t;
  carrier(t,p);clouds(p,t);trail.update(p);lane(p);
  showers(p,uniforms.seaWeather.value.w,cockpit.motion);
 }
 return {group,sky,update,stats:trail.stats,log:trail.log};
}

// Record both traces at the same 30 Hz regardless of the display rate.
// Continue ageing the old ribbon after a brake, change of heading or landing.
function flightCondensation(group){
 const capacity=72,life=2.18;
 const path=Array.from({length:capacity},()=>({})),blooms=Array.from({length:3},()=>({time:-100}));
 const stats={traces:0,catches:0,returning:false};
 let live,last=-100,count=0,head=0,landings=0;
 const geom=new T.BufferGeometry(),vertices=capacity*4;
 const pos=new T.BufferAttribute(new Float32Array(vertices*3),3);
 const values=new T.BufferAttribute(new Float32Array(vertices*4),4);
 const tang=new T.BufferAttribute(new Float32Array(vertices*3),3);
 for(const [k,a] of [['position',pos],['stamp',values],['direction',tang]])geom.setAttribute(k,a.setUsage(T.DynamicDrawUsage));
 const index=[];
 for(let i=0;i<capacity-1;i++)for(const j of [0,2]){
  const a=i*4+j;index.push(a,a+1,a+4,a+1,a+5,a+4);
 }
 geom.setIndex(index);
 const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,
  vertexShader:`attribute vec4 stamp;
   attribute vec3 direction;
   varying vec4 ink;
   void main(){
    vec4 v=modelViewMatrix*vec4(position,1.);
    vec3 d=mat3(modelViewMatrix)*direction;
    vec2 side=vec2(-d.y,d.x);
    side/=max(.002,length(side));
    float age=stamp.y,power=stamp.z;
    v.xy+=side*stamp.x*(.88+age*1.19)*(.57+.46*power);
    ink=vec4(stamp.xyz,stamp.w);
    ink.z*=smoothstep(2.4,10.4,-v.z);
    gl_Position=projectionMatrix*v;
   }`,
  fragmentShader:weatherBlock+`
   varying vec4 ink;
   uniform sampler2D noiseMap;
   void main(){
    float age=ink.y;
    vec2 uv=vec2(ink.w*1.07+age*.09,ink.x*.051+ink.w*.065);
    float gust=texture2D(noiseMap,uv).g-.5;
    float r=ink.x+gust*(.17+age*.52);
    float core=exp(-r*r*max(6.,103.-age*61.));
    float fog=exp(-r*r*3.9)*(.42+gust*.83);
    float a=(core+fog)*ink.z*(1.-smoothstep(.09,2.14,age));
    vec3 c=mix(oceanFoam*vec3(1.25,1.85,2.76),vec3(.41,1.64,2.64),.34*exp(-age*7.2));
    gl_FragColor=vec4(c,min(.68,a*.59));
   }`});
 mat.forceSinglePass=true;
 const lines=new T.Mesh(geom,mat);
 lines.frustumCulled=false;lines.renderOrder=1;lines.name='Wingtip condensation';group.add(lines);
 // A rapid outward shear marks the return to cruise level. Its centre
 // stays where the pilot levelled off even if the next input is a step.
 const burstMat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,transparent:true,depthWrite:false,
  vertexShader:`
   attribute vec2 state;
   varying vec2 info,uvAir;
   void main(){
    uvAir=position.xy;
    info=state;
    vec4 p=instanceMatrix*vec4(position.x,0.,position.y,1.);
    p.y+=.68*dot(uvAir,uvAir);
    gl_Position=projectionMatrix*modelViewMatrix*p;
   }`,
  fragmentShader:weatherBlock+`
   varying vec2 info,uvAir;
   uniform sampler2D noiseMap;
   void main(){
    vec2 q=uvAir;
    float t=info.x;
    float n=texture2D(noiseMap,q*.44+vec2(t*.064,.11)).g;
    float f=texture2D(noiseMap,q*1.29+t*.12).r;
    float r=length(q)+.093*(n-.5)+.027*f;
    float d=r-.712;
    float front=exp(-abs(d)*49.)*smoothstep(.18,.57,n);
    float foam=exp(-d*d*27.)*smoothstep(.33,.83,.62*n+.38*f);
    float v=(front+foam*.87)*info.y*(1.-smoothstep(.08,.94,t));
    gl_FragColor=vec4(oceanFoam*vec3(1.18,1.87,2.16),.87*v);
   }`});
 burstMat.forceSinglePass=true;
 const g=new T.PlaneGeometry(2,2,8,8),state=new T.InstancedBufferAttribute(new Float32Array(6),2);
 g.setAttribute('state',state);
 const burst=new T.InstancedMesh(g,burstMat,blooms.length);
 burst.name='Cruise recovery';burst.frustumCulled=false;burst.renderOrder=0;group.add(burst);
 function log(p){
  if(live!==p){
   live=p;head=count=landings=0;last=-100;
   for(const b of blooms)b.time=-100;
  }
  if(landings!==p.landings){
   landings=p.landings;
   const b=blooms[landings%3];b.time=p.time;b.x=p.x;b.z=p.z;b.power=p.hit;
  }
  if(p.time-last<1/30-1e-5)return;
  const row=path[head],rot=bodyYaw(p),dx=Math.sin(rot),dz=Math.cos(rot);
  row.t=p.time;
  row.x=p.x-dx*2.12;row.z=p.z-dz*2.12;
  row.y=p.y+8.71+p.scale-5.624;
  row.dx=dx;row.dz=dz;row.bank=p.bank;
  row.power=gaitEase((Math.hypot(p.v,p.vy)-8)/41);
  last=p.time;head=(head+1)%capacity;count=Math.min(capacity,count+1);
 }
 const m=new T.Matrix4();
 function update(p){
  log(p);
  let n=0;
  stats.catches=landings;
  for(const b of blooms){
   const age=p.time-b.time;
   if(age>=.94||age<0)continue;
   const r=2.1+(12+5*b.power)*(1-Math.exp(-age*4.82));
   burst.setMatrixAt(n,m.makeScale(r,1,r).setPosition(b.x+age*1.4,.69+age*.76,b.z));
   state.setXY(n,age,.64+.33*b.power);n++;
  }
  burst.visible=!!n&&cockpit.motion;burst.count=n;stats.returning=!!n;
  if(n)burst.instanceMatrix.needsUpdate=state.needsUpdate=true;
  let visible=0,len=0;
  for(let i=0;i<count;i++){
   const row=path[(head+capacity-i-1)%capacity],age=p.time-row.t;
   if(age>life)break;
   len++;
   if(row.power>.03&&age<2.12)visible++;
   for(let j=0;j<2;j++){
    const s=j?1:-1,w=s*(2.21+age*1.47+.32*age*Math.sin(4.5*row.t+s));
    const x=row.x+row.dz*w+.72*age,z=row.z-row.dx*w;
    const y=row.y-s*.91*row.bank-age*(1.87+.63*Math.sin(5.9*row.t+s));
    const a=i*4+2*j;
    for(let k=a;k<a+2;k++){
     pos.setXYZ(k,x,y,z);
     values.setXYZW(k,k===a?-1:1,age,row.power*gaitEase(age/.072),row.t+s*.49);
    }
   }
  }
  for(let i=0;i<len;i++)for(let j=0;j<4;j++){
   const a=Math.max(0,i-1)*4+j,b=Math.min(len-1,i+1)*4+j;
   tang.setXYZ(i*4+j,pos.getX(b)-pos.getX(a),pos.getY(b)-pos.getY(a),pos.getZ(b)-pos.getZ(a));
  }
  stats.traces=visible;stats.enabled=cockpit.condensation;
  lines.visible=!!visible&&len>1&&cockpit.condensation;
  geom.setDrawRange(0,Math.max(0,len-1)*12);
  if(lines.visible)pos.needsUpdate=values.needsUpdate=tang.needsUpdate=true;
 }
 return {log,stats,update};
}

// Small suspended guide lights. Only the nearby edge responds, and only
// during an approach. There is never a plane across the centre of the map.
function airLane(group,random,light){
 const bounds=new T.Group();group.add(bounds);
 const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
  vertexShader:`
   uniform vec2 yardOffset;
   uniform float apronEdge,apronDepth;
   varying vec2 q;
   varying float approach;
   void main(){
    vec3 p=position;
    p.xz*=vec2(apronEdge,apronDepth);
    p.y=0.;
    vec2 d=p.xz-yardOffset;
    float len=length(d);
    approach=1.-smoothstep(18.,88.,len);
    q=vec2(mod(float(gl_VertexID),4.),0.);
    q=vec2(mod(q.x,2.)*2.-1.,q.x<2.?-1.:1.);
    vec4 a=modelViewMatrix*vec4(p,1.);
    a.xy+=vec2(1.86,3.4)*q;
    gl_Position=projectionMatrix*a;
   }`,
  fragmentShader:`varying vec2 q;varying float approach;
   void main(){
    float d=dot(q,q);
    float a=exp(-d*5.)*.21+exp(-abs(q.x)*12.)*(1.-abs(q.y))+
     exp(-abs(q.y)*62.)*(1.-abs(q.x));
    gl_FragColor=vec4(3.6,1.28,.092,approach*min(1.,a));
   }`});
 const geo=new T.BufferGeometry(),p=[],index=[];
 const put=(x,z)=>{
  const a=p.length/3;
  for(let j=0;j<4;j++)p.push(x,0,z);
  index.push(a,a+1,a+2,a+2,a+1,a+3);
 };
 for(let i=0;i<48;i++)for(const s of [-1,1]){put(s,(i+.5)/24-1);put((i+.5)/24-1,-s)}
 geo.setIndex(index);geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
 const posts=new T.Mesh(geo,mat);posts.frustumCulled=false;posts.renderOrder=-2;
 posts.name='Boundary beacons';bounds.add(posts);
 const g=new T.BufferGeometry(),points=[];
 for(let i=0;i<(light?196:438);i++){
  const x=random(),y=random(),z=random();
  points.push(x,y,z,x,y,z);
 }
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 uniforms.slipWind={value:new T.Vector4()};
 const streak=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
  vertexShader:`
   uniform vec2 yardOffset;
   uniform vec4 slipWind;
   uniform float seaTime;
   varying float alpha;
   void main(){
    vec3 span=vec3(60.,39.,61.);
    vec3 eye=cameraPosition+vec3(yardOffset.x,0.,yardOffset.y);
    vec3 q=mod(position*span+vec3(.92,-.37,.18)*seaTime-eye+.5*span,span)-.5*span;
    float tip=mod(float(gl_VertexID),2.);
    float w=smoothstep(4.,8.,length(q))*(1.-smoothstep(13.,24.,length(q)));
    vec3 p=q+cameraPosition-tip*slipWind.xyz*(.007+.036*position.y);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    alpha=(.11+.29*position.z)*w*slipWind.w*(1.-.93*tip)*smoothstep(.12,.49,length(gl_Position.xy)/max(.1,gl_Position.w));
   }`,
  fragmentShader:weatherBlock+`varying float alpha;
   void main(){gl_FragColor=vec4(oceanFoam*1.13,alpha);}`});
 const darts=new T.LineSegments(g,streak);darts.frustumCulled=false;darts.renderOrder=2;group.add(darts);
 return p=>{
  bounds.visible=p.bound-Math.abs(p.x)<88||(p.depth||p.bound)-Math.abs(p.z)<88;
  const speed=gaitEase((Math.hypot(p.v,p.vy)-15)/58);
  uniforms.slipWind.value.set(p.vx,p.vy,p.vz,speed);
  darts.visible=speed>.001&&cockpit.motion;
 };
}
