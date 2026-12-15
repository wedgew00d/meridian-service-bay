// Joint coordinates use metres in a Y-up, +Z forward bind pose. Drive angles are
// degrees relative to bind. No vertex IDs, material names or AT-12 dimensions here.
function createBiped(T,profile){
 const toRad=Math.PI/180,vec=a=>new T.Vector3(...a),mat=()=>new T.Matrix4(),quat=()=>new T.Quaternion();
 const clamp=T.MathUtils.clamp;
 const shift=p=>mat().makeTranslation(p.x,p.y,p.z);
 const rotate=(origin,q,end=origin)=>shift(end).multiply(mat().makeRotationFromQuaternion(q))
   .multiply(shift(origin.clone().negate()));
 const turn=(x,y,z)=>quat().setFromEuler(new T.Euler(x*toRad,y*toRad,z*toRad,'YXZ'));
 const {centres,limits,scale,mass}=profile;
 const body=vec(centres.waist),neck=vec(centres.neck);
 function side(s){
  const point=k=>{let p=vec(centres[k]);p.x*=s;return p};
  const H=point('hip'),K=point('knee'),A=point('ankle');
  const axis=A.clone().sub(H).normalize(),pole=K.clone().sub(H);
  pole.addScaledVector(axis,-pole.dot(axis));
  if(pole.length()<1e-5)pole.copy(vec(profile.forward));
  const normal=axis.clone().cross(pole).normalize();
  const a=H.distanceTo(K),b=K.distanceTo(A);
  if(!(a>0&&b>0&&normal.length()>.99))throw Error('Invalid leg chain');
  function angles(d){
   const acos=v=>Math.acos(clamp(v,-1,1));
   const u=acos((d*d+a*a-b*b)/(2*d*a));
   return [u,u+acos((d*d+b*b-a*a)/(2*d*b))]
  }
  const bind=angles(A.distanceTo(H));
  const span=degrees=>Math.sqrt(Math.max(0,a*a+b*b+2*a*b*Math.cos(bind[1]+degrees*toRad)));
  const minD=span(limits.knee[1]),maxD=span(limits.knee[0]);
  return {s,H,K,A,a,b,bind,axis,normal,minD,maxD,angles,point};
 }
 const legs=[side(-1),side(1)];
 const sample=(clip,t,overrides={},lock=true)=>{
  const {commands,targets,offset,pelvisAngles,walk}=clip(t);
  const goals={};
  for(const {s,A} of legs){
   const spec=targets[s],p=spec.pitch*toRad;
   const goal=goals[s]=A.clone().add(vec([0,spec.lift*scale,spec.step*scale]));
   if(!walk)continue;
   // Keep the support point on the deck. Rotation is about the shoe edge,
   // not the ankle. Include the toe-out angle in the projected sole length.
   const [width,length,depth]=profile.pad;
   const radius=length*Math.cos(profile.toeOut)+width*Math.abs(Math.sin(profile.toeOut));
   const z=depth*Math.cos(profile.toeOut)+(p>0?radius:-radius);
   goal.x=s*profile.track+(spec.stepX||0)*scale;
   // A free foot hangs from the ankle. Reduce the edge pivot only when
   // there is enough height to do so without crossing the deck.
   const dy=A.y*(Math.cos(p)-1)+z*Math.sin(p);
   const edge=1-Math.min(spec.anklePivot||0,Math.max(0,spec.lift*scale)/Math.max(.001,dy));
   goal.y+=edge*dy;
   goal.z+=edge*(A.y*Math.sin(p)+z*(1-Math.cos(p)));
  }
  const values={},transforms={},joints={},contacts={},reach={},centroid=vec([0,0,0]);
  let total=0;
  const weigh=(a,b,w)=>{centroid.addScaledVector(a,.5*w);centroid.addScaledVector(b,.5*w);total+=w};
  const command=(key,sign='')=>{
   const id=key+sign,lim=limits[key],val=overrides[id]??commands[id]??0;
   if(!Number.isFinite(val))throw Error('Invalid channel '+id);
   return values[id]=clamp(val,lim[0],lim[1]);
  };
  const delta=vec(offset).multiplyScalar(scale);
  const middle=legs[0].H.clone().lerp(legs[1].H,.5);
  const hipRotation=pelvisAngles?rotate(middle,turn(...pelvisAngles)):mat();
  // A twist shortens the vertical reach of the unloaded leg. Solve the
  // common pelvis height first, then independently place each knee.
  let correction=0;
  if(lock&&pelvisAngles)for(const {H,A,s,maxD} of legs){
   const diff=H.clone().applyMatrix4(hipRotation).add(delta).sub(goals[s]);
   const z=diff.z;
   const rise=Math.sqrt(Math.max(0,maxD*maxD-diff.x*diff.x-z*z));
   correction=Math.min(correction,rise-diff.y);
  }
  delta.y+=correction;
  // A flight target can spend its extra hover clearance to avoid folding
  // the knee past its limit. Never shift a planted pad or a motion clip.
  if(lock&&walk?.inAir)for(const {H,s,minD} of legs){
   const spare=targets[s].clearance;
   if(!(spare>0))continue;
   const d=H.clone().applyMatrix4(hipRotation).add(delta).sub(goals[s]);
   const need=Math.sqrt(Math.max(0,minD*minD-d.x*d.x-d.z*d.z));
   goals[s].y-=clamp(need-d.y,0,spare*scale);
  }
  const pelvis=transforms.pelvis=shift(delta).multiply(hipRotation);
  const trunk=transforms.waist=pelvis.clone().multiply(rotate(body,
    turn(command('pitch'),command('waist'),command('lean'))));
  transforms.neck=trunk.clone().multiply(rotate(neck,turn(command('nod'),command('neck'),0)));
  const spine=joints.waist=body.clone().applyMatrix4(trunk);
  const top=joints.neck=neck.clone().applyMatrix4(trunk);
  weigh(spine,top,mass.trunk);weigh(spine,spine,mass.pelvis);
  weigh(top,top,mass.head);
  for(const {s,H,K,A,a,b,axis,normal,minD,maxD,bind,angles,point} of legs){
   const shoulder=point('shoulder'),elbow=point('elbow'),hand=point('wrist');
   const high=s<0?clamp(commands.overhead||0,0,68):0;
   const arc=clamp(commands['arc'+s]||0,-42,42);
   const arm=transforms['shoulder'+s]=trunk.clone().multiply(rotate(shoulder,
     turn(-command('shoulder',s)-high,arc,s*command('spread',s))));
   const fore=transforms['elbow'+s]=arm.clone().multiply(rotate(elbow,turn(-command('elbow',s),s*command('twist',s),0)));
   const wrist=transforms['wrist'+s]=fore.clone().multiply(rotate(hand,turn(command('wrist',s),0,s*command('roll',s))));
   const shoulderP=joints['shoulder'+s]=shoulder.applyMatrix4(arm);
   const elbowP=joints['elbow'+s]=elbow.applyMatrix4(fore);
   const handP=joints['wrist'+s]=hand.applyMatrix4(wrist);
   joints['grip'+s]=point('grip').applyMatrix4(wrist);command('grip',s);
   weigh(shoulderP,elbowP,mass.arm);weigh(elbowP,handP,mass.fore);
   const h=joints['hip'+s]=H.clone().applyMatrix4(pelvis);
   const {pitch}=targets[s],target=goals[s];
   const line=target.clone().sub(h),length=line.length(),d=clamp(length,minD,maxD);
   const swing=quat().setFromUnitVectors(axis,line.normalize());
   // Swivel the bend plane about the hip-to-ankle line. Endpoint and
   // extension stay fixed even while the lead knee folds inward.
   if(lock&&targets[s].swivel)swing.premultiply(quat().setFromAxisAngle(line,targets[s].swivel));
   const [alpha,beta]=angles(d);
   // Analytic IK supplies the reference angles. In FK the lateral swing
   // and distal levelling are removed, and all three angles can be edited.
   const hipId='hip'+s,kneeId='knee'+s,ankleId='ankle'+s;
   commands[hipId]=(alpha-bind[0])/toRad;
   commands[kneeId]=(beta-bind[1])/toRad;
   commands[ankleId]=commands[kneeId]-commands[hipId]-pitch;
   if(lock){
     values[hipId]=commands[hipId];values[kneeId]=commands[kneeId];values[ankleId]=commands[ankleId];
   }else{
     command('hip',s);command('knee',s);command('ankle',s);
   }
   const bend=deg=>quat().setFromAxisAngle(normal,deg*toRad);
   const q1=(lock?swing:quat()).multiply(bend(values[hipId]));
   const q2=q1.clone().multiply(bend(-values[kneeId]));
   const q3=lock?turn(pitch,(targets[s].heading||0)/toRad,0):q2.clone().multiply(bend(values[ankleId]));
   const thigh=transforms[hipId]=rotate(H,q1,h);
   const k=joints[kneeId]=K.clone().applyMatrix4(thigh);
   const shin=transforms[kneeId]=rotate(K,q2,k);
   const ankle=joints[ankleId]=A.clone().applyMatrix4(shin);
   const shoe=transforms[ankleId]=rotate(A,q3,ankle);
   const sole=point('sole').applyMatrix4(shoe);
   const forward=vec([0,0,1]).applyAxisAngle(vec([0,1,0]),s*profile.toeOut).applyQuaternion(q3);
   const across=vec([1,0,0]).applyAxisAngle(vec([0,1,0]),s*profile.toeOut).applyQuaternion(q3);
   const centre=sole.clone().addScaledVector(forward,profile.pad[2]);
   const low=centre.y-Math.abs(forward.y)*profile.pad[1]-Math.abs(across.y)*profile.pad[0];
   joints['toe'+s]=centre.clone().addScaledVector(forward,profile.pad[1]);
   contacts[s]={sole,centre,forward,across,low,stage:targets[s].stage,
     anchor:walk?vec([s*profile.track,0,A.z+targets[s].anchorZ*scale]):null,
     next:walk?vec([s*profile.track,0,A.z+targets[s].nextZ*scale]):null};
   reach[s]=ankle.distanceTo(target);
   weigh(h,k,mass.thigh);weigh(k,ankle,mass.shin);weigh(ankle,sole,mass.foot);
  }
  centroid.multiplyScalar(1/total);
  // Static lateral load estimate. An airborne shoe cannot bear a load.
  const a=contacts[-1],b=contacts[1];
  const left=clamp((centroid.x-a.centre.x)/(b.centre.x-a.centre.x),0,1);
  const support=!lock||walk?.inAir?null:a.low>.005?(b.low>.005?null:1):b.low>.005?0:left;
  const travel=walk?walk.travel*scale:0;
  return {profile,transforms,joints,contacts,reach,values,centroid,support,correction,travel,
   gait:walk?{jump:walk.jump,boost:walk.boost,inAir:!!walk.inAir,dir:walk.dir,speed:walk.speed*scale,step:walk.stepLength*scale,distance:walk.total*scale}:null};
 };
 return {sample,legs,profile};
}

