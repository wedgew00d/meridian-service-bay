// AT-12 adapter. Bind-space locations are shared with the procedural builders.
// The extended test fixture lengthens the two leg segments only, never the shoe.
function at12Profile(ratio=1){
 const scale=(hipL[1]-ankleL[1])*ratio,dy=scale-(hipL[1]-ankleL[1]);
 const lift=([x,y,z])=>[x,y+dy,z];
 const stretch=([x,y,z])=>[x,ankleL[1]+ratio*(y-ankleL[1]),z];
 return {
  id:ratio===1?'AT-12':'AT-12 L',scale,ratio,dy,forward:[0,0,1],
  track:1.49,toeOut:.204,pad:[.962,1.63,.398],
  centres:{hip:lift(hipL),knee:stretch(kneeL),ankle:ankleL.slice(),sole:[ankleL[0],0,ankleL[2]],
   waist:lift([0,6.87,-.1]),neck:lift([0,10.763,.147]),
   shoulder:lift(shoulderA),elbow:lift(elbowA),wrist:lift(wristA),grip:lift([4.08,5.04,.75])},
  limits:{waist:[-27,27],pitch:[-9,19],lean:[-14,14],neck:[-54,54],nod:[-16,20],
   shoulder:[-36,68],spread:[-4,39],elbow:[0,94],twist:[-22,28],
   wrist:[-28,28],roll:[-19,19],grip:[0,100],hip:[-20,62],knee:[0,96],ankle:[-23,49]},
  // Relative weights only, for a balance estimate rather than a rigid-body solve.
  mass:{trunk:32,pelvis:15,head:3,arm:4,fore:4,thigh:6,shin:6,foot:2}
 };
}
function bindAtlas(T,profile){
 const tr=y=>new T.Matrix4().makeTranslation(0,y,0);
 const stretch=tr(ankleL[1]).multiply(new T.Matrix4().makeScale(1,profile.ratio,1)).multiply(tr(-ankleL[1]));
 const raised=tr(profile.dy);
 return function apply(frame,pose,axes,model){
  const m=frame.transforms;
  pose.pelvis=m.pelvis.clone().multiply(raised);
  pose.trunk=m.waist.clone().multiply(raised);
  model.head.position.copy(frame.joints.neck);
  model.head.quaternion.setFromRotationMatrix(m.neck);
  for(const s of [-1,1]){
   pose['thigh'+s]=m['hip'+s].clone().multiply(stretch);
   pose['shin'+s]=m['knee'+s].clone().multiply(stretch);
   pose['shoe'+s]=m['ankle'+s];
   pose['vent'+s]=pose['arm'+s]=m['shoulder'+s].clone().multiply(raised);
   pose['socket'+s]=pose['fore'+s]=m['elbow'+s].clone().multiply(raised);
   let hand=pose['hand'+s]=m['wrist'+s].clone().multiply(raised);
   for(let j=0;j<4;j++){
    let parent=hand;
    for(let k=0;k<3;k++){
     const id='digit'+s+'_'+j+'_'+k,axis=axes[id];
     const a=frame.values['grip'+s]*.01*[.32,.51,.33][k];
     parent=pose[id]=parent.clone().multiply(axis).multiply(new T.Matrix4().makeRotationZ(-a)).multiply(axis.clone().invert());
    }
   }
  }
 };
}
