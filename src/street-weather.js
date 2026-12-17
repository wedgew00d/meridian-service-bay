// CITY FRONT 1.39. Keep one clock for the sky, reflected street and rig.
// The avenue opens northwards. Keep the low light inside that corridor
// without changing the azimuth of the approved 10:40 shot.
function streetClimate(climate){
 const axes=[V(.505,.62,-.79),V(.036,.149,-1),V(.018,.243,-1),V(.35,.64,-.9)].map(v=>v.normalize());
 const dir=V(),colors={...climate.colors,light:[0,0,0]},mix=climate.mix;
 const state={colors,mix,street:true,eyeY:0};
 function apply(p){
  dir.set(0,0,0);
  for(let i=0;i<4;i++)dir.addScaledVector(axes[i],mix[i]);
  dir.normalize().toArray(colors.light);
  state.eyeY=Math.max(0,Math.round(p.y/4)*4);
  syncMaritimeLight(state);
  uniforms.oceanBounce.value.set(.204*mix[0]+.25*mix[1]+.066*mix[2]+.084*mix[3],
   .20*mix[0]+.112*mix[1]+.099*mix[2]+.143*mix[3],
   .224*mix[0]+.12*mix[1]+.176*mix[2]+.181*mix[3]);
 }
 return {apply,dir,colors,mix};
}
const streetLight=`
vec3 civicFill(){
 return vec3(seaWeather.x)+seaWeather.y*vec3(.823,.401,.447)
       +seaWeather.z*vec3(.077,.143,.243)+seaWeather.w*vec3(.406,.573,.615);
}
vec3 civicBeam(){
 return vec3(seaWeather.x)+seaWeather.y*vec3(1.62,.561,.186)
       +seaWeather.z*vec3(.078,.202,.42)+seaWeather.w*vec3(.104,.144,.16);
}
float shopHours(){
 return dot(seaWeather.yzw,vec3(.57,1.,.43));
}
vec3 harborHaze(vec3 c,vec3 d,float dist){
 float s=clamp(dot(d,sunSea),0.,1.);
 vec3 air=vec3(.206,.454,.854)+vec3(.34,.292,.18)*pow(s,6.);
 float q=max(0.,dist-28.);
 float extinction=.00058*exp(-.007*max(0.,d.y*q));
 if(seaWeather.x<1.){
  float low=exp(-max(0.,d.y)*6.);
  vec3 ember=vec3(.396,.113,.143)+vec3(.722,.183,.064)*pow(s,4.)
          +vec3(2.67,.853,.133)*pow(s,37.);
  vec3 indigo=vec3(.012,.038,.108)+vec3(.026,.063,.117)*pow(s,8.)
          +vec3(.047,.017,.035)*low;
  vec3 slate=mix(vec3(.048,.101,.156),vec3(.145,.245,.282),low)+vec3(.064,.077,.083)*pow(s,3.)*low;
  air=seaWeather.x*air+seaWeather.y*ember+seaWeather.z*indigo+seaWeather.w*slate;
  float density=dot(seaWeather.yzw,vec3(.00131,.00175,.00337));
  extinction=extinction*seaWeather.x+density*exp(-.0029*max(0.,d.y*q));
 }
 return mix(c,air,1.-exp(-q*extinction));
}
`;

// A one-channel atlas describes the deck above the road. Buildings use the
// independently updated roof atlas so collapsed parcels let the rain through.
function streetShelter(plan){
 const size=1024,scale=size/1536,data=new Uint8Array(size*size);
 for(const {a,b} of plan.spans){
  const dx=b[0]-a[0],dz=b[1]-a[1],ll=dx*dx+dz*dz;
  const lo=i=>Math.max(0,Math.floor((Math.min(a[i],b[i])-9+768)*scale));
  const hi=i=>Math.min(size-1,Math.ceil((Math.max(a[i],b[i])+9+768)*scale));
  const x0=lo(0),x1=hi(0),z1=hi(1);
  for(let j=lo(1);j<=z1;j++)for(let i=x0;i<=x1;i++){
   const x=(i+.5)/scale-768-a[0],z=(j+.5)/scale-768-a[1];
   const t=gaitSat((dx*x+dz*z)/ll);
   if((x-dx*t)**2+(z-dz*t)**2>8.46**2)continue;
   const ix=i+j*size;
   data[ix]=Math.max(data[ix],Math.round((a[2]+t*(b[2]-a[2])+.7)*255/64));
  }
 }
 const tex=new T.DataTexture(data,size,size,T.RedFormat);
 tex.needsUpdate=true;uniforms.streetCover={value:tex};
 return (x,z)=>data[Math.floor((x+768)*scale)+size*Math.floor((z+768)*scale)]*64/255;
}