// Absolute time in seconds, translations normalised by hip-to-ankle height.
// Travel is applied separately from the local pose. Side +1 is the machine's left.
const labClips=[
 {name:'全身チェック',code:'SYSTEM CHECK',duration:12,marks:[0,1.5,3,5.2,7,9.2,12]},
 {name:'上体の旋回',code:'TORSO',duration:6,marks:[0,1.5,3,4.5,6]},
 {name:'両脚の屈伸',code:'COMPRESSION',duration:5,marks:[0,1.2,2.7,4.3,5]},
 {name:'片脚支持',code:'TRANSFER',duration:8,marks:[0,1.9,4,5.9,8]},
 ...weightScores,...walkClips,...runs,...boosts,...jumps
];
function driveClip(index,seconds,mode=2,stride=1,scale){
 if(index>=16)return jumpDrive(index,seconds,mode,stride,scale);
 if(index>=13)return boostDrive(index,seconds,mode,stride,scale);
 if(index>=10)return runDrive(index,seconds,mode,stride,scale);
 if(index>=7)return walkDrive(index,seconds,mode,stride);
 if(index>=4)return weightDrive(index,seconds,mode);
 const t=Math.min(labClips[index].duration,Math.max(0,seconds));
 const ease=(a,b)=>{const x=Math.max(0,Math.min(1,(t-a)/(b-a)));return x*x*x*(10+x*(6*x-15))};
 const pulse=(a,b,c,d)=>ease(a,b)*(1-ease(c,d));
 let turn=0,sink=0,ready=0,load=0,raise=0;
 if(index===0){
  ready=pulse(0,1.14,10.28,12);
  turn=pulse(0,1.26,1.55,3.19)-pulse(1.8,3.31,3.5,4.9);
  sink=pulse(1.19,2.93,3.14,4.27);
 }else if(index===1){
  ready=pulse(0,.98,5.02,6);
  turn=pulse(0,1.45,1.67,3)-pulse(3,4.33,4.55,6);
 }else if(index===2){
  sink=pulse(0,1.18,1.43,2.47)+.77*pulse(2.64,3.72,3.99,5);
  ready=pulse(0,1,3.94,5);
 }else ready=pulse(0,1.04,6.99,8);
 if(index===0||index===3){
  const d=index===0?3.5:0;
  load=pulse(d,d+1.69,d+2.01,d+3.68)-pulse(d+3.68,d+5.49,d+5.86,d+7.98);
  raise=pulse(d+.98,d+1.84,d+2.06,d+2.96)+pulse(d+4.78,d+5.65,d+5.93,d+6.92);
 }
 const w=Math.abs(load),commands={
  neck:turn*21-14*load,nod:3*ready+5*sink,
  waist:turn*22+load*11,pitch:2*ready+10*sink+4*w,lean:-12*load
 };
 const targets={};
 for(const s of [-1,1]){
  const free=s*load<0?raise:0;
  commands['shoulder'+s]=ready*11+turn*s*21-22*free+15*s*load+14*sink;
  commands['spread'+s]=ready*8+s*turn*6+8*w+3*free;
  commands['elbow'+s]=36*ready-22*turn*s+27*free+13*sink;
  commands['twist'+s]=-8*ready-11*sink;
  commands['grip'+s]=Math.min(1,.49*ready+.44*sink+.36*free+.21*Math.abs(turn))*100;
  commands['wrist'+s]=-9*ready-8*free;
  targets[s]={lift:.217*free,step:.174*free,pitch:9*free};
 }
 return {commands,targets,offset:[.37*load,-.173*sink-.184*w-.016*ready,-.109*sink-.048*w]};
}
