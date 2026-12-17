// ORRERY. The eclipse ring, iris, nacelles and four shoulder mounts have
// independent pivots. Geometry is baked once in local space for both views.
function buildOrrery(parent,material){
 const frame=new T.Group();frame.name='ORRERY';parent.add(frame);
 const grouped=(par=frame)=>{const g=new T.Group();par.add(g);return g};
 const hull=grouped(),corona=grouped(),arms=[],plates=[],pods=[],vanes=[],wheels=[];
 const pearl=0xe2e5df,bone=0xc6c8bc,edge=0x92a2ae,navy=0x293545,lacquer=0x131c2a,brass=0xa46b30,bronze=0x784225;
 const amber=0xffa324,rose=0xff1440,iris=0xae5aff,arctic=0x9ddfff;
 const coat=material(`
 uniform vec4 orreryGlow;
 uniform float orreryDusk;
 void main(){
  vec3 n=normalize(nrm),eye=normalize(cameraPosition-pos);
  vec3 light=normalize(vec3(-.64,.74,-.26)),ref=reflect(-eye,n);
  float rim=pow(1.-clamp(abs(dot(n,eye)),0.,1.),3.);
  vec3 env=mix(vec3(.036,.069,.12),vec3(.55,.73,.98),smoothstep(-.23,.41,ref.y));
  float metal=step(.5,code);
  vec3 c=base*(.29+.34*max(n.y,0.)+1.91*max(0.,dot(n,light))+.45*max(0.,dot(n,vec3(.6,.2,.45))));
  c+=env*mix(.06,.13,metal)+env*rim*.49;
  c+=vec3(1.,.79,.49)*pow(max(0.,dot(ref,light)),44.)*2.15;
  c+=vec3(1.,.57,.28)*pow(1.-abs(n.y),9.)*rim*.43;
  if(min(uvp.z,uvp.w)>.26){
   vec2 d=min(uvp.xy,1.-uvp.xy)*uvp.zw;
   float e=min(d.x,d.y),aa=max(.015,fwidth(e));
   c*=.61+.39*smoothstep(.0,.075+aa,e);
   float seam=1.-smoothstep(.005,.021+aa,abs(e-.126));
   c+=seam*vec3(.068,.083,.12);
   if(min(uvp.z,uvp.w)>1.65){
    c*=.44+.56*smoothstep(.065,.098+aa,length(d-.274));
    c+=.12*(1.-smoothstep(.016,.035+aa,abs(length(d-.274)-.128)));
   }
  }
  if(code<2.5)c=offshoreMetal(c,base,n,eye);
  if(code>2.5)c=base*(code<3.5?1.74:code<4.5?3.7:7.3)*(.92+.08*sin(tm*9.+pos.x*.28));
  if(code>6.5)c*=orreryGlow.w;
  if(orreryDusk>.5){
   float heat=max(0.,orreryDusk-1.);
   c=code>2.5?vec3(.145,.035,.012)+vec3(3.7,.61,.025)*heat:c*vec3(.45,.38,.34)+heat*rim*vec3(.88,.19,.012);
  }
  vec3 delta=pos-orreryGlow.xyz;
  c+=vec3(2.55,.46,.055)*exp(-dot(delta,delta)*.016)*max(0.,orreryGlow.w-1.);
  if(pulseContact.w>.001)c+=vec3(1.41,.36,.09)*pulseLight(pulseContact,pos,n,.059)*(.51+rim);
  if(burstLight.w>.001)c+=vec3(1.34,.31,.03)*pulseLight(burstLight,pos,n,.021);
  float depth=length(pos-cameraPosition);
  float fog=1.-exp(-.0016*max(0.,depth-36.));
  gl_FragColor=vec4(mix(c,offshoreFog(vec3(.16,.205,.295)),fog),1.);
 }`);
 const heat=new T.Vector4();coat.uniforms={...uniforms,orreryGlow:{value:heat},orreryDusk:{value:0}};
 const cinder=material('');
 cinder.fragmentShader=coat.fragmentShader;
 cinder.uniforms={...coat.uniforms,orreryDusk:{value:1}};
 const charred=material('');
 charred.fragmentShader=coat.fragmentShader;
 charred.uniforms={...coat.uniforms,orreryDusk:{value:1}};
 const batch=(name,dest,fn)=>{begin();fn();return finish(name,dest,coat)};
 const faceDisc=(x,y,z,r,d,c,k=1,n=36,b=r)=>bar([x,y,z-d*.5],[x,y,z+d*.5],r,c,k,n,b);
 function radial(n,fn,phase=0,quarter=-1){
  for(let i=quarter<0?0:n*quarter/4;i<(quarter<0?n:n*(quarter+1)/4);i++)local(0,0,0,0,0,i*tau/n+phase,()=>fn(i));
 }
 function strip(r,n,w,d,z,c,k=1,f=.985,quarter=-1){
  radial(n,()=>box(0,r,z,2*r*Math.tan(Math.PI/n)*f,w,d,c,k,true),0,quarter);
 }
 function pin(x,y,z,c=gold){
  faceDisc(x,y,z,.33,.38,black,1,8);
  faceDisc(x,y,z+.18,.19,.11,c,2,8);
 }
 const oldSeed=seed;
 // The central keel and the folded crown. Pipes are recessed beneath plating.
 const body=batch('Keel',hull,()=>{
  loft([navy,iron,lacquer,ink,navy,ink,lacquer,iron],[
   [-15.5,3.6,6,-3],[-10,13,11,-2],[-5,22,13,-1],[4,24,16,-2],[11,12,11,-4],[15,3.1,5,-4]],1);
  both(()=>{
   loft([pearl,bone,navy,edge,navy,ink,iron,edge],[
    [-18.5,1.1,1.8,2,3.5],[-8.1,5,7,2.3,6.8],[-2.3,4.4,7.3,2,9.5],[1.1,2.3,6,1.4,10]],0);
   beam([5,-14,5.35],[8.95,-4.5,6.4],.39,.38,amber,4);
   loft([bone,white2,navy,black,iron,edge,navy,ink],[
    [2,6.6,9,.45,9.7],[7,5.7,9.4,1,8.4],[12.4,4.8,5,-.7,5.6],[17.6,1,1.2,-4,4.3]]);
   beam([4,10.6,3.5],[13.4,15.8,-2],1.74,2.1,brass);
   beam([8,12.96,1.55],[17.1,19.3,-6],.83,.94,pearl);
   beam([11,15.1,-.5],[16.6,19.25,-5],.19,.25,amber,4);
   for(let j=0;j<7;j++){
    box(8.3+j*.39,-7.7+j,6.4,1.68,.57,.67,j%2?iron:navy);
    box(8.25+j*.39,-7.68+j,6.79,1.12,.12,.14,j%3?bronze:amber,j%3?1:4);
   }
   tube(7,-11.2,-4,2.45,4,navy,1,14,3.25);
   tube(7,-13.3,-4,1.73,.49,arctic,5);
  });
  loft([brass,bone,iron,navy,navy,navy,iron,pearl],[[7,5,5,3],[12,4.4,7,1.4],[20,1,2,-2]],1);
  box(0,10,5,.37,3.3,.42,amber,5);
  faceDisc(0,0,4.9,10.1,4.7,iron,1,40,8.9);
  faceDisc(0,0,7.24,8.6,1.18,black,1,48);
  strip(8.2,36,.43,.52,7.88,brass);
  strip(7.6,48,.15,.14,7.89,amber,3);
  faceDisc(0,0,8.28,6.7,.7,bronze,2);
  faceDisc(0,0,8.85,5.43,.52,ink,1);
  faceDisc(0,0,9.13,3.21,.28,amber,7,36,2.7);
  faceDisc(0,0,9.32,1.76,.12,white,5);
 });
 const spinner=batch('Central escapement',hull,()=>{
  radial(12,j=>{
   shell(0,5.6,8.62,2.35,1.97,.87,j%3?iron:brass,1,.15);
   box(0,5.8,9.1,1.39,.3,.16,amber,4);
   box(0,4.48,9.17,.29,1.06,.25,amber,3);
  });
  strip(3.68,36,.27,.42,9.06,amber,4);
 });
 for(let j=0;j<6;j++){
  const pivot=grouped(hull);pivot.rotation.z=j*tau/6;
  const plate=batch('Aperture '+j,pivot,()=>{
   loft([j%2?bone:pearl,edge,navy,iron,ink,navy,brass,navy],[
    [.85,.97,1.1,10,-.16],[3.87,3.82,1.8,10,0],[5.4,5.05,2,9.94,0],[7.14,6.6,1.08,9.5,0]]);
   box(0,5.36,11.04,2.9,.52,.11,navy);
   box(0,5.4,11.14,1.8,.18,.09,amber,4);
   for(const x of [-1,1])pin(x,4.37,10.99);
  });
  plates.push(plate);
 }
 // A raised orbital rim reads through the hull at any height.
 corona.position.set(0,5,-6.77);
 const bearing=grouped(corona),ribs=[];
 for(let q=0;q<4;q++)ribs.push(batch('Inner orbit '+q,bearing,()=>{
  strip(20.7,72,.65,.9,0,navy,1,.985,q);
  strip(20.1,72,.23,.35,.03,amber,4,.985,q);
  strip(22.2,72,.46,.51,.38,brass,2,.985,q);
  radial(36,j=>{
   box(0,21.9,0,.24,3.6,.54,steel);
   box(0,20.6,.62,.56,.6,.43,amber,j%4?1:4);
   if(!(j%3))beam([0,13,-3.1],[0,22.4,.2],.49,.93,lacquer);
  },0,q);
 }));
 for(let j=0;j<8;j++){
  const pivot=grouped(corona);pivot.rotation.z=tau*(j+.5)/8;
  const slice=batch('Zenith arc '+j,pivot,()=>{
   for(let i=-2;i<=2;i++)local(0,0,0,0,0,i*tau/40,()=>{
    box(0,24,0,3.62,3.61,3.4,lacquer,1,true);
    shell(0,24.2,1.97,3.48,2.93,1.93,i===0?brass:pearl,0,.27);
    box(0,22.73,2.26,3.24,.41,.83,iron);
    box(0,22.64,2.7,2.92,.127,.12,amber,4);
    box(0,26,0,3.8,.55,1.9,navy,1);
    box(0,26.4,0,2.76,.2,.72,amber,i===0?5:3);
    if(!i){
     loft([bone,edge,iron,ink,navy,iron,navy,brass],[[24.2,2.37,2,2.4],[27.4,2.06,3,1.7],[30.28,.54,.62,.3]]);
     box(0,25,3.74,.41,2.36,.2,amber,4);
    }else{
     box(0,24.38,3,1.6,.225,.18,navy);
     for(const x of [-1,1])pin(x,23.72,2.97);
    }
   });
  });
  vanes.push(slice);
 }
 seed=oldSeed;

 for(const [i,s] of [-1,1].entries()){
  const accent=i?iris:rose,mark=i?0x503584:0x981531;
  const joint=grouped(hull);
  arms.push(joint);
  joint.position.set(8.5*s,0,0);
  batch('Wing yoke '+i,joint,()=>side(s,()=>{
   for(const j of [-1,1]){
    bar([0,j*3.25,0],[16,j*2.7,-1],1.42,ink);
    bar([3,j*3.31,.93],[14,j*3.02,.3],.67,steel);
    beam([3,j*3.1,2],[12,j*2.86,1.6],.21,.42,accent,3);
   }
   shell(6.1,.82,0,10.2,6.75,5.9,navy,1,.45);
   loft([pearl,edge,iron,navy,iron,steel,iron,edge],[[0,9.7,7,.2,6],[5.5,14.5,8,.5,7.4],[8.83,5.6,6,-2,7.5]]);
   for(let j=0;j<4;j++)box(2.6+j*1.66,3.83,4.55,1.05,.58,.44,bronze);
   for(let j=0;j<3;j++)bar([5,j-2,3.33],[17,j-2,1.26],.24,j===1?brass:iron);
   faceDisc(13,0,0,4.52,7,black,1,16);
   faceDisc(13,0,3.7,3.54,.68,brass);
   faceDisc(13,0,4.1,2.69,.33,lacquer);
  }));
  const node=grouped(parent);pods.push(node);
  batch(orreryNames[i],node,()=>{
   faceDisc(0,0,-8,8.42,10.2,iron,1,24,9.1);
   faceDisc(0,0,-3,8.6,1.12,brass,2);
   faceDisc(0,0,-2.06,7.37,1.55,black,1,36);
   faceDisc(0,0,-1.2,5.54,.87,mark,1,36);
   faceDisc(0,0,-.82,4.72,.72,lacquer,1,32);
   faceDisc(0,0,-.21,2.75,.91,accent,4,36,2.31);
   faceDisc(0,0,.27,1.78,.16,white,5);
   strip(3.56,32,.23,.18,-.27,accent,5);
   strip(8.09,40,.36,.52,-2.18,accent,3);
   radial(6,j=>{
    loft([pearl,bone,edge,navy,ink,iron,navy,edge],[
      [7.66,5.47,5,-4.26],[8.55,6.07,11.78,-5.87],[10.19,4.47,9,-6.57],[10.62,3.55,7.68,-7.4]]);
    box(0,9.04,-.38,2.19,.61,.38,mark);
    box(0,9.04,-.11,1.82,.17,.31,accent,4);
    for(const x of [-2,2])pin(x,8.76,-.33,brass);
   },Math.PI/6);
   side(s,()=>{
    for(let j=0;j<3;j++)local(6+j*2.7,1-j*3.37,-6,0,0,-.57-j*.15,()=>{
     const length=19-j*3;
     loft([j===1?mark:pearl,edge,navy,ink,iron,iron,navy,brass],[
      [-2,7,8,0],[7,6.2,7.6,0],[length-2,3.3,4,-5,1],[length+2,.95,1.44,-8,1]]);
     beam([-1.64,3,3.94],[0,length-3,-2.17],.42,.48,accent,3);
     for(let k=0;k<5;k++)box(.78,2.5+.84*k,4-.04*k,2.1,.36,.47,navy);
    });
    loft([pearl,bone,navy,navy,black,iron,edge,navy],[[-16.3,.9,2,-3,8],[-9.4,4.5,7,-6,6.3],[-5.6,6.75,9,-6,6]]);
    tube(4,-9.35,-7.1,2.84,3.5,iron,1,16,3.92);
    tube(4,-11.03,-7.1,2.1,.67,arctic,4,16);
   });
  });
  wheels.push(batch('Inductor',node,()=>radial(12,j=>{
   shell(0,5.98,-.69,2.22,2.85,1.5,j%3?iron:brass,1,.23);
   box(0,5.68,.16,1.06,1.23,.25,accent,4);
   box(0,4.54,.07,.34,1.88,.24,accent,3);
  })));
 }
 function poseParts(h,t,drop,open,sea,sky){
  const cut=orreryCut(h);
  hull.position.y=sky?keelInFlight(h,drop)-h.y:cut?sinkingKeel(h,drop,sea)-h.y:-Math.min(h.y-3,drop*drop*5);
  const tip=cut?Math.min(drop,keelImpact)+.33*gaitEase((drop-keelImpact)/.7):drop;
  hull.rotation.z=-h.lean*.078+tip*.21;
  hull.rotation.x=-.16*tip-(cut?.73*gaitEase((drop-keelImpact)/.7):0);
  const size=sky?1-gaitEase((drop-2.05)/1.12):1;
  hull.scale.setScalar(size);
  hull.visible=sky?size>0:cut?(!sea||drop<keelImpact+keelDive):drop<1.62;
  for(let i=0;i<2;i++)if(h.fallen[i])arms[i].rotation.z=(i?-.98:.98)*gaitEase((t-h.fallen[i].birth)/1.35);
  for(const [i,plate] of plates.entries()){
   plate.position.set(0,open*5.86,open*1.3);
   plate.rotation.x=.59*open;
  }
  corona.rotation.set(-.114+.142*Math.sin(t*.49),.216*Math.sin(t*.55),t*.093+open*.71+drop*.68);
  corona.position.y=5-8.1*open-4*drop;
  spinner.rotation.z=-t*1.03-open*Math.max(0,t-h.opened);bearing.rotation.z=-.34*t;
  bearing.visible=cut||drop<1.49;
  for(const [j,o] of vanes.entries()){
   const age=cut?0:Math.max(0,drop-.29-(j%4)*.135);
   o.rotation.y=.17*open+age*(j%2?1.2:-1.6);
   o.rotation.x=age*.7;
   o.position.y=age*9;
   o.position.z=age*(j%2?9:-12);
   if(!cut)o.visible=age<1.55;
   o.scale.setScalar(1-gaitEase((age-1.16)/.39));
  }
 }
 const scatter=orrerySalvage(frame,coat,charred,[
  {items:plates,when:[.13,.24,.17,.34,.19,.29]},
  {items:vanes,when:[.44,.72,.94,.61,.82,.53,1.07,.67]},
  {items:ribs,when:[.93,1.21,.88,1.12]},
  {items:[...arms.map(a=>a.children[0]),spinner],when:[1.415,1.55,1.53]}
 ],(h,drop,sea,sky)=>poseParts(h,h.finish+drop,drop,gaitEase((h.finish+drop-h.opened)/1.22),sea,sky));
 const sync=p=>{
  const h=p.titan;frame.visible=!!h;
  if(!h){for(const o of pods)o.visible=false;return}
  const t=p.time+(p.mission.brief?h.show||0:0),w=p.duel.warning;
  const drop=h.finish<0?0:t-h.finish,open=gaitEase((p.time-h.opened)/1.22)*+(h.broken===2);
  const focus=w?.id??p.focus,glow=focus>=0?p.duel.pilots[focus]:h;
  const energy=w?gaitSat((t-w.birth)/w.duration):0;
  heat.set(glow.x-p.x,glow.y,glow.z-p.z,1+energy*2.1);
  frame.position.set(h.x,h.y,h.z);frame.rotation.y=h.yaw;
  scatter(p,drop);
  poseParts(h,t,drop,open,p.sea,p.sky);
  const cut=orreryCut(h);
  body.material=cut&&drop>=keelImpact?charred:coat;
  charred.uniforms.orreryDusk.value=1+Math.max(.11,Math.exp(-1.1*drop)+.9*Math.exp(-2.1*Math.abs(drop-keelImpact)));
  for(const [i,o] of pods.entries()){
   const r=p.duel.pilots[i],f=h.fallen[i],s=i?1:-1;
   // SOL and LUNA detach before the final breakup and have independent
   // world-space paths. Retain the deck pose, but let them roll under at sea.
   const plunge=p.sea&&f&&f.air!=null?Math.max(0,t-f.birth-f.air):0;
   o.visible=p.sky&&f?t-f.birth<2.48:plunge<1.65;
   if(!o.visible)continue;
   for(const mesh of o.children)mesh.material=f&&t-f.birth>.16?cinder:coat;
   const age=p.sky&&f?p.time-f.birth:f?Math.min(p.time-f.birth,f.air??0)-Math.expm1(-3*plunge)/3:0;
   const q=f?fallingPod(f,age):r;
   const a=f?gaitEase((t-f.birth)/1.35):0;
   const y=p.sky?q.y:p.sea&&f?q.y-16*waterPlunge(plunge/1.65):Math.max(8.5,q.y);
   o.position.set(q.x,y,q.z);
   o.rotation.set(-age*.84,f?f.yaw+age*.23*s:h.yaw,-s*(age*1.32+.071*Math.sin(t*1.4+i)),'YXZ');
   o.scale.setScalar((f?.97-.34*a:1)*(p.sky&&f?1-gaitEase((age-1.6)/.88):1));
   wheels[i].rotation.z=s*(f?f.birth*1.4+age*.86:t*1.4+energy*1.25);
   arms[i].rotation.z=s*(f?-.98*a:Math.atan2(r.y-h.y,18));
  }
 };
 return {frame,sync};
}

