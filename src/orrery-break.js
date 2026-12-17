// ORRERY / a single defeat clock drives the breakaway meshes, their wakes
// and their contacts. All paths are stored in the boss's yaw frame, with
// y=0 on the deck or mean sea. No dependency on the first rendered frame.
const keelImpact=1.51;
const keelDive=2.13;
// Fast entry, then drag. Keep moving through the waterline, never rebound.
function waterPlunge(u){
 const k=gaitSat(u);
 return k*(1.52-.52*k);
}
function sinkingKeel(h,t,sea=false){
 const u=t-keelImpact;
 const floor=Math.min(6.7,h.y*.405);
 if(sea&&u>=0)return floor-(floor+30)*waterPlunge(u/keelDive);
 return u<0?h.y-(h.y-floor)*(t/keelImpact)**2:
  floor+Math.max(0,22*u*(.49-u))-1.8*gaitEase(u/.71);
}
function orreryCut(h){
 return h?.finish>=0&&h.fracture;
}
function arcPoint(h,v,q){
 const c=Math.cos(h.yaw),s=Math.sin(h.yaw);
 return q.set(h.x+c*v.x+s*v.z,v.y,h.z+c*v.z-s*v.x);
}
function arcAttitude(d,t,q){
 const coast=Math.max(0,t-d.hit);
 const b=Math.min(1,coast/d.span);
 const spin=Math.min(t,d.hit)+(d.dive?-Math.expm1(-4*coast)*.25:d.span*(b-.5*b*b)*.55);
 q.setFromAxisAngle(d.axis,d.spin*spin).multiply(d.rot);
 if(coast>0&&d.rest)q.slerp(d.rest,gaitEase((b-.13)/.87));
 return q;
}
// The projected height follows the rotating casing. The curved rim needs
// its own support points, otherwise entire arc segments hover on a corner.
function arcSupport(d,q){
 const {x,y,z,w}=q,ax=2*(x*y+z*w),ay=1-2*(x*x+z*z),az=2*(y*z-x*w);
 const r=d.extent;
 if(!d.sites)return r.x*Math.abs(ax)+r.y*Math.abs(ay)+r.z*Math.abs(az);
 let low=0;
 for(const v of d.sites)low=Math.min(low,v.x*ax+v.y*ay+v.z*az);
 return .04-low;
}
function arcCenter(d,t,v,rot){
 const u=Math.max(0,t-d.hit),skid=Math.min(u,d.span*1.8);
 const air=Math.min(d.hit,t);
 const time=air+(d.dive?-Math.expm1(-5*u)*.2:.54*skid*(1-skid/(3.6*d.span)));
 const drift=-Math.expm1(-d.drag*time)/d.drag;
 v.copy(d.start).addScaledVector(d.vel,drift);
 if(d.freefall){v.y=d.start.y+d.vel.y*t-21*t*t;return v}
 if(d.dive){
  // Stay on the actual ballistic arc, including rim sections that were
  // already partly submerged at release. Never clamp these to the deck.
  const y=d.start.y+d.vel.y*air-21*air*air;
  v.y=y-Math.max(0,y+d.depth)*waterPlunge(u/d.dive);
  return v;
 }
 const floor=arcSupport(d,rot);
 if(u>0)v.y=floor+Math.max(0,21*u*(d.span-u));
 else v.y=Math.max(floor,d.start.y+d.vel.y*t-21*t*t);
 return v;
}
function arcFlight(d,j,sea,sky=false){
 const hash=k=>wreckHash(j*173+291+k),big=!!d.node;
 d.axis.set(hash(21)-.5,hash(3)-.5,hash(6)-.5).normalize();
 d.spin=(j%2?1:-1)*(big?(j<6?5.6:1.7)+hash(8)*2.7:6+hash(8)*10);
 d.drag=big?.73:1.15;
 d.span=(big?.32:.21)+.21*hash(37);
 d.hit=Infinity;d.rest=null;d.dive=0;
 d.freefall=sky;
 if(sky){
  // No contact. Ensure even the latest shards are well below the fight
  // when the result freezes the simulation.
  const a=orreryAftermath-d.at;
  d.vel.y=Math.min(d.vel.y,21*a-(d.start.y+48)/a);
  return;
 }
 if(sea&&!big){
  // The last secondary salvo used to be airborne when time froze.
  // Limit only its tallest arcs, with a staggered arrival window.
  const flight=orreryAftermath-.73+.25*hash(45)-d.at;
  d.vel.y=Math.min(d.vel.y,21*flight-d.start.y/flight);
 }
 // Locate first touch of the rotating shape. Solve only at separation.
 let lo=0,hi=3.5;
 for(let i=0;i<12;i++){
  const a=(lo+hi)*.5;
  const y=d.start.y+d.vel.y*a-21*a*a;
  if(y>arcSupport(d,arcAttitude(d,a,d.face)))lo=a;else hi=a;
 }
 d.hit=(lo+hi)*.5;
 if(sea){
  // Bound the entire rotating mesh below a trough before recycling it.
  const radius=d.extent.length();
  d.depth=radius+4;
  const span=big ? .72+.043*radius : .26+.14*hash(18);
  d.dive=Math.min(span,orreryAftermath-.06-d.at-d.hit);
  return;
 }
 // Lay a broad face down after the rebound, turning along the shortest arc.
 const last=arcAttitude(d,d.hit+d.span,d.face);
 const normal=V(0,0,1).applyQuaternion(last);
 d.rest=new T.Quaternion().setFromUnitVectors(normal,V(0,normal.y<0?-1:1,0)).multiply(last);
}
function orrerySalvage(frame,coat,cinder,groups,pose){
 const bin=new T.Group();frame.add(bin);bin.name='ORRERY / fall';
 const slots=[],batches=[];
 const loose=()=>({start:V(),vel:V(),rot:new T.Quaternion(),axis:V(),face:new T.Quaternion(),point:V(),extent:V(),pivot:V()});
 // Mesh buffers are shared with the intact assembly. Only one copy draws.
 for(const group of groups)for(const [i,node] of group.items.entries()){
  const obj=new T.Mesh(node.geometry,cinder);bin.add(obj);obj.name=node.name+' / free';
  const d=loose();slots.push(d);
  d.node=node;d.obj=obj;d.at=group.when[i];
  const g=node.geometry;g.computeBoundingBox();g.boundingBox.getCenter(d.pivot);
  g.boundingBox.getSize(d.extent).multiplyScalar(.5);
  const attr=g.attributes.position,pt=V(),dir=V(),points=new Set();
  for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){
   if(!x&&!y&&!z)continue;
   dir.set(x,y,z);
   let best=-Infinity,k=0;
   for(let t=0;t<attr.count;t++){
    const b=pt.fromBufferAttribute(attr,t).dot(dir);
    if(b>best){best=b;k=t}
   }
   points.add(k);
  }
  d.sites=[...points].map(k=>V().fromBufferAttribute(attr,k).sub(d.pivot));
 }
 const heavy=slots.length;
 // Two instanced draws for the secondary plating and torn truss sections.
 const steelSkin=new T.ShaderMaterial({side:T.DoubleSide,uniforms:cinder.uniforms,
  vertexShader:coat.vertexShader.replaceAll('modelMatrix','(modelMatrix*instanceMatrix)'),
  fragmentShader:coat.fragmentShader});
 function pool(count,fn){
  begin();fn();
  const temp=finish('Fragment',bin,steelSkin);bin.remove(temp);
  const mesh=new T.InstancedMesh(temp.geometry,steelSkin,count);
  mesh.frustumCulled=false;mesh.name='ORRERY / spall';mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.geometry.computeBoundingBox();bin.add(mesh);batches.push(mesh);
  for(let i=0;i<count;i++){
   const d=loose();d.batch=mesh;slots.push(d);
  }
 }
 pool(36,()=>{
  loft([white2,steel,iron,black,ink,iron,steel,iron],[[-1.75,1.7,.62,0,-.18],[.94,2.75,.64,0],[1.66,2.13,.38,-.06,.3]]);
  box(0,.7,.356,1.82,.24,.14,ink);box(.11,.72,.44,1.27,.11,.05,gold,4);
  box(0,-.17,-.47,.42,2.25,.32,steel);
 });
 pool(80,()=>{
  box(0,0,0,.41,2.19,.45,iron);
  box(.08,.29,.26,.72,1.38,.13,steel);
  box(0,-.9,0,.65,.16,.58,gold,4);
 });
 const m=new T.Matrix4(),v=V(),scale=V(),tip=V(),dummy=new T.Object3D();
 // All resting contact shadows share one draw, including the central wreck.
 const occlusion=new T.InstancedMesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),
  new T.ShaderMaterial({transparent:true,depthWrite:false,
   vertexShader:`varying vec2 disc; varying float opacity;
    void main(){disc=position.xz;opacity=instanceColor.r;
     gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec2 disc;varying float opacity;
    void main(){gl_FragColor=vec4(.009,.007,.011,opacity*(1.-smoothstep(.01,.97,dot(disc,disc))));}`
  }),slots.length+1);
 const shade=new T.Color();
 occlusion.frustumCulled=false;occlusion.renderOrder=1;occlusion.setColorAt(0,shade);
 occlusion.name='ORRERY / contact';bin.add(occlusion);
 function shadow(x,z,sx,sz,alpha,angle){
  if(alpha<.008)return;
  dummy.rotation.set(0,angle,0);dummy.position.set(x,.064,z);
  dummy.scale.set(sx,1,sz);dummy.updateMatrix();
  occlusion.setMatrixAt(occlusion.count,dummy.matrix);
  occlusion.setColorAt(occlusion.count++,shade.setRGB(alpha,0,0));
 }
 function release(p){
  const h=p.titan;
  for(const [j,d] of slots.entries()){
   const rand=k=>wreckHash(157+j*163+k),side=j%2?1:-1;
   if(d.node){
    // Re-evaluate the mount at its exact release tick, even on a replay seek.
    pose(h,d.at,p.sea,p.sky);
    m.identity();
    for(let n=d.node;n!==frame;n=n.parent){n.updateMatrix();m.premultiply(n.matrix)}
    d.start.copy(d.pivot).applyMatrix4(m);d.start.y+=h.y;
    d.rot.setFromRotationMatrix(m);
    const iris=j<6,rim=j>=6&&j<14,joint=j>=18;
    const dir=Math.sign(d.start.x)||side;
    const x=iris?d.start.x*3.2:rim?d.start.x*.64:dir*(8+9*rand(1));
    d.vel.set(x+dir*(5+10*rand(14)),(iris?12:joint?11:7)+15*rand(5),
     (iris?15:rim?7:2)+(rand(13)-.52)*35);
    if(rim){
     d.vel.x+=dir*(10+rand(31)*12);
     d.vel.y+=5.4;
    }
    if(joint)d.vel.x+=dir*11;
   }else{
    const stage=(j-heavy)%5,blast=stage>=2,large=d.batch===batches[0];
    d.at=(blast?keelImpact+.021:stage?.61:.074)+rand(4)*(blast?.55:.5);
    const theta=2.39996*j,dir=Math.sin(theta),k=rand(5),r=blast?9:15;
    const size=(large?.82:.37)+rand(64)*.84;
    d.size=size;
    d.batch.geometry.boundingBox.getSize(d.extent).multiplyScalar(size*.5);
    d.rot.setFromEuler(dummy.rotation.set(j*1.84,j*.21,theta));
    d.start.set(dir*r*rand(8),p.sky?keelInFlight(h,d.at)+rand(2)*8-3:blast?3+rand(2)*8:sinkingKeel(h,d.at)+rand(2)*10-3,Math.cos(theta)*9+4);
    const speed=(large?34:39)+(blast?57:41)*k;
    d.vel.set(dir*speed,(blast?13:5)+rand(9)*(large?25:31),Math.cos(theta)*speed*.7);
   }
   arcFlight(d,j,p.sea,p.sky);
   if(p.sea&&p.splashPart&&(d.node||cockpit.motion&&j%12===0)){
    // Schedule once. A long, tilted ring hits the water at its low end.
    const rot=arcAttitude(d,d.hit,d.face);
    arcCenter(d,d.hit,d.point,rot);
    if(d.sites){
     let low=Infinity;
     for(const site of d.sites){
      v.copy(site).applyQuaternion(rot);
      if(v.y<low){low=v.y;tip.copy(v)}
     }
     d.point.add(tip);
    }
    arcPoint(h,d.point,v);
    const size=d.extent.length();
    p.splashPart(v.x,v.z,h.finish+d.at+d.hit,d.node ? .8+.045*size : .48,2.4+.22*size);
   }
  }
 }
 let live=null;
 return (p,elapsed)=>{
  const h=p.titan;
  const active=orreryCut(h);bin.visible=active;
  if(active&&live!==h){release(p);live=h;bin.position.y=-h.y}
  if(!active){live=null;for(let j=0;j<heavy;j++)slots[j].node.visible=true;return}
  h.fragments=slots;
  occlusion.count=0;
  if(!p.sky&&!p.sea)shadow(0,0,21,17,.62*gaitEase(elapsed/keelImpact),0);
  for(const b of batches)b.count=0;
  for(const d of slots){
   const age=elapsed-d.at,submerged=d.dive>0&&age>=d.hit+d.dive;
   if(d.node){d.node.visible=age<0;d.obj.visible=age>=0&&!submerged}
   if(age<0||submerged||(!d.node&&!cockpit.motion))continue;
   arcAttitude(d,age,d.face);arcCenter(d,age,d.point,d.face);
   const lost=p.sky?gaitEase((d.point.y+78)/55)*gaitEase((orreryAftermath-elapsed)/.52):1;
   if(lost<=.001){if(d.obj)d.obj.visible=false;continue}
   const gap=p.sea||p.sky?Infinity:d.point.y-arcSupport(d,d.face);
   if(gap<9){
    v.set(1,0,0).applyQuaternion(d.face);
    shadow(d.point.x,d.point.z,d.extent.x*1.38+.74,d.extent.y*1.36+.72,
     .59*(1-gaitEase(gap/9)),Math.atan2(-v.z,v.x));
   }
   if(d.node){
    d.obj.scale.setScalar(lost);
    d.obj.quaternion.copy(d.face);
    d.obj.position.copy(d.point).sub(v.copy(d.pivot).multiplyScalar(lost).applyQuaternion(d.face));
   }else{
    m.compose(d.point,d.face,scale.setScalar(d.size*lost));
    d.batch.setMatrixAt(d.batch.count++,m);
   }
  }
  occlusion.instanceColor.needsUpdate=occlusion.instanceMatrix.needsUpdate=true;
  for(const b of batches){b.visible=b.count>0;if(b.visible)b.instanceMatrix.needsUpdate=true}
 };
}

