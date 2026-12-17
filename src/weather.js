// OCEAN FRONT • 1.33 • Linear radiance at four times on the same shore.
// The controller has no renderer, input, camera, pilot or mission dependency.
// Blend from the currently visible light, including when the key repeats.
const maritimePresets=[
 {id:'clear',name:'晴天',clock:'10:40',light:[.69,.46,-.77],key:[2.84,2.52,2.16],
  ambient:[.437,.62,.842],bounce:[.063,.206,.338],horizon:[.245,.478,.868],foam:[1,1,1]},
 {id:'sunset',name:'夕焼け',clock:'17:52',light:[.208,.098,-1],key:[4.86,1.55,.43],
  ambient:[.423,.261,.37],bounce:[.171,.075,.11],horizon:[.95,.265,.083],foam:[1.01,.555,.39]},
 {id:'night',name:'夜',clock:'22:16',light:[.193,.207,-1],key:[.47,.84,1.92],
  ambient:[.058,.123,.253],bounce:[.015,.042,.099],horizon:[.023,.066,.162],foam:[.126,.282,.51]},
 {id:'rain',name:'雨',clock:'15:08',light:[-.429,.3,-1],key:[.628,.846,.958],
  ambient:[.242,.367,.441],bounce:[.044,.095,.132],horizon:[.232,.358,.401],foam:[.46,.64,.694]}
];
function marineClimate(initial){
 const presets=maritimePresets,find=k=>presets.findIndex(p=>p.id===k);
 let index=Math.max(0,find(initial)),age=1,duration=1;
 const mix=presets.map((_,i)=>+(i===index)),from=mix.slice();
 const bands=['light','key','ambient','bounce','horizon','foam'];
 const colors=Object.fromEntries(bands.map(b=>[b,[0,0,0]]));
 function shade(){
  for(const band of bands){
   const t=colors[band];
   for(let k=0;k<3;k++)t[k]=presets.reduce((sum,p,i)=>sum+p[band][k]*mix[i],0);
  }
  const d=colors.light,l=Math.hypot(...d);
  for(let i=0;i<3;i++)d[i]/=l;
 }
 function advance(dt){
  if(age>=1||dt<=0)return;
  age=Math.min(1,age+dt/duration);
  const u=age*age*(3-2*age);
  for(let i=0;i<4;i++)mix[i]=from[i]*(1-u)+u*(i===index);
  shade();
 }
 function set(id,seconds=1.34){
  const next=id==null?(index+1)%4:find(id);
  if(next<0)return false;
  for(let i=0;i<4;i++)from[i]=mix[i];
  index=next;age=0;duration=Math.max(.001,seconds);
  if(seconds<=0)advance(1);
  return true;
 }
 shade();
 return {advance,set,colors,mix,get preset(){return presets[index]},get moving(){return age<1}};
}
const weatherBlock=`
 uniform vec4 seaWeather;
 uniform vec3 oceanKey,oceanAmbient,oceanBounce,oceanHorizon,oceanFoam,sunSea;
`;
function seaUniforms(){
 return {seaWeather:{value:new T.Vector4(1,0,0,0)},sunSea:{value:new T.Vector3(.69,.46,-.77).normalize()},
  oceanKey:{value:new T.Vector3()},oceanAmbient:{value:new T.Vector3()},oceanBounce:{value:new T.Vector3()},
  oceanHorizon:{value:new T.Vector3()},oceanFoam:{value:new T.Vector3(1,1,1)}};
}
function syncMaritimeLight(climate,city=false){
 const u=uniforms,m=climate.mix,c=climate.colors;
 u.seaWeather.value.fromArray(m);
 u.sunSea.value.fromArray(c.light);u.oceanKey.value.fromArray(c.key);
 u.oceanAmbient.value.fromArray(c.ambient);u.oceanBounce.value.fromArray(c.bounce);
 u.oceanHorizon.value.fromArray(c.horizon);u.oceanFoam.value.fromArray(c.foam);
 // Keep the city's moon, cloud rims, metal and shadow projection aligned.
 if(city&&m[2]>0)u.sunSea.value.lerp(moonOverBay,m[2]).normalize();
 const source=u.sunSea.value;
 // Compress the grazing angle only in the small shadow frustum so the
 // articulated figure stays inside the depth map at low sun elevations.
 const rise=climate.eyeY||0;
 const k=climate.street?0:m[0],x=k*20.7+(1-k)*source.x*31,y=climate.street?12+rise+source.y*31:k*25.8+(1-k)*(12+Math.max(.29,source.y)*30),z=k*-23.1+(1-k)*source.z*31;
 if(lampCam.position.x===x&&lampCam.position.y===y&&lampCam.position.z===z)return;
 lampCam.position.set(x,y,z);lampCam.lookAt(0,12+rise,0);lampCam.updateMatrixWorld();
 u.sunVP.value.multiplyMatrices(lampCam.projectionMatrix,lampCam.matrixWorldInverse);lastShadow=-1000;
}

