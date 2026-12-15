// The scene is centred on the pilot. Only the instant of release converts a
// local emitter to simulation coordinates. Free particles keep that position.
function flyPoint(p,v){
 const a=bodyYaw(p),s=Math.sin(a),c=Math.cos(a);
 return {x:p.x+v.x*c+v.z*s,y:v.y,z:p.z+v.z*c-v.x*s};
}
function partVector(p,v){
 return V(v.x-p.x,v.y,v.z-p.z).applyAxisAngle(V(0,1,0),-bodyYaw(p));
}
function kitFrame(p){
 const k=p.kit;
 const rig=p.rig||lab.rig;
 if(k.pose!==p.pose||k.rig!==rig){
  k.frame=rig.sample(()=>p.pose,p.time);k.pose=p.pose;k.rig=rig;
 }
 return k.frame;
}
function attachKit(p){
 p.kit={spin:0,rpm:0,open:0,fan:0,bays:[0,0],side:0,stow:0,dir:null,
  from:null,stroke:0,wrist:null,charge:0,near:-10,waistLock:-1,lit:[-10,-10]};
 p.kitStep=driveKit;
 p.fireSocket=gunPoint;p.edgeSocket=edgePoint;
 p.auxSocket=hipPoint;p.backSocket=wingPoint;
}
function driveKit(p,dt){
 const k=p.kit,f=p.combat,b=f.beam,t=p.time,ray=isBraced(f);
 const trigger=f.kind==='pulse'&&f.wasHeld&&!f.blade&&!ray;
 const near=p.focus<0?Infinity:kiteRange(p);
 const mayLink=trigger&&f.support&&p.focus>=0&&t>f.wingNext-.22;
 const c=f.kind==='pulse'?f.chargeTicks/chargeLimit:0;
 k.rpm=slew(k.rpm,trigger?1:0,dt*(trigger?6:2.8));
 k.spin=(k.spin+k.rpm*dt*15)%tau;
 k.charge=ray?1:c;
 k.open=slew(k.open,ray?1:.55*gaitEase((c-.38)/.56),dt*(ray?9:4.7));
 k.stow=slew(k.stow,f.blade||f.kind==='blade'&&f.wasHeld?1:0,dt*8);
 if(f.hipFollow&&f.support)k.waistLock=f.hipFollow.id;
 else if(t-k.near>.25)k.waistLock=-1;
 k.side=slew(k.side,mayLink&&near<=32||k.waistLock>=0?1:0,dt*7);
 // Preload the covers during spin-up. Each of the two groups has its own
 // hinge; queued shots still animate after release or a manual lock change.
 let fan=mayLink&&near>=fanRange;
 let a=mayLink&&near>30&&near<fanRange;
 let z=!!f.wingFollow&&f.wingFollow.time-t<.205;
 if(ray&&b.echo&&b.tick>=echoStage-23&&b.tick<echoStage+23)a=z=true;
 for(const w of f.wings){
  if(w.near||w.echo)continue;
  const age=t-w.birth;
  if(w.fan){if(age<.62)fan=true}
  else if(age<.23){if(w.follow)z=true;else a=true}
 }
 k.fan=slew(k.fan,fan?1:0,dt*(fan?4.75:2.3));
 for(let i=0;i<2;i++)k.bays[i]=slew(k.bays[i],(i?z:a)?1:0,dt*6.5);
 p.pose.commands['grip-1']=Math.max(90,p.pose.commands['grip-1']||0);
 if(!f.blade&&k.dir){
  const rest=restEdge(kitFrame(p));
  k.dir.lerp(rest,1-Math.exp(-dt*30)).normalize();
  if(k.dir.dot(rest)>.99998)k.dir=null;
 }
}
const kitAxial=(pos,q,d)=>pos.clone().addScaledVector(V(0,0,1).applyQuaternion(q),d);
function armMount(p,r){
 const f=p.combat,k=p.kit;
 const elbow=r.joints['elbow-1'],axis=r.joints['wrist-1'].clone().sub(elbow).normalize();
 const outside=V(-1,0,0).transformDirection(r.transforms['elbow-1']);
 outside.addScaledVector(axis,-outside.dot(axis)).normalize();
 const base=elbow.clone().addScaledVector(axis,1.52).addScaledVector(outside,.97);
 // Allow the pivot to follow the contact while the wrist is still damping.
 const ray=isBraced(f),lock=ray?f.beam.lock:p.focus;
 const q=ray&&f.beam.exit?partVector(p,f.beam.exit).sub(base).normalize():lock>=0?partVector(p,dronePoint(p,lock)).sub(base).normalize():V(0,-.025,1);
 const gain=gaitEase((f.raise-.05)/.78)*.98;
 const z=axis.clone().lerp(q,gain).normalize();
 const y=V().crossVectors(z,outside).normalize(),x=V().crossVectors(y,z).normalize();
 const rot=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z));
 const t=gaitSat((p.time-f.report)/.061),v=ray?Math.max(0,(f.beam.tick-beamDelay)*rangeStep):0;
 const push=.13*Math.sin(t*Math.PI)*(1-t)+.41*(1-Math.exp(-v*90))*Math.exp(-v*12);
 base.addScaledVector(z,-.93*gaitEase(k.stow)-push);
 // The moving cheeks clear the central aperture at maximum charge.
 // Turn the channel towards the front of the arm in the lowered stance.
 const roll=-.96*(1-gaitEase(f.raise));
 rot.multiply(new T.Quaternion().setFromAxisAngle(V(0,0,1),roll));
 return {pos:base,rot,tip:kitAxial(base,rot,2.46)};
}
function gunPoint(p,r=kitFrame(p)){return flyPoint(p,armMount(p,r).tip)}
const palmCentre=r=>r.joints['grip-1'].clone().add(V(.26,-.006,-.051).transformDirection(r.transforms['wrist-1']).multiplyScalar(.254));
const restEdge=r=>V(-.16,.11,1).transformDirection(r.transforms['wrist-1']);
function hiltMount(p,r){
 const dir=p.kit.dir||restEdge(r),pos=palmCentre(r);
 const rot=new T.Quaternion().setFromUnitVectors(V(0,0,1),dir);
 return {pos,rot,tip:kitAxial(pos,rot,1.23)};
}
function edgePoint(p,b,z,release){
 const k=p.kit,r=kitFrame(p),dir=partVector(p,z).sub(palmCentre(r)).normalize();
 if(k.stroke!==b.id){k.stroke=b.id;k.from=(k.dir||restEdge(r)).clone()}
 k.dir=k.from.clone().lerp(dir,gaitEase(b.tick/8)).normalize();
 if(release<.42)k.dir.lerp(restEdge(r),1-gaitEase(release/.42)).normalize();
 return flyPoint(p,hiltMount(p,r).tip);
}
function hipMount(p,s,r){
 const k=p.kit,slide=gaitEase(k.side);
 const pos=V(s*(1.774+1.188*slide),6.739+(p.rig||lab.rig).profile.dy+.135*slide,.19+.43*slide).applyMatrix4(r.transforms.pelvis);
 const rest=new T.Quaternion().setFromRotationMatrix(r.transforms.pelvis)
  .multiply(new T.Quaternion().setFromEuler(new T.Euler(.364,s*.231,0,'YXZ')));
 const aim=k.waistLock>=0?k.waistLock:p.focus;
 if(slide&&aim>=0){
  const d=partVector(p,dronePoint(p,aim)).sub(pos).normalize();
  rest.slerp(new T.Quaternion().setFromUnitVectors(V(0,0,1),d),slide);
 }
 // Independent slide strokes. At birth the shell and flash still coincide.
 const age=gaitSat((p.time-k.lit[s>0?1:0])/.114);
 const recoil=.31*Math.sin(Math.PI*Math.sqrt(age));
 pos.copy(kitAxial(pos,rest,-recoil));
 return {pos,rot:rest,tip:kitAxial(pos,rest,1.49)};
}
function hipPoint(p,s,r=kitFrame(p)){
 return flyPoint(p,hipMount(p,s,r).tip);
}
function upperBase(r,s,x,y,z){
 return V(x*s,y+(r.profile||lab.rig.profile).dy,z).applyMatrix4(r.transforms.waist);
}
function wingMount(p,s,r,lane){
 const fan=gaitEase(p.kit.fan),dir=lane-1;
 const ascent=gaitEase(p.dynamics.line||0)*gaitEase(p.y/4)*(1-fan);
 const pos=upperBase(r,s,2.21,10.14+.255*dir,-2.48+.054*dir);
 const sweep=1.31-1.35*fan-(.727+.11*gaitSat((p.dynamics.lineV??p.vy)/24))*ascent-(p.fitHangar?.144:0);
 const pitch=.048+dir*(.083+.381*fan+.088*ascent)+(.102+.186*gaitSat((p.dynamics.lineV??p.vy)/24))*ascent;
 const rot=new T.Quaternion().setFromRotationMatrix(r.transforms.waist)
  .multiply(new T.Quaternion().setFromEuler(new T.Euler(0,s*sweep,s*pitch,'YXZ')));
 const tip=V(5.34*s,.164,0).applyQuaternion(rot).add(pos);
 return {pos,rot,tip};
}
function podMount(r,s,bank){
 const pos=upperBase(r,s,1.747+.675*bank,11.48-.21*bank,-1.508);
 const rot=new T.Quaternion().setFromRotationMatrix(r.transforms.waist)
  .multiply(new T.Quaternion().setFromEuler(new T.Euler(-.495,s*.085,-s*.087,'YXZ')));
 return {pos,rot};
}
function wingPoint(p,s,lane,bank){
 const r=kitFrame(p);
 if(bank===undefined)return flyPoint(p,wingMount(p,s,r,lane).tip);
 const {pos,rot}=podMount(r,s,bank);
 return flyPoint(p,V(0,lane?.201:-.201,1.137).applyQuaternion(rot).add(pos));
}