// The wake samples the actual ejected metal. The hot gas at the front
// cools into a broader dark roll, rather than moving along with the panel.
function orreryClouds(h,elapsed,put,fx,trail,sea=false,sky=false){
 if(elapsed<0)return;
 const q=V(),v=V(),rot=new T.Quaternion();
 const count=fx?1:.46;
 const puff=(x,y,z,r,t,heat,key,alpha)=>{
  arcPoint(h,v.set(x,y,z),q);
  put(q.x,q.y,q.z,r,t,heat,-1-key%39,alpha);
 };
 // Hot gas escapes from the six shutters first. A second set of pockets
 // vents through the ring, leaving the outline of the falling keel clear.
 for(let i=0;i<16*count;i++){
  const s=i*67+32.7,f=wreckHash(s),side=i%2?1:-1;
  const core=i<5;
  const t=elapsed-(core?.043*i:.38+(i-5)*.073);
  const life=trail?1.54+f*.75:.95;
  if(t<=0||t>life)continue;
  const a=1-Math.exp(-6.7*t),x=core?(i-2)*2.86:side*(10+9*f);
  const y=core?h.y:h.y-5+12*wreckHash(s+4);
  const energy=1-gaitEase((t-.1)/(.48+.49*f));
  puff(x*(.74+a*.56),y+t*6.7,core?9+5*f:3+8*f,
   (2+8*a+1.7*t)*(.72+f*.71),t,energy*(core?1.12:.86),
   s,gaitEase(t/.054)*.91*(1-gaitEase((t-.38)/(life-.38))));
 }
 const u=elapsed-keelImpact;
 // Broad ground surge and a darker, slower rising column. Keep the growth
 // asymmetric so the initial flash briefly silhouettes intact hull pieces.
 if(u>0)for(let i=0;i<39*count;i++){
  const key=75+i*26.6,a=2.39996*i+.7,k=wreckHash(key),j=wreckHash(key+5);
  const floor=i<11,rise=i>=20&&i<32,late=i>=32;
  const lag=floor?.1*k:late?.54+.27*j:rise?.14+.31*k:.04+.14*k;
  const t=u-lag,life=trail?(floor?1.58:late?1.82:2.97)+.63*j:1.16;
  if(t<=0||t>=life)continue;
  const f=1-Math.exp(-t*(floor?3.85:rise?2.7:5.7));
  const r=(floor?25+17*k:late?12+10*k:rise?8+12*j:6+8*j)*f;
  const y=floor?1.1+f*(1+j*2)+t:late?5+f*8*k+5.8*t:
   rise?7+f*(7+9*k)+t*(8+4*j):4+f*7*k+7*t;
  const size=(floor?6+5*k:rise?10+7*k:late?7+6*j:15+7*j)*(.2+.8*f)+t*2;
  const power=floor?.68:late?1.02:rise?.91:1.21;
  const heat=power*(1-gaitEase((t-.105)/(floor?.51:late?.98:.66+.46*j)));
  const fade=gaitEase(t/.056)*(.98-.18*gaitEase(t/1.6))*(1-gaitEase((t-.48)/(life-.48)));
  puff(Math.sin(a)*r+t*2.6,sky?y+keelInFlight(h,keelImpact+lag)-6+8*(k-.5):y,Math.cos(a)*r*(floor?.67:.55)+(late?12:5),size,t,heat,key,fade*(floor?.78:.97));
 }
 if(!fx||!trail)return;
 // Swarf blowing off the casing. The first row rolls over the shoulders;
 // the second drifts across the deck and remains hot after the shock fades.
 for(let i=0;i<9;i++){
  const t=u-.19-.063*i;
  if(t<=0)continue;
  const a=2.4*i,j=wreckHash(71*i+10);
  const quench=sky?0:sea?1-gaitEase((t-.36)/1.12):1;
  puff((i%2?-1:1)*(6+16*j)+Math.sin(a+3*t)*.63,2.4+j*1.7+2.1*t,8+6*Math.cos(a),
   2.1+4.3*j+2*t,t*1.27,(.73+.13*Math.cos(t*7+i))*quench,a+1,.81*gaitEase(t/.21)*quench);
 }
 for(let i=0;i<21;i++){
  const d=h.fragments[i],t=elapsed-d.at;
  if(t<=0||t>d.hit+.28||sky&&t>1.42)continue;
  const n=i>=6&&i<14?6:3;
  for(let j=0;j<n;j++){
   const s=t-.052*j-.012;
   if(s<0||s>d.hit)continue;
   arcCenter(d,s,v,arcAttitude(d,s,rot));
   arcPoint(h,v,q);
   const f=j/n;
   put(q.x,q.y+1.16*f,q.z,(i<6?1.3:2.1)*(1+1.2*f),f*.4+.78*t,
    (.85-.62*f)*(1-gaitEase((s-.34)/1.01)),-2-i*.79,.83*(1-f*f));
  }
 }
}

