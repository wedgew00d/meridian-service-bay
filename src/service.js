// MERIDIAN 0.9 — all channels sampled at absolute time for scrubbing and split views.
const cycleAt=t=>((t+3)%18+18)%18;
function duty(t,a,b){const x=Math.min(1,Math.max(0,(t-a)/(b-a)));return x*x*(3-2*x)}
function windowAt(t,a,b,c,d){return duty(t,a,b)*(1-duty(t,c,d))}
function arcAt(u){
 const burst=windowAt(u,2,2.15,5.49,5.71);
 return burst*(.22+.78*duty(Math.sin(7.3*u)+.43*Math.cos(17.2*u),-.98,-.22))*(.92+.08*Math.sin(38*u));
}
const lab={active:false};
function makeService(){
 const M=()=>new T.Matrix4(),I=M(),up=V(0,1,0);
 const fx=new T.Group(),tools=new T.Group();
 scene.add(tools);tools.add(fx);
 const cfg={ops:1,servo:1,toolsOn:1,arcGain:1,purgeGain:1,
   arcTip:V(),scanTip:V(),scanAxis:V(),ventOrigin:V(),ventAxis:V(),workPulse:0,scanPulse:0,servoActive:0,gasPulse:0,smokePulse:0};
 for(const [k,value] of Object.entries(cfg))uniforms[k]={value};
 const serviceField=uniforms.shellField.value;
 let flightField,slimField;
 const U=uniforms,originals=[],links=[],axes={},inverse={},pose={};
 model.root.traverse(m=>{if(m.geometry?.userData.ranges?.length)originals.push(m)});
 // Draw ranges share the original vertex buffers and their part-space texel coordinates.
 for(const m of originals){
   const g=m.geometry,rs=g.userData.ranges;
   m.userData.legBatch=/^(thigh|shin|shoe)/.test(rs[0].key);
   for(let i=0;i<rs.length;i++){
    const {key,start,basis}=rs[i],piece=new T.BufferGeometry();
    axes[key]=basis;inverse[key]=basis.clone().invert();
    for(const [k,a] of Object.entries(g.attributes))piece.setAttribute(k,a);
    piece.setIndex(g.index);piece.setDrawRange(start,(rs[i+1]?.start??g.index.count)-start);
    piece.boundingSphere=g.boundingSphere;
    const link=new T.Mesh(piece,m.material);
    link.name=key;link.userData.poseLink=true;link.userData.legBatch=m.userData.legBatch;link.frustumCulled=false;link.layers.enable(1);
    link.matrixAutoUpdate=false;link.visible=false;m.parent.add(link);links.push(link);
   }
 }
 function swivel(parent,point,s,x,y,z){
   const [a,b,c]=point;
   return parent.clone().multiply(M().makeTranslation(s*a,b,c))
     .multiply(M().makeRotationFromEuler(new T.Euler(x,y,z,'YXZ')))
     .multiply(M().makeTranslation(-s*a,-b,-c));
 }
 function animateUnit(t,u,live){
   const a=powerRig.phase;
   const east=a?0:windowAt(u,.1,1.95,5.95,8.95),west=a?0:windowAt(u,7.7,10.3,14.5,17.9);
   const dip=east+west,side=east-west,breath=a?a.rise*Math.sin(t*1.06):Math.sin(t*1.06);
   const cycle=a?a.clutch:windowAt(u,6.15,8.46,9.24,11.4);
   const body=pose.trunk=swivel(I,[0,6.87,-.1],1,.023*dip+.009*breath,.066*side,-.024*side);
   body.elements[13]=-.021-.024*dip+.015*breath;
   if(a){
    pose.trunk=body.copy(swivel(I,[0,6.87,-.1],1,.058*(1-a.rise)-.014*a.settle,-.045*a.rise,.009*a.clutch));
    body.elements[13]=-.071+.067*a.rise+.022*a.settle;
   }
   model.head.position.set(0,10.763,.147);
   if(live){
    model.head.position.applyMatrix4(body);
    model.head.rotation.set(.052+.157*dip+.031*Math.sin(t*1.72),.324*side-.094+.078*Math.cos(t*.85),-.043*side,'XYZ');
    if(a)model.head.rotation.set(a.pitch,a.yaw,.021*a.sweep,'YXZ');
    model.head.quaternion.premultiply(new T.Quaternion().setFromRotationMatrix(body));
   }
   for(const s of [-1,1]){
    const active=a ? .836*(1-a.rise) : s>0?east:west,load=a?cycle*(s>0?1:.68):s>0?cycle:.21*cycle;
    const arm=pose['vent'+s]=pose['arm'+s]=swivel(body,shoulderA,s,-.058*active-.081*load+.014*Math.sin(t*1.05-.51),s*(.032*active+.062*load),s*(.071*active+.044*load));
    const fore=pose['fore'+s]=pose['socket'+s]=swivel(arm,elbowA,s,-.051*active-.225*load+.014*Math.cos(t*.86),-.095*s*load,.019*s*active);
    const hand=pose['hand'+s]=swivel(fore,wristA,s,.068*load-.033*active,-.21*s*load,.115*s*load+.017*s*Math.cos(t*1.05-.89));
    for(let j=0;j<4;j++){
     let parent=hand;
     for(let k=0;k<3;k++){
      const id='digit'+s+'_'+j+'_'+k,lag=.084*j+.069*k;
      const test=s>0?windowAt(u-lag,6.44,7.33,7.57,8.41)-.89*windowAt(u-lag,8.46,9.03,9.44,10.6):
                        .67*windowAt(u-lag,14.43,15.24,15.74,16.91);
      const f=a?(.14+1.15*windowAt(a.t-lag,5.47,6.21,6.71,7.94)-.34*windowAt(a.t-lag,7.94,8.59,8.78,9.57)):test+.048*Math.sin(t*1.26-lag*3.4);
      parent=pose[id]=parent.clone().multiply(axes[id]).multiply(M().makeRotationZ(-f*[.29,.398,.308][k])).multiply(inverse[id]);
     }
    }
   }
   if(lab.active)lab.apply(lab.frame,pose,axes,model);
   else pose.pelvis=body;
   const flying=!!(lab.pilot?.field&&cockpit.sculpt),bare=fitting.active&&fitting.bare;
   const slim=flying&&lab.rig.profile.slim,skin=slim?slimSkin:flightSkin;
   U.strip.value=+(bare||revision==='frame');
   U.shellField.value=slim?(slimField??=proximity(model,slimSkin)):
     flying?(flightField??=proximity(model,flightSkin)):serviceField;
   flightSkin.root.visible=flying&&!slim&&!bare;slimSkin.root.visible=!!slim;
   if(flying)model.head.position.add(V(0,slim?.257:.24,slim?.148:.085).applyQuaternion(model.head.quaternion));
   model.head.scale.set(slim?.742:flying?.819:.901,slim?.818:flying?.926:1,slim?.81:flying?.865:.933);
   if(flying){
    skin.root.rotation.y=model.root.rotation.y;
    for(const part of skin.pieces){
     part.visible=!bare||!!part.userData.structure;
     part.matrix.copy(pose[part.name]);part.matrixWorldNeedsUpdate=true;
    }
   }
   for(const m of originals)m.visible=!live||(!lab.active&&m.userData.legBatch);
   for(const m of links){
    m.visible=live&&(lab.active||!m.userData.legBatch);
    if(m.parent===model.skins&&(bare||flying&&skin.replace(m.name)))m.visible=false;
    if(slim&&m.parent===model.root&&slimCoreLink(m.name))m.visible=false;
    if(m.visible){
     m.matrix.copy(pose[m.name]);
     if(flying&&m.name==='trunk')m.matrix.scale(V(.914,1,.967));
     m.matrixWorldNeedsUpdate=true;
    }
   }
   U.servoActive.value=Number(live);
   return cycle;
 }
 const ignition=powerAssembly();
 const rigs=arms.map(({s,gondola})=>precisionRig(s,gondola,tools));
 const shower=serviceParticles(fx);
 const info={};
 function update(t){
  const u=cycleAt(t),active=!lab.active&&!!U.ops.value&&revision!=='old',live=lab.active||(active&&!!U.servo.value);
  const move=animateUnit(t,u,live);
  tools.visible=active&&!!U.toolsOn.value&&!!(works.mask&4)&&revision==='full';
  ignition(pose.trunk);
  const a=powerRig.phase;
  const task=tools.visible&&!a?1:0;
  const arc=U.workPulse.value=task*U.arcGain.value*arcAt(u);
  const scan=U.scanPulse.value=task*U.arcGain.value*windowAt(u,10.14,10.5,14.1,14.45);
  const east=a?a.t<12:u<11;
  const ventTime=a?a.t-(east?7.88:14.02):u-(east?5.78:14.41);
  U.ventAge.value=ventTime;
  const vent=U.gasPulse.value=a?a.purge:active?U.purgeGain.value*windowAt(ventTime,0,.24,1.21,3.56):0;
  U.smokePulse.value=task*U.purgeGain.value*windowAt(u,2.13,2.95,5.73,7.09);
  model.root.updateWorldMatrix(true,false);
  const world=model.root.matrixWorld,grille=east?'vent1':'vent-1';
  const outlet=world.clone().multiply(live?pose[grille]:I).multiply(axes[grille]);
  cfg.ventOrigin.setFromMatrixPosition(outlet);
  cfg.ventAxis.set(.09,.59,1).transformDirection(outlet);
  for(const rig of rigs){
   const s=rig.s,isArc=s===1,name='socket'+s;
   const socket=world.clone().multiply(live?pose[name]:I).multiply(axes[name]);
   const normal=V(0,0,1).transformDirection(socket);
   const along=V(0,1,0).transformDirection(socket);
   const across=V(1,0,0).transformDirection(socket);
   const reach=a?1-duty(a.t,.16,2.5):isArc?windowAt(u,.12,1.84,5.85,7.82):windowAt(u,8,9.98,14.52,16.73);
   const track=a?0:isArc?-.32+.99*duty(u,1.79,5.96):.24-.66*Math.cos(tau*duty(u,10.02,14.59));
   const p=isArc?cfg.arcTip:cfg.scanTip;
   p.set(isArc?-.158:0,track,.064).applyMatrix4(socket);
   if(!isArc)cfg.scanAxis.copy(along);
   const base=rig.mount(),tip=p.clone().addScaledVector(normal,isArc?.016:.83);
   // Ease into the working surface along its normal before slewing back.
   const stow=base.clone().add(V(-s*.88,.31,.98));
   tip.addScaledVector(normal,(1-duty(reach,.66,1))*.63).lerp(stow,1-duty(reach,0,.77));
   const axis=normal.clone().lerp(V(s*.53,.32,-.79),1-reach).normalize();
   rig.solve(base,tip,axis);
   if(isArc)shower.work(t,u,normal,across,arc,task*U.arcGain.value);
   else shower.scan(tip,across,scan);
   info[isArc?'east':'west']={target:p.toArray(),tip:tip.toArray(),gap:p.distanceTo(tip),reach};
  }
  Object.assign(info,{active,live,task,u,move,arc,scan,vent,ventTime,head:model.head.position.toArray(),palm:V(...wristA).applyMatrix4(live?pose.hand1:I).toArray()});
 }
 function rigTest(){
  const fixed=model.root.getObjectByName('load frame'),plates=model.skins.getObjectByName('hip, tibia and toe shells');
  const assembled=links.reduce((n,m)=>n+m.geometry.drawRange.count,0);
  const whole=originals.reduce((n,m)=>n+m.geometry.index.count,0);
  const hingeError=(p,a,b)=>V(...p).applyMatrix4(a).distanceTo(V(...p).applyMatrix4(b));
  let error=0;
  for(const s of [-1,1]){
   for(const [p,a,b] of [[shoulderA,'arm'+s,'trunk'],[elbowA,'fore'+s,'arm'+s],[wristA,'hand'+s,'fore'+s]]){
    error=Math.max(error,hingeError([p[0]*s,p[1],p[2]],pose[a],pose[b]));
   }
   if(lab.active){
    for(const [p,a,b] of [[hipL,'pelvis','thigh'+s],[kneeL,'thigh'+s,'shin'+s],[ankleL,'shin'+s,'shoe'+s]]){
     error=Math.max(error,hingeError([p[0]*s,p[1],p[2]],pose[a],pose[b]));
    }
   }
   for(let j=0;j<4;j++)for(let k=0;k<3;k++){
    const name='digit'+s+'_'+j+'_',p=V().setFromMatrixPosition(axes[name+k]);
    error=Math.max(error,hingeError(p.toArray(),pose[name+k],pose[k?name+(k-1):'hand'+s]));
   }
  }
  return {error,assembled,whole,fixed:[fixed,plates].every(m=>m.visible&&m.matrix.equals(I))};
 }
 return {fx,info,update,rigTest,links,axes};
}
// Telescopic twin rails on a two-link gimbal. Endpoints are solved in bay space.
function precisionRig(s,gondola,root){
 const lampTint=s>0?lamp:led;
 const mesh=(name,build)=>{begin();build();return finish(name,root)};
 const base=mesh('pedestal',()=>{
   tube(0,-.73,0,.115,1.43,steel);tube(0,-1.35,0,.24,.16,black);
   tube(0,-.74,0,.149,.56,ochre);tube(0,-.09,0,.27,.22,iron);
   tube(0,.031,0,.217,.023,lampTint,4);
 });
 function bearing(){
  return mesh('servo bearing',()=>{
   for(const [r,d,c,k] of [[.216,.355,ink,1],[.18,.392,steel,2],[.149,.405,iron,1],[.104,.424,ochre,0],[.053,.44,ink,1]])
    bar([0,0,-d*.5],[0,0,d*.5],r,c,k,16);
   for(let i=0;i<6;i++){
    let x=.147*Math.sin(i*tau/6),y=.147*Math.cos(i*tau/6);
    bar([x,y,-.212],[x,y,.212],.013,white2,2,6);
   }
  })
 }
 function rail(){
  return mesh('traversing slide',()=>{
   box(0,.33,0,.217,.54,.26,iron,1);
   box(-.02,.324,0,.21,.353,.292,white2,0);
   for(const a of [-1,1]){
    tube(.012,.669,.082*a,.054,.571,steel,2);
    tube(.012,.605,.082*a,.075,.118,ink,1);
    tube(.012,.802,.082*a,.058,.021,ochre);
    box(.004,.39,a*.153,.171,.047,.015,ochre,10);
    for(let j=0;j<4;j++)box(-.023,.215+.031*j,.151*a,.112,.011,.024,ink);
   }
   tube(.142,.548,0,.036,.794,black);
   box(0,.89,0,.184,.109,.311,iron,1);
   for(let i=0;i<2;i++)cable([[-.04,.02,.07*i],[-.235,.21,.11*i],[-.244,.525,.102*i],[-.14,.8,.092*i],[0,.97,.07*i]],.021,i?ochre:black);
  })
 }
 const first=rail(),second=rail(),elbow=bearing(),wrist=bearing();
 const chuck=mesh('inspection head',()=>{
  for(const [y,r,h,c,k] of [[.132,.049,.265,steel,2],[.189,.087,.149,ink,1],[.257,.099,.084,ochre,2],
    [.311,.107,.026,lampTint,5],[.446,.127,.225,iron,1],[.572,.087,.21,steel,2]])tube(0,y,0,r,h,c,k,16);
  for(let i=0;i<4;i++)tube(0,.335+.049*i,0,.143,.028,black);
  if(s<0){box(0,.115,0,.38,.16,.22,iron,1);box(0,.022,0,.3,.029,.096,led,5)}
  else tube(0,.039,0,.032,.077,0xc9834f,2,16);
 });
 function connect(mesh,a,b){
  const d=b.clone().sub(a);mesh.position.copy(a);
  mesh.scale.y=d.length();mesh.quaternion.setFromUnitVectors(V(0,1,0),d.normalize())
 }
 function solve(a,tip,normal){
   const b=tip.clone().addScaledVector(normal,.652),d=b.clone().sub(a),len=d.length();
   d.normalize();
   const bend=V(s*.44,1,.035);bend.addScaledVector(d,-bend.dot(d)).normalize();
   const rise=Math.sqrt(Math.max(2.05**2,.53**2*len*len)-.25*len*len);
   const e=a.clone().lerp(b,.5).addScaledVector(bend,rise);
   base.position.copy(a);elbow.position.copy(e);wrist.position.copy(b);
   const axis=V().crossVectors(d,bend).normalize();
   elbow.quaternion.setFromUnitVectors(V(0,0,1),axis);
   wrist.quaternion.copy(elbow.quaternion);
   connect(first,a,e);connect(second,e,b);
   chuck.position.copy(tip);chuck.quaternion.setFromUnitVectors(V(0,1,0),normal);
 }
 return {s,solve,mount:()=>gondola.localToWorld(V(-.74,.315,.34))};
}
// One indexed draw for the hot contact and ballistic chips. The thin trail is
// extruded in pixel space; both endpoints are projected afresh for the mirror.
function serviceParticles(group){
 const N=164,xyz=new Float32Array(12*(N+1)),ends=xyz.slice(),colors=xyz.slice(),uv=[],idx=[];
 const g=new T.BufferGeometry(),seeds=[];
 let seed=552;
 const rand01=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 for(let i=0;i<=N;i++){
  const a=i*4;idx.push(a,a+1,a+2,a,a+2,a+3);
  uv.push(0,-1,1,-1,1,1,0,1);
  seeds.push(Array.from({length:8},rand01));
 }
 for(const [key,data] of [['position',xyz],['endPoint',ends],['heat',colors]])g.setAttribute(key,new T.BufferAttribute(data,3).setUsage(T.DynamicDrawUsage));
 g.setIndex(idx);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 function add(geo,vertexShader,fragmentShader){
  const m=new T.Mesh(geo,new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,transparent:true,side:T.DoubleSide,depthWrite:false,
   blending:T.AdditiveBlending,forceSinglePass:true}));
  m.frustumCulled=false;group.add(m);return m;
 }
 const fire=add(g,`
 attribute vec3 endPoint,heat;
 uniform vec2 pixels;
 varying vec3 c;
 varying vec2 at;
 varying float hot;
 void main(){
  vec4 a=projectionMatrix*viewMatrix*vec4(position,1.);
  vec4 b=projectionMatrix*viewMatrix*vec4(endPoint,1.);
  at=uv;c=heat;hot=step(heat.r,heat.b);
  if(heat.r<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
  if(hot>.5){
   vec4 v=viewMatrix*vec4(position,1.);
   v.xy+=vec2(uv.x*2.-1.,uv.y)*.39;
   gl_Position=projectionMatrix*v;
  }else{
   vec2 axis=normalize((a.xy/max(.001,a.w)-b.xy/max(.001,b.w))*pixels+vec2(.0001));
   vec4 p=mix(b,a,uv.x);
   float w=clamp(pixels.y*.014/max(.1,a.w),1.72,4.);
   p.xy+=vec2(-axis.y,axis.x)*uv.y*w*p.w/pixels;
   gl_Position=p;
  }
 }`,`
 varying vec3 c;
 varying vec2 at;
 varying float hot;
 void main(){
   vec2 q=vec2(at.x*2.-1.,at.y);
   float r=dot(q,q);
   float gain=hot>.5?(.113*exp(-5.*r)+.77*exp(-38.*r)+5.7*exp(-285.*r)):
    (1.-abs(q.y))*(.34+.66*at.x)*smoothstep(0.,.19,at.x)*smoothstep(0.,.09,1.-at.x);
   gl_FragColor=vec4(c*gain,1.);
 }`);
 function streak(i,p,q,c){
  for(let k=12*i;k<12*i+12;k+=3){p.toArray(xyz,k);q.toArray(ends,k);c.toArray(colors,k)}
 }
 function work(t,u,n,cross,gain,power){
  fire.visible=power>0&&u>=2&&u<6.73;
  if(!fire.visible)return;
  const p=uniforms.arcTip.value.clone().addScaledVector(n,.054).addScaledVector(cross,-.093);
  streak(0,p,p,V(1.5,3.56,5.4).multiplyScalar(gain));
  for(let i=1;i<=N;i++){
   const [a,b,c,d,e,f,h,k]=seeds[i],period=.72+.3*a,age=((t/period+b)%1+1)%1*period;
   const life=.14+.65*c,emit=age<life?arcAt(u-age):0;
   if(!emit){colors.fill(0,i*12,i*12+12);continue}
   const v=n.clone().multiplyScalar(.36+2.28*d).addScaledVector(cross,-.32-3.49*e);
   v.y+=-2.2+5.28*f;
   const point=dt=>{const q=p.clone().addScaledVector(v,dt*(1.-.26*dt));q.y-=4.905*dt*dt+.27*age;return q};
   const f0=age/life;
   const col=V(9.8,1.84+2.13*(1-f0),.21+.43*(1-f0)).multiplyScalar(power*emit*(1-f0*f0)*(.39+1.61*k));
   streak(i,point(age),point(Math.max(0,age-.014-.044*h)),col);
  }
  for(const k of ['position','endPoint','heat'])g.attributes[k].needsUpdate=true;
 }
 const sheet=new T.PlaneGeometry(1,1);
 const beam=add(sheet,`varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
 `varying vec2 q;uniform float scanPulse;
 void main(){float edge=abs(q.x*2.-1.);float glint=exp(-(edge-.96)*(edge-.96)*676.);
 gl_FragColor=vec4(vec3(.046,.71,1.29)*scanPulse*(.057+.09*q.y+.51*glint+.41*pow(q.y,14.)),1.);}`);
 function scan(tip,tangent,gain){
   beam.visible=gain>0;if(!beam.visible)return;
   const p=sheet.attributes.position;
   for(let i=0;i<4;i++){
    const v=(i<2?tip:uniforms.scanTip.value).clone().addScaledVector(tangent,(i%2?1:-1)*(i<2?.034:.39));
    p.setXYZ(i,v.x,v.y,v.z);
   }
   p.needsUpdate=true;
 }
 return {work,scan};
}