// The line to the centre of mass supplies most of the bearing. A socket
// contributes only a fraction of the pan, even across a broken wing.
function eclipseCamera(p){
 const h=p.titan,t=p.time,aspect=cam.aspect;
 const tall=gaitEase((1.25-aspect)/.72),menu=p.mission.brief;
 const prev=cam.position.clone(),orient=cam.quaternion.clone(),fov=cam.fov;
 const end=h.finish<0?0:gaitEase((t-h.finish)/1.55);
 const intro=menu?1:cockpit.motion?1-gaitEase(t/1.17):0;
 const active=p.mission.result?1:Math.max(intro,gaitEase(p.lockMix));
 if(!active)return;
 const main=V(h.x-p.x,h.y,h.z-p.z);
 const l=Math.hypot(main.x,main.z);
 const near=gaitEase((92-l)/74);
 const hold=1-gaitEase((t-h.finish)/.46)*+(h.finish>=0);
 const yaw=h.gaze+.31*hold*arcDelta(p.camYaw-h.gaze);
 const forward=V(Math.sin(yaw),0,Math.cos(yaw)),right=V(-forward.z,0,forward.x);
 const base=28.2+near*11+end*9+3*gaitSat(p.v/72);
 const fall=1-gaitEase((t-1)/1.8);
 const height=12.48+.71*p.y+2.62*near+3*end-3*fall;
 const from=forward.clone().multiplyScalar(-base).addScaledVector(right,(11.86+near*.9)*(1-.43*tall));
 from.y=height;
 const aim=main.clone().addScaledVector(right,-(12-7*near)*(1-tall));
 const focus=p.duel.pilots[p.focus];
 if(focus)aim.y+=(focus.y-main.y)*.29;
 aim.y-=4.1-3.4*near+end*7;
 aim.y+=.16*p.y;
 if(intro){
  const close=aspect<1.02,span=close?99:Math.max(168,aspect*85);
  const w=span/(2*aspect*Math.tan(.314));
  const angle=-.245-.09*Math.sin((h.show||0)*.22)-.13*(1-intro);
  const dir=V(Math.sin(angle),-.12,Math.cos(angle)).normalize();
  const center=main.clone().add(V(0,3.5,0));
  const shift=close?V(0,-.18*span/aspect,0):V(-.155*span*Math.cos(angle),0,.155*span*Math.sin(angle));
  // In portrait, compose the subject high by moving the look point only.
  // Translating the eye by the same amount would put it below the deck.
  const eye=center.clone().addScaledVector(dir,w).add(shift);
  eye.y=Math.max(12,eye.y);
  from.lerp(eye,intro);
  aim.lerp(center.add(shift),intro);
 }
 cam.position.copy(from);cam.lookAt(aim);
 const quake=Math.max(0,1-(t-h.lastWave)*2.2);
 const shock=gaitSat(1-(t-p.arena.lastBlast)*2.15);
 if(cockpit.motion){
  const shake=(orreryCut(h)?.003:.012)*shock+.007*quake;
  if(orreryCut(h)){
   const a=t-h.finish,u=a-keelImpact;
   const kick=(s,w)=>s<0?0:Math.sin(21*s)*Math.exp(-s*w);
   const jolt=.43*kick(a,6.1)+kick(u,4.35)+.18*kick(u-.56,7);
   cam.translateZ(2.4*jolt);
   cam.rotateX(.027*jolt);
   cam.rotateZ(-.013*jolt);
  }
  cam.rotateZ(-.026*p.bank+.64*shake*Math.cos(31*t));
  cam.rotateX(shake*Math.sin(59*t)-.006*Math.cos(t*33)*Math.exp(-14*(t-p.combat.accent)));
 }
 const wide=Math.max(46.3+12.8*near+2.1*gaitSat(p.v/66),2*Math.atan((43-20*near)/(aspect*(l+base)))*180/Math.PI);
 cam.fov=Math.min(85,wide+end*(orreryCut(h)?7:3))*(1-intro)+35.98*intro;
 cam.position.lerp(prev,1-active);cam.quaternion.slerp(orient,1-active);
 cam.fov+=(fov-cam.fov)*(1-active);uniforms.shotFocus.value=base;
}


