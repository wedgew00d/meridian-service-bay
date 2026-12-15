// AT-12 adapter. Bind-space locations are shared with the procedural builders.
// The extended test fixture lengthens the two leg segments only, never the shoe.
function at12Profile(ratio=1,slim=false){
 const scale=(hipL[1]-ankleL[1])*ratio,dy=scale-(hipL[1]-ankleL[1]);
 const lift=([x,y,z])=>[x,y+dy,z];
 const stretch=([x,y,z])=>[x,ankleL[1]+ratio*(y-ankleL[1]),z];
 const q={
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
 if(slim){
  // Movement keeps the original metre and tick. These are real bind centres,
  // not a scale on the render root. The ankle and sole share the new pad.
  const h=q.dy+=.49;
  q.id='AT-12 S';q.slim=true;q.track=1.45;
  q.pad=[.962*.831,1.63*.862,.398*.862];
  q.centres={hip:[.896,6.537+h,-.094],
   knee:[1.737,.788+3.46*ratio+.263,.379],ankle:[2.36,.788,.071],sole:[2.36,0,.071],
   waist:[0,6.87+h,-.1],neck:[0,10.856+h,.192],
   shoulder:[2.96,9.895+h,-.123],elbow:[3.675,7.715+h,-.053],
   wrist:[4.05,5.49+h,.481],grip:[4.159,4.786+h,.676]};
 }
 return q;
}
// Build a bind-to-bind map for each rigid link. Both ends must coincide
// with the new centres after stretching along the link, not along global Y.
function slimBinds(T,c){
 const result={},M=()=>new T.Matrix4(),Q=()=>new T.Quaternion();
 const P=(v,s)=>new T.Vector3(s*v[0],v[1],v[2]);
 for(const s of [-1,1]){
  function link(key,a,b,from,to,width){
   const x=P(a,s),y=P(c[from],s);
   const v=P(b,s).sub(x),w=P(c[to],s).sub(y);
   const Y=new T.Vector3(0,1,0),stretch=w.length()/v.length();
   const f=Q().setFromUnitVectors(Y,w.normalize()),g=Q().setFromUnitVectors(v.normalize(),Y);
   result[key+s]=M().makeTranslation(y.x,y.y,y.z).multiply(M().makeRotationFromQuaternion(f))
    .scale(new T.Vector3(width,stretch,width)).multiply(M().makeRotationFromQuaternion(g))
    .multiply(M().makeTranslation(-x.x,-x.y,-x.z));
  }
  link('thigh',kneeL,hipL,'knee','hip',.906);
  link('shin',ankleL,kneeL,'ankle','knee',.917);
  link('arm',elbowA,shoulderA,'elbow','shoulder',.968);
  link('fore',wristA,elbowA,'wrist','elbow',.914);
  result['hand'+s]=M().makeTranslation(s*c.wrist[0],c.wrist[1],c.wrist[2])
   .scale(new T.Vector3(.96,.96,.96)).multiply(M().makeTranslation(-s*wristA[0],-wristA[1],-wristA[2]));
  const a=P(c.ankle,s);
  result['shoe'+s]=M().makeTranslation(a.x,a.y,a.z).multiply(M().makeRotationY(s*.204))
   .scale(new T.Vector3(.831,a.y/ankleL[1],.862)).multiply(M().makeRotationY(-s*.204))
   .multiply(M().makeTranslation(-s*ankleL[0],-ankleL[1],-ankleL[2]));
 }
 return result;
}
function bindAtlas(T,profile){
 const tr=y=>new T.Matrix4().makeTranslation(0,y,0);
 const stretch=tr(ankleL[1]).multiply(new T.Matrix4().makeScale(1,profile.ratio,1)).multiply(tr(-ankleL[1]));
 const raised=tr(profile.dy),base=profile.slim?slimBinds(T,profile.centres):{};
 return function apply(frame,pose,axes,model){
  const m=frame.transforms;
  pose.pelvis=m.pelvis.clone().multiply(raised);
  pose.trunk=m.waist.clone().multiply(raised);
  model.head.position.copy(frame.joints.neck);
  model.head.quaternion.setFromRotationMatrix(m.neck);
  for(const s of [-1,1]){
   pose['thigh'+s]=m['hip'+s].clone().multiply(base['thigh'+s]||stretch);
   pose['shin'+s]=m['knee'+s].clone().multiply(base['shin'+s]||stretch);
   pose['shoe'+s]=profile.slim?m['ankle'+s].clone().multiply(base['shoe'+s]):m['ankle'+s];
   pose['vent'+s]=pose['arm'+s]=m['shoulder'+s].clone().multiply(base['arm'+s]||raised);
   pose['socket'+s]=pose['fore'+s]=m['elbow'+s].clone().multiply(base['fore'+s]||raised);
   let hand=pose['hand'+s]=m['wrist'+s].clone().multiply(base['hand'+s]||raised);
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