// Filaments share the HDR pass already used by combat. Reconstruct the tail
// from an earlier point, including the first bounce, for frame-rate independence.
function orreryFlash(p,add,fx,impact){
 const h=p.titan,t=p.time-h.finish,u=t-keelImpact;
 const gold=[6.1,1.57,.085],hot=[6.4,3.79,1.84],ember=[4.83,.39,.016];
 const v=V(),a=V(),b=V(),rot=new T.Quaternion();
 const pulse=(s,w)=>s<0?0:Math.exp(-w*s);
 const light=4.1*pulse(t,5)+2.5*pulse(t-.47,4.2)+1.94*pulse(t-.91,3.4)
  +8.7*pulse(u,3.81)+3.7*pulse(u-.56,4.7)+.73*pulse(u-.6,.9);
 const y=p.sky?keelInFlight(h,t):Math.max(0,sinkingKeel(h,t,p.sea));
 const gain=fx?1:.29;
 const q=arcPoint(h,v.set(0,y+1.1,u<0?11:7),V());
 uniforms.burstLight.value.set(q.x-p.x,q.y,q.z-p.z,light*gain);
 if(impact.w<light*1.38*gain)impact.set(q.x-p.x,q.y,q.z-p.z,light*1.38*gain);
 if(!fx)return;
 // Burn through the shutter seams, then sweep outward low over the deck.
 const cut=(s,r,height,front)=>{
  if(s<0||s>.78)return;
  const f=1-s/.78;
  const o=arcPoint(h,v.set(0,height,front),V());
  add(o,o,r*(.63+s),1,gold,1.07*f**3);
  add(o,o,12+20*s,1,hot,1.6*Math.exp(-s*12));
  const span=r*(.38+2.25*(1-f**2));
  arcPoint(h,v.set(-span,o.y,13),a);arcPoint(h,v.set(span,o.y,13),b);
  add(a,b,.17+.67*f,-.5,hot,1.46*f**5);
 };
 cut(t,22,h.y,12);cut(u,36,p.sky?keelInFlight(h,keelImpact):5.2,9);
 if(!p.sky&&u>0&&u<.94){
  const p0={x:h.x,y:1.15,z:h.z},top={...p0,y:7};
  add(p0,top,3+95*(1-(1-u)**2),40+u,gold,1.18*(1-u)**2.8);
 }
 for(let i=0;i<h.fragments.length;i++){
  const d=h.fragments[i],age=t-d.at;
  if(age<0||age>d.hit+.32)continue;
  const heavy=!!d.node,last=age-d.hit;
  if(last<0){
   const k=(heavy?.87:.56)*(1-gaitEase((age-.34)/(heavy?.86:.64)));
   if(k<.005)continue;
   const s=Math.max(0,age-(heavy?.112:.069));
   arcCenter(d,s,v,arcAttitude(d,s,rot));arcPoint(h,v,a);
   arcPoint(h,d.point,b);
   add(a,b,heavy?.73:.285,0,gold,k);
   add(b,b,heavy?2.6:1.22,1,ember,.87*k);
  }else if(!p.sea&&(heavy||i%4===0)){
   arcCenter(d,d.hit,v,arcAttitude(d,d.hit,rot));arcPoint(h,v,a);a.y=.38;
   const fade=(1-last/.32)**2;
   add(a,a,heavy?5:1.6,1,gold,1.1*fade);
   for(let j=0;j<(heavy?14:4);j++){
    const w=j*2.43+i,r=last*(11+31*wreckHash(i*108+j));
    b.set(a.x+Math.sin(w)*r,.42+last*(5+10*wreckHash(i+13*j)-21*last),a.z+Math.cos(w)*r);
    add(a,b,.134,0,gold,1.63*fade);
   }
  }
 }
 // Three staggered fans. Bright acceleration into long curves, followed
 // by a much slower rain of orange points around the wreck.
 const spray=(age,n,key,x,y,z,speed,sustain)=>{
  if(age<0||age>2.4)return;
  for(let i=0;i<n;i++){
   const j=key+78*i,k=wreckHash(j),lane=i%13,angle=lane*2.399+.3*wreckHash(j+8)+key;
   const life=sustain*(.51+.7*k),s=age-(i%3===0?.12:.39)*wreckHash(j+7);
   if(s<=0||s>life)continue;
   const zeta=(wreckHash(j+1)-.45)*.83;
   const vx=Math.cos(angle),vy=(.3+Math.sin(angle)*.75)*(y>10?.79:.61)+.13*k;
   const vel=speed*(.46+.66*wreckHash(j+3));
   const at=(q,r)=>{
    const length=vel*(-Math.expm1(-1.57*r))/1.57;
    arcPoint(h,v.set(x+vx*length,y+vy*length-12.3*r*r,z+zeta*length),q);
   };
   at(b,s);if(!p.sky&&b.y<.07)continue;
   at(a,Math.max(0,s-(.044+.131*k)*(1-.59*s/life)));
   const strength=(1-s/life)**1.57;
   add(a,b,(i%6?.132:.254)*(.58+.87*k),0,i%4?gold:hot,1.96*strength);
   if(i%3===0)add(b,b,1.04,1,ember,1.25*strength);
  }
 };
 spray(t,167,19,0,h.y,13,79,1.12);
 spray(t-.49,143,9,14,h.y+1,6,78,1.21);
 spray(t-.76,124,81,-16,h.y-4,9,73,1.37);
 spray(u,353,41,0,p.sky?keelInFlight(h,keelImpact):6,11,117,1.95);
 spray(u-.54,198,152,-3,p.sky?keelInFlight(h,keelImpact+.54):8,15,76,1.9);
}
