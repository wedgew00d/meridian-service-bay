// AT-12 / cold start. Absolute seconds are shared by the rig, lighting and audio.
// The power-up never advances on its own. Seeking backwards is a normal operation.
function powerAt(t){
 const rise=duty(t,8.48,12.14),settle=windowAt(t,11.27,12.17,12.29,13.27);
 const spin=Math.max(0,t-3.15),brake=Math.max(0,t-5.06);
 const sweep=windowAt(t,10.31,11.38,12.04,13.32);
 return {
   t,charge:duty(t,3.22,5.04), rotor:1.69*(spin-brake)+.16*spin+.4*Math.sin(1.28*spin),
   clutch:windowAt(t,5.55,6.59,7.04,8.5),
   purge:1.46*windowAt(t,7.88,8.1,9.09,10.37)+.89*windowAt(t,14.02,14.22,15.38,16.53),
   eye:duty(t,10.47,11.39),flash:windowAt(t,11.07,11.27,11.33,11.92),
   pitch:.34-.36*rise-.034*settle+.098*duty(t,13.3,15.83),
   yaw:-.06-.47*duty(t,10.57,12.72)+.143*duty(t,13.23,15.67),
   rise,settle,sweep
 };
}
const powerRig={active:false,lit:true,phase:null};
function syncPower(t,lit=true){
 const on=t>=0;
 powerRig.active=on;powerRig.lit=lit;powerRig.phase=on?powerAt(t):null;
 uniforms.startClock.value=on&&lit?t:-1;
 uniforms.powerSpin.value=on?powerRig.phase.rotor:0;
 uniforms.eyeLight.value.set(on&&lit?powerRig.phase.eye:0,on&&lit?powerRig.phase.flash:0);
}
// A three-piece bayonet collar, rotating contacts and a deep iris behind the chest grille.
// The hardware is attached to the animated trunk, never drawn in screen space.
function powerAssembly(){
 const joint=new T.Group();joint.matrixAutoUpdate=false;
 model.root.add(joint);joint.visible=false;
 const cluster=new T.Group();cluster.position.set(0,9.455,1.487);cluster.rotation.x=-.143;joint.add(cluster);
 const disc=(r,z,length,c,k=1,n=32)=>bar([0,0,z-length],[0,0,z],r,c,k,n);
 const ring=(n,run)=>{for(let j=0;j<n;j++)local(0,0,0,0,0,tau*j/n,()=>run(j))};
 begin();
 disc(.345,.031,.123,black,1,12);
 disc(.32,.045,.045,steel,2,24);
 disc(.294,.055,.045,ink);
 disc(.273,.063,.041,copper,2);
 disc(.26,.074,.025,black);
 ring(12,j=>{
   box(0,.309,.07,.11,.047,.048,j%3?graphite:steel,2);
   if(j%3===0)bar([0,.308,.088],[0,.308,.107],.019,black,1,6);
 });
 ring(36,i=>box(0,.274,.079,.016,.017,.033,i%3===0?lamp:steel,i%3===0?18:2));
 disc(.182,.091,.034,iron);
 disc(.157,.097,.017,nickel,2);
 disc(.147,.104,.018,black);
 disc(.128,.11,.02,led,19,48);
 ring(12,i=>box(0,.139,.11,.003,.062,.015,black));
 for(const s of [-1,1]){
  for(let j=0;j<5;j++){
   local(.417*s,.027-j*.051,.027,0,.19*s,-.154*s,()=>{
    box(0,0,0,.129,.046,.108,black,1);
    box(0,0,.059,.082,.017,.008,led,20)
   });
  }
 }
 finish('precharge / fixed collar',cluster);
 begin();
 ring(32,i=>{
   box(0,.218,.09,.033,.067,.026,i%4?graphite:copper,2);
   box(0,.215,.105,.023,.056,.006,led,18);
 });
 const rotor=finish('precharge / brush ring',cluster);
 begin();
 ring(8,i=>local(0,.103,.123,0,0,.27,()=>{
   box(0,0,0,.064,.046,.021,graphite,2);
   box(.013,0,.017,.009,.03,.012,steel,2)
 }));
 const lock=finish('precharge / iris dogs',cluster);
 return body=>{
  joint.visible=powerRig.active;
  if(!joint.visible)return;
  const a=powerRig.phase;
  joint.matrix.copy(body);joint.matrixWorldNeedsUpdate=true;
  rotor.rotation.z=-a.rotor;lock.rotation.z=.73*a.charge;
  lock.scale.setScalar(.61+.44*a.charge);
  cluster.localToWorld(uniforms.busPoint.value.set(0,0,.122));
  model.head.localToWorld(uniforms.eyePoint.value.set(0,.55,.8));
 };
}
const circuitLight=`
uniform float startClock,powerSpin;
uniform vec2 eyeLight;
uniform vec3 busPoint,eyePoint;
float bank(vec3 p){
 // Relay banks switch from the near end of the deck to the rear of the hangar.
 float contact=clamp((16.-p.z)*.086,.03,2.98);
 return smoothstep(contact,contact+.1,startClock);
}
float workLights(vec3 p){
 float z=clamp((p.z+6.)*.1,0.,1.6);
 return .07+.19*smoothstep(1.5,3.1,startClock)+.21*smoothstep(5.,7.,startClock)
       +.57*smoothstep(12.43+z,13.34+z,startClock);
}
vec3 stageTint(vec3 p){
 return mix(vec3(.26,.52,.96),vec3(1.04,1.,1.),workLights(p))*workLights(p);
}
vec3 feedLight(vec3 p,vec3 n,vec3 v){
 vec3 to=busPoint-p;
 float r=dot(to,to);
 float d=dot(n,to)*inversesqrt(.001+r);
 float glint=pow(max(0.,dot(reflect(-v,n),normalize(to))),13.);
 vec3 c=vec3(.026,.57,1.)*smoothstep(3.24,5.06,startClock)*(.008+glint*.035)*(.22+.78*abs(d))/(.052+r);
 to=eyePoint-p;
 d=dot(n,to)*inversesqrt(.001+dot(to,to));
 c+=vec3(.032,.72,1.)*(.009*eyeLight.x+.087*eyeLight.y)*(.26+.74*abs(d))/(.022+dot(to,to));
 // Rotating amber service beacons rake over panels and housings.
 float phase=3.64*startClock;
 vec3 b=vec3(p.x<0.?-6.8:6.8,7.34,3.28)-p;
 vec3 a=normalize(b);
 float amber=pow(max(0.,dot(a.xz,vec2(sin(phase),cos(phase)))),12.);
 c+=vec3(1.,.198,.016)*(.095+1.6*amber)*abs(dot(n,a))*(1.-smoothstep(8.,13.,startClock))*17./(15.+dot(b,b));
 return c;
}
vec3 coreEmission(vec3 p,float k){
 vec3 d=p-busPoint;
 float x=dot(d,vec3(.9155,0.,-.4023));
 float r=length(vec2(x,d.y));
 float a=atan(d.y,x);
 float arc=fract((a+powerSpin)*.159155+.5);
 float charge=smoothstep(3.19,5.08,startClock);
 float shine=smoothstep(4.23,4.97,startClock)*(1.-smoothstep(5.,5.58,startClock));
 vec3 aqua=vec3(.027,.83,1.34);
 vec3 cold=vec3(.005,.019,.024);
 if(k==18.){
  float power=smoothstep(arc-.02,arc+.02,charge);
  return cold+power*mix(vec3(2.78,.49,.041),aqua*2.32,smoothstep(4.52,4.9,startClock))*(.71+.29*cos(a*3.+powerSpin*4.));
 }
 if(k==20.)return cold+aqua*2.34*smoothstep(.41,.61,charge-d.y*1.7);
 float radius=.048+.042*charge;
 float rim=exp(-abs(r-radius)*320.);
 float lines=.5+.5*cos(558.*r+sin(a*18.)*.38-startClock*3.);
 float center=1.-smoothstep(.011,.027,r);
 float blades=.5+.5*cos(12.*a-64.*r-powerSpin);
 float rings=exp(-abs(r-.057)*530.)+exp(-abs(r-.033)*450.);
 float intensity=.014+3.04*rim+.065*lines+8.93*center+.23*rings+blades*.11+shine*(.09+4.*center);
 return cold+mix(aqua,vec3(.22,1.,1.31),center)*charge*intensity;
}
`;