// Depth-tested ribbons, arcs and annuli. Warnings and the radii of the moving
// fronts sample the exact points used by the contact tests at this tick.
function orreryFX(p,add,fx){
 const t=p.time,h=p.titan,w=p.duel.warning;
 if(p.mission.brief)return;
 const gain=fx?1:.54,warm=[4.8,1.12,.07],rose=[5.7,.038,.11],violet=[2.36,.26,5.72],sky=[.27,1.97,4.82];
 const basis=(c,angle,r,forward=0)=>{
  const x=r*Math.cos(angle),y=r*Math.sin(angle);
  return {x:c.x+x*Math.cos(h.yaw)+forward*Math.sin(h.yaw),y:c.y+y,z:c.z-x*Math.sin(h.yaw)+forward*Math.cos(h.yaw)};
 };
 const ring=(q,r,k,color,level)=>add(q,{...q,y:q.y+1},r/.83,50+k,color,level);
 if(h.finish<0){
  for(const i of [0,1,2]){
   if(p.arena.units[i].dead)continue;
   const c=basis(dronePoint(p,i),0,0,.8),tint=i===0?rose:i===1?violet:warm;
   const active=w?.id===i,charge=active?gaitSat((t-w.birth)/w.duration):0;
   if(i<2||h.broken===2){
    add(c,c,5.5+7.6*charge,1,tint,.42+charge*.52);
    if(!active){
     add(c,c,4.57,2+3*Math.sin(t*.74),tint,.42*gain);
    }
   }
   if(i===2){
    const g=orreryWorld(h,{x:0,y:-h.y+.51,z:0});
    for(const s of [-1,1]){
     const j=orreryWorld(h,{x:s*7,y:-13.75,z:-4});
     const trail={...j,y:Math.max(.7,j.y-10-2*Math.sin(23*t+s))};
     add(trail,j,2.69,0,sky,.52*gain);
     add(j,j,3,1,sky,.61*gain);
    }
    if(w?.kind==='quake'){
     const u=charge;
     ring(g,6+19*(1-u),u,warm,.59+u*.8);
     ring(g,12+18*(1-u),u,warm,.47);
     add(g,c,2+3*u,-2-u*8,warm,.21+.42*u);
    }
   }
   if(active){
    const u=charge,col=w.cut?[.22,1.4,2.44]:tint;
    for(let j=0;j<16;j++){
     const f=(j*.139+t*.88)%1,angle=j*2.4+1.2*t;
     const a=basis(c,angle,12*(1-f)+1,2*f),b=basis(c,angle+.12,10*(1-f),2*f);
     add(a,b,.21,0,col,.57*gain);
    }
    add(c,c,12-6*u,3+u*7,col,gain*.58);
    if(w.kind==='ray'){
     const q=w.aim||cockpitCenter(p);
     const a=5.73*(1-u);
     for(const side of [-1,1]){
      const b=basis(c,Math.PI*.21,side*a);
      add(b,q,.113+u*.21,-.5,col,w.cut?.26:.64);
     }
    }
   }
  }
 }
 for(const v of h.waves){
  const age=t-v.birth,r=age*v.speed,fade=1-gaitEase((age-2.75)/.77);
  ring(v,r,age,warm,fade*1.4);
  if(r>5)ring({...v,y:1.4},r-2,age,rose,fade*.53);
  for(let j=0;j<64;j++){
   const angle=j*tau/64,phase=2.5*j+age*13;
   const x=Math.cos(angle),z=Math.sin(angle);
   const q={x:v.x+x*r,y:.42,z:v.z+z*r};
   const top={x:q.x-1.26*x,y:1.96+1.64*Math.sin(phase),z:q.z-1.26*z};
   add(q,top,.82,0,warm,fade*gain*.53);
  }
 }
 for(const b of h.rays){
  const a=t-b.birth,k=(1-gaitEase((a-.16)/.59))*gain;
  add(b.from,b.to,1.35,-3-a*9,violet,1.04*k);
  add(b.from,b.to,3.94,-.5,violet,.28*k);
  add(b.from,b.from,12,1,violet,.81*k);
  add(b.to,b.to,9,1,violet,.68*k);
  add(b.from,b.to,5+21*a,40+a,violet,Math.max(0,1-a*2.38)*k);
 }
 for(const f of h.fallen){
  if(!f)continue;
  const age=t-f.birth;
  if(age>f.air+.46)continue;
  const q=fallingPod(f,Math.min(f.air,age));
  for(let j=0;j<13;j++){
   const u=Math.max(0,age-j*.038);
   if(u>f.air||u<=0)continue;
   const a=fallingPod(f,u),b=fallingPod(f,Math.max(0,u-.04));
   add(a,b,4.6-j*.3,-.5,warm,gain*(1-j/13)*.27);
  }
  add(q,q,6,1,warm,age<f.air?.63:.18);
 }
 if(h.finish>=0){
  const a=t-h.finish;
  for(let j=0;j<7;j++){
   const q=orreryWorld(h,{x:Math.sin(j*4.6)*6,y:4-j-a*3,z:5}),g=a-.11*j;
   if(g>0&&g<.81){
    const b=orreryWorld(h,{x:Math.sin(j*4.6)*61,y:17+28*Math.sin(j*1.7),z:-15+22*Math.cos(j*8)});
    add(q,b,1.28,-2-g*11,warm,gain*.71*Math.sin(g*3.85));
   }
  }
  const u=a-1.51;
  if(u>=0&&u<2.3){
   const center={x:h.x,y:2,z:h.z};
   ring(center,3+u*77,u,warm,gain*(1-gaitEase(u/2)));
   add(center,{...center,y:120},9+u*6,-2-u*11,warm,gain*(orreryCut(h)?.57:.78)*(1-gaitEase(u/1.25)));
  }
 }
}