// Derive pools and point sprites from the same fixtures as the collision
// grid. A torn-down post stops casting light at its old address immediately.
function streetLamps(parent,plan,light){
 const fixtures=[];
 for(const f of plan.addresses.values()){
  if(f.fixture!=='lamp'&&f.fixture!=='signal')continue;
  const sign=Math.sign((f.x-500+1600+80)%160-80),signal=f.fixture==='signal';
  fixtures.push({id:f.id,x:f.x-(signal?8.7:2.76)*sign,y:signal?6.92:11.15,z:f.z,signal});
 }
 const pools=Array.from({length:8},()=>new T.Vector2(5000,5000));
 uniforms.streetLamps={value:pools};
 const g=new T.BufferGeometry(),a=new T.BufferAttribute(new Float32Array(fixtures.length*3),3).setUsage(T.DynamicDrawUsage);
 g.setAttribute('position',a);
 const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
   uniform vec4 seaWeather;
   uniform vec2 pixels;
   varying vec3 tint;
   void main(){
    vec4 v=modelViewMatrix*vec4(position,1.);
    float d=max(1.,-v.z);
    bool signal=position.y<8.;
    float light=dot(vec3(.47,1.,.62),seaWeather.yzw)*(1.-smoothstep(97.,214.,d));
    tint=light*(signal?vec3(.023,1.29,.845):vec3(1.61,.76,.29));
    v.z+=min(1.,d*.045);
    gl_PointSize=clamp((signal?1.66:3.38)*pixels.y*projectionMatrix[1][1]/d,3.,122.);
    gl_Position=projectionMatrix*v;
   }`,
  fragmentShader:`
   varying vec3 tint;
   void main(){
    vec2 p=gl_PointCoord*2.-1.;
    float r=dot(p,p);
    float glow=.113*exp(-r*4.7)+.51*exp(-r*36.)+1.61*exp(-r*199.);
    gl_FragColor=vec4(tint*glow,1.);
   }`});
 const halos=new T.Points(g,mat);halos.frustumCulled=false;halos.renderOrder=7;
 halos.name='City / lamps';parent.add(halos);
 const near=[];
 return (p,amount)=>{
  halos.visible=amount>.002;
  if(!halos.visible)return 0;
  near.length=0;
  let n=0;
  if(cockpit.streetDetail)for(const f of fixtures){
   const d=(p.x-f.x)**2+(p.z-f.z)**2;
   if(d>(light?155:202)**2||p.district?.props.has(f.id))continue;
   a.setXYZ(n++,f.x,f.y,f.z);
   if(!f.signal&&d<140**2){f.dist=d;near.push(f)}
  }
  near.sort((a,b)=>a.dist-b.dist);
  for(let i=0;i<pools.length;i++)pools[i].set(near[i]?.x??5000,near[i]?.z??5000);
  g.setDrawRange(0,n);a.needsUpdate=true;
  const first=near[0];
  if(first){
   const spill=Math.exp(-first.dist*.004-Math.abs(8+p.y-11)*.1)*amount;
   const b=uniforms.oceanBounce.value;
   b.x+=spill*.59;b.y+=spill*.247;b.z+=spill*.073;
  }
  return n;
 };
}

// Ground impulses come from the 120 Hz simulation. Their age, contact
// plane and direction do not follow a subsequent jump, cancel or camera cut.
function streetSpray(parent,light,roof){
 const per=light?61:123,slots=18;
 const g=new T.BufferGeometry();
 const seed=new Float32Array(per*slots*3);
 let value=9509;
 for(let k=0;k<seed.length;k++){
  value=(Math.imul(value,1664525)+1013904223)>>>0;seed[k]=value/4294967296;
 }
 g.setAttribute('position',new T.BufferAttribute(seed,3));
 const tracks=Array.from({length:slots},()=>new T.Vector4());
 const jets=Array.from({length:slots},()=>new T.Vector4());
 const m=new T.ShaderMaterial({uniforms:{birth:{value:tracks},jet:{value:jets},pixels:uniforms.pixels,seaWeather:uniforms.seaWeather},
  transparent:true,depthWrite:false,
  vertexShader:`
   uniform vec4 birth[`+slots+`],jet[`+slots+`],seaWeather;
   uniform vec2 pixels;
   varying vec2 drop;
   void main(){
    int slot=gl_VertexID/`+per+`;
    vec4 h=birth[slot],e=jet[slot];
    float t=h.w+position.z*.045;
    bool radial=e.w>1.5,mist=position.x<.15;
    float k=e.z*(.48+.68*position.y);
    float side=position.z<.5?-1.:1.;
    vec2 dir=radial?vec2(cos(6.283185*position.x),sin(6.283185*position.x)):e.xy;
    vec2 lateral=vec2(dir.y,-dir.x)*side;
    vec2 offset=radial?dir*1.3:lateral*(1.5+.42*sin(11.*position.y))+dir*(position.x-.3)*3.15;
    offset+=t*k*(dir*(radial?15.:4.+11.*position.x)+lateral*(radial?0.:6.+14.*position.y));
    float y=.18+(3.3+8.6*fract(position.z*6.1))*k*t-16.7*t*t;
    vec3 p=h.xyz+vec3(offset.x,mist?.11+.56*k*t:max(y,0.),offset.y);
    vec4 v=modelViewMatrix*vec4(p,1.);
    float z=-v.z;
    float rad=mist?.64+t*1.88:.019+.059*position.y;
    float size=rad*pixels.y*projectionMatrix[1][1]/max(1.,z);
    float cut=(1.-smoothstep(.16,.62,t))*smoothstep(1.8,5.1,z);
    drop=vec2(seaWeather.w*cut*(mist?.104:.81*smoothstep(0.,.29,y))*min(1.,size),mist?1.:0.);
    gl_PointSize=clamp(size,1.,72.);
    gl_Position=projectionMatrix*v;
   }`,
  fragmentShader:`
   varying vec2 drop;
   void main(){
    vec2 q=2.*gl_PointCoord-1.;
    float r=dot(q,q);
    float a=exp(-r*(2.7+1.9*drop.y))*(1.-smoothstep(.52,1.,r));
    gl_FragColor=vec4(mix(vec3(1.25,1.88,2.27),vec3(.39,.68,.85),drop.y),drop.x*a);
   }`});
 const spray=new T.Points(g,m);spray.frustumCulled=false;spray.name='City / hover spray';spray.renderOrder=12;
 parent.add(spray);
 return (p,weight)=>{
  let n=0;
  if(weight>.002)for(let i=p.history.length-1;i>=0&&n<slots;i--){
   const e=p.history[i],age=p.time-e.birth;
   if(age>.62)break;
   if(!e.grounded||e.h+1<roof(e.x,e.z))continue;
   tracks[n].set(e.x,e.h,e.z,age);
   jets[n++].set(e.dx,e.dz,Math.min(1.42,.36+e.power),e.type);
  }
  spray.visible=n>0;g.setDrawRange(0,n*per);
  return n;
 };
}
function streetWeather(parent,plan,light){
 const roof=streetShelter(plan),lamps=streetLamps(parent,plan,light);
 const rain=squallLines(parent,light,false,true),spray=streetSpray(parent,light,roof);
 const stats={lamps:0,spray:0,sheltered:false,rain:0};
 return {stats,update(p,mix){
  const wet=mix[3],cover=roof(p.x,p.z);
  stats.sheltered=cover>p.y+1;
  p.seaRain=wet*(stats.sheltered?.31:1);
  stats.rain=wet;
  stats.lamps=lamps(p,1-mix[0]);
  rain(p,wet,cockpit.motion);
  stats.spray=spray(p,wet);
 }};
}