// Shared between the sky cube and the reflected direction of the sea.
// Use the cloud plate for height and illumination, then light its bright rim
// and shaded body separately. The star/moon detail is only drawn in the sky.
const weatherSky=`
float windCloud(vec2 uv,float lod){return textureLod(noiseMap,uv,lod).g;}
vec3 sundown(vec3 d,vec3 tex,float h,float v,float facing,float lod){
 float air=smoothstep(.0,.47,h);
 float bank=smoothstep(.24,.94,tex.r+.07*tex.g);
 float pearl=smoothstep(.72,1.,tex.r);
 float hot=pow(facing,5.);
 float silver=pow(facing,43.);
 float west=pow(facing,1.75);
 vec3 top=mix(vec3(.035,.059,.17),vec3(.087,.047,.158),west);
 vec3 shell=mix(vec3(.496,.151,.241),vec3(2.62,.43,.14),west);
 vec3 color=mix(top,shell,exp(-7.84*h));
 color+=vec3(3.87,1.32,.215)*exp(-15.*h)*(.085+.91*hot);
 vec3 shade=mix(vec3(.033,.025,.069),vec3(.213,.048,.089),west);
 vec3 ember=mix(vec3(.567,.129,.11),vec3(3.93,.665,.128),.24+.76*hot);
 vec3 base=shade*(.73+.93*tex.g)+ember*(pow(bank,3.)*.72+pearl*.86);
 base+=vec3(1.48,.422,.121)*bank*bank*(.11+1.23*hot);
 float veil=smoothstep(.164,.296,tex.r+.09*tex.g)*(1.-smoothstep(.86,1.04,v));
 veil*=smoothstep(.002,.074,h);
 color=mix(color,base,veil*.91);
 // Sheared bands of high thin cloud crossing the lower face of the sun.
 vec2 wind=d.xy*vec2(.37,2.97)+vec2(.00048*seaTime,.47)+d.z*vec2(.36,.1);
 float line=windCloud(wind*.63,lod);
 float stripe=smoothstep(.47,.77,line)*smoothstep(.021,.13,h)*(1.-air);
 color*=1.-stripe*.56;
 color+=vec3(1.24,.18,.045)*stripe*(.14+.61*hot);
 color+=vec3(1.51,.325,.046)*(.27*hot+silver*(.83-.38*bank)+2.76*pow(facing,550.));
 color+=vec3(1.31,.48,.076)*exp(-29.*h)*(.04+.69*hot);
 return color;
}
vec3 midnightSky(vec3 d,float h,float az,float facing,float lod){
 float v=.081+asin(min(.99999,h))*(2.66+.53*sin(az*3.));
 vec3 tex=textureLod(cumulus,vec2(.669+az/3.141593+.013*sin(seaTime*.008),clamp(v,.003,.998)),lod).rgb;
 float cloudMix=smoothstep(.15,.64,tex.r)*(1.-smoothstep(.83,1.06,v));
 float silver=smoothstep(.49,1.,tex.r);
 vec3 color=mix(vec3(.0016,.0042,.024),vec3(.027,.067,.198),exp(-6.8*h));
 float halo=pow(facing,21.);
 color+=vec3(.025,.107,.185)*halo;
 vec3 clouds=vec3(.003,.007,.024)+vec3(.021,.04,.094)*tex.r;
 clouds+=vec3(.064,.141,.314)*silver*silver*(.2+1.09*halo);
 color=mix(color,clouds,cloudMix*.95);
 color+=vec3(.031,.119,.24)*exp(-24.*h);
 color+=vec3(.054,.146,.359)*(.61*pow(facing,112.)+1.28*pow(facing,1120.));
 return color;
}
uniform sampler2D shelfCloud;
vec3 rainClouds(vec3 d,float h,float lod){
 // The 360-degree optical depth and scattering table has its own drift.
 // Distort the base in angular space so that a lower veil passes faster.
 float az=atan(d.x,-d.z);
 float gap=pow(max(0.,dot(d,sunSea)),5.);
 vec2 flow=vec2(-.0037,-.0011)*seaTime;
 vec2 a=d.xz*.52+vec2(h*.13,-h*.337);
 float high=windCloud(a*3.61+flow*2.32,lod);
 float scud=windCloud(a+flow+high*.021,lod);
 float shaft=windCloud(d.xz*.432+flow*.71+vec2(.0,h*.056),lod);
 float curtain=smoothstep(.294,.69,.84*shaft+.16*high);
 vec2 uv=vec2(.979+az*.159154943-.000526*seaTime,asin(min(.999999,h))*1.08);
 uv+=vec2(.016,.049)*(scud-.5)+vec2(.0035,.012)*(high-.5);
 vec2 layer=textureLod(shelfCloud,uv,lod).rg;
 float sunLight=layer.r*layer.r*(.78+.42*high);
 vec3 sheet=mix(vec3(.009,.021,.039),vec3(.162,.268,.359),sunLight);
 sheet*=.39+.66*scud;
 sheet+=vec3(.48,.615,.659)*pow(layer.r,3.)*(.243+gap)*(.38+.7*high);
 sheet=mix(sheet,vec3(.033,.068,.087)*(.59+scud),smoothstep(.65,.91,uv.y));
 float front=exp(-h*(9.9-3.77*curtain));
 vec3 haze=mix(vec3(.25,.372,.402),vec3(.066,.127,.157),curtain);
 haze+=vec3(.423,.545,.577)*gap*(1.-.4*curtain);
 float air=clamp(.132*layer.g+front*.94,0.,.97);
 return mix(sheet,haze,air);
}
float starsAt(vec2 p,float count,float cutoff){
 vec2 g=p*count;
 vec2 seed=floor(g);
 vec3 v=fract(vec3(seed.xyx)*vec3(.1031,.103,.0973));
 v+=dot(v,v.yzx+33.33);
 vec3 pick=fract((v.xxy+v.yzz)*v.zyx);
 vec2 dist=(fract(g)-.18-.64*pick.xy)/count;
 float aa=clamp(length(fwidth(p))*.422,.00032,.006);
 float radius=aa*.82+.00017*pick.z;
 return step(cutoff,pick.z)*exp(-dot(dist,dist)/(radius*radius))*(.00066/aa);
}
vec3 nightDetail(vec3 r,float h){
 vec2 p=r.xz/(.71+h);
 float stars=.678*starsAt(p,83.,.963)+.184*starsAt(p,179.,.974);
 float az=atan(r.x,-r.z);
 float v=.081+asin(min(.99999,h))*(2.66+.53*sin(az*3.));
 float cover=textureLod(cumulus,vec2(.669+az/3.141593+.013*sin(seaTime*.008),clamp(v,.003,.998)),0.).r;
 float through=1.-smoothstep(.19,.58,cover)*(1.-smoothstep(.83,1.06,v));
 float lane=exp(-abs(dot(r,vec3(-.26,.82,.277)))*9.6);
 float nebula=windCloud(p*.64,0.)*windCloud(p*3.,0.);
 vec3 c=vec3(.67,.851,1.21)*stars*(.62+lane*1.6);
 c+=vec3(.064,.071,.129)*lane*nebula*nebula;
 c*=through*smoothstep(.142,.323,h);
 float edge=length(r-sunSea);
 vec2 q=(r.xy-sunSea.xy)/.025;
 float maria=windCloud(q*.218+.042,0.);
 float crater=windCloud(q*.57+.181,0.);
 float lunar=1.-smoothstep(.023,.025,edge);
 float face=.56+.27*smoothstep(.31,.62,maria)+.14*crater-.13*q.x;
 c+=vec3(1.87,2.39,3.04)*lunar*face*face;
 return c;
}
`;
const squallNormals=`
// Staggered impacts in world metres. Filter the last few pixels of each
// travelling ring before they can shimmer as the chase camera climbs.
vec3 rainRing(vec2 p,float tm,float aa){
 vec2 id=floor(p);
 vec3 x=fract(vec3(id.xyx)*vec3(.1031,.103,.0973));
 x+=dot(x,x.yzx+33.33);
 vec3 v=fract((x.xxy+x.yzz)*x.zyx);
 float age=fract(tm*(.85+.31*v.y)+v.z);
 vec2 offset=fract(p)-(.28+.44*v.xy);
 float r=length(offset)+.0001,front=r-(.165+.15*v.x)*age;
 float ring=exp(-abs(front)/(.016+aa*.18))*(1.-smoothstep(.22,.89,age));
 float spot=exp(-51.*r)*(1.-smoothstep(.0,.24,age));
 return vec3(offset/r*ring*sign(front),spot+ring*.42);
}
`;

// A single draw of fine rain. Both endpoints are reconstructed from the same
// position in a repeating world-space cell. Camera motion affects the streak,
// not the rain direction or the location at which it crosses the frame.
function squallLines(group,light,sky=false,street=false){
 const total=light?6300:12600;
 const tracks=new Float32Array(total*6);
 let seed=132022;
 function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 for(let i=0;i<total;i++){
  const x=rand(),y=rand(),z=rand();
  tracks.set([x,y,z,x,y,z],i*6);
 }
 uniforms.squallMotion??={value:new T.Vector4()};
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.BufferAttribute(tracks,3));
 const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
  vertexShader:`
   uniform vec2 yardOffset;
   uniform float seaTime;
   uniform vec4 squallMotion,seaWeather;
   ${street?'uniform sampler2D streetCover,streetTops;':''}
   varying float opacity;
   void main(){
    float tip=mod(float(gl_VertexID),2.);
    vec3 origin=vec3(yardOffset.x,0.,yardOffset.y);
    vec3 span=vec3(86.,43.,86.);
    vec3 wind=vec3(7.+2.9*position.y,-23.-4.*position.z,3.31);
    vec3 drop=mod(position*span+wind*seaTime-origin-cameraPosition+.5*span,span)-.5*span;
    float distanceToEye=length(drop);
    vec3 head=drop+cameraPosition;
    float mot=squallMotion.w;
    float weight=smoothstep(1.8,5.7,distanceToEye)*(1.-smoothstep(19.,42.,distanceToEye));
    vec3 dir=wind-squallMotion.xyz*mot*.69;
    vec3 streak=dir*(.012+.015*position.x)*(.6+.4*mot)*smoothstep(.0,10.,distanceToEye);
    vec3 pt=head-tip*streak;
    opacity=weight*(.071+.274*position.x*position.x)*seaWeather.w*(1.-.83*tip)
     *${sky?"1.":"smoothstep(-.29,.49,pt.y)"}*(.7+.3*mot);
    ${street?`
    // Clip the pair together, including on the far side of a flyover.
    vec2 uv=(head.xz+yardOffset)/1536.+.5;
    float roof=max(textureLod(streetCover,uv,0.).r*64.,textureLod(streetTops,uv,0.).r*320.);
    opacity*=smoothstep(roof-.2,roof+.54,head.y)*step(0.,cameraPosition.y)*1.22;
    `:''}
    vec4 clip=viewMatrix*vec4(pt,1.);
    gl_Position=projectionMatrix*clip;
   }`,
  fragmentShader:`
   varying float opacity;
   void main(){gl_FragColor=vec4(.542,.786,.91,opacity);}
  `});
 const rain=new T.LineSegments(geometry,mat);
 rain.frustumCulled=false;rain.renderOrder=14;rain.name='Westerly rain';group.add(rain);
 return (p,active,motion)=>{
  rain.visible=active>.002;
  if(!rain.visible)return;
  geometry.setDrawRange(0,motion?total*2:Math.floor(total/3)*2);
  uniforms.squallMotion.value.set(p.vx||0,p.vy||0,p.vz||0,+motion);
 };
}
// Signal lights, one batch for the port, anchors and outlying relay masts.
function navigationLights(group){
 const points=[],colors=[],scales=[];
 const gold=[2.81,1.05,.224],cool=[.164,1.34,1.9],red=[4.05,.118,.027];
 function put(x,y,z,rgb,size){points.push(x,y,z);colors.push(...rgb);scales.push(size)}
 const co=Math.cos(-.4),si=Math.sin(-.4);
 function port(x,y,z,rgb,r){put(807+co*x+si*z,y,-1170-si*x+co*z,rgb,r)}
 for(let i=0;i<=56;i++){
  const angle=Math.PI*i/56;
  port(55+262*Math.cos(angle),5+226*Math.sin(angle),-45,i%14?cool:red,i%14?1.31:2.55);
 }
 for(const [x,z,y] of [[0,0,304],[-68,-3,214],[38,3,173],[87,-30,139],[-104,18,145]])
  port(x,y+2,z,red,3.45);
 for(let i=-17;i<=17;i++)port(i*22,11,170,(i+17)%5?gold:cool,2.56);
 for(const [x,z] of [[-818,245],[156,1190],[876,416],[-832,-736]]){
  put(x,113,z,red,2.85);
  for(let i=-4;i<=4;i++)put(x+i*13,19, z+24,i%2?cool:gold,1.95);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 g.setAttribute('tint',new T.Float32BufferAttribute(colors,3));
 g.setAttribute('size',new T.Float32BufferAttribute(scales,1));
 const mat=new T.ShaderMaterial({uniforms,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  vertexShader:`
   attribute vec3 tint;
   attribute float size;
   uniform vec4 seaWeather;
   uniform vec2 pixels;
   uniform float seaTime;
   varying vec3 lamp;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    float scale=pixels.y/740.*1500./max(640.,-p.z);
    gl_PointSize=clamp(size*scale*3.83,2.,28.);
    float flash=tint.g<.3?.34+.66*pow(.5+.5*sin(seaTime*3.6+position.z*.06),5.):1.;
    lamp=tint*(.32*seaWeather.y+seaWeather.z+.21*seaWeather.w)*flash;
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:`
   varying vec3 lamp;
   void main(){
    vec2 v=2.*gl_PointCoord-1.;
    float r=dot(v,v);
    gl_FragColor=vec4(lamp,exp(-74.*r)+.169*exp(-5.*r));
   }`});
 const signals=new T.Points(g,mat);
 signals.frustumCulled=false;signals.renderOrder=7;signals.name='Harbour lights';group.add(signals);
 return signals;
}
