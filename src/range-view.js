// Shared smoke pass for both controllable spaces. Store the full history even
// when hidden so comparing the render never changes the simulation.
function syncTrail(p){
 const u=uniforms,n=cockpit.trail?Math.min(p.history.length,32):0;
 u.trailCount.value=n;
 for(let i=0;i<n;i++){
  const e=p.history[p.history.length-1-i];
  u.trailA.value[i].set(e.x-(p.field?p.x:0),e.h,e.z-(p.field?p.z:0),(p.time-e.birth)/e.life);
  u.trailB.value[i].set(e.dx,e.dz,e.power,e.type);
 }
}
function setRange(field){
 uniforms.seaMode.value=0;
 uniforms.guardPulse.value.x=0;uniforms.scarCount.value=0;uniforms.breachAge.value=-1;
 if(cockpit.yard?.rival)cockpit.yard.rival.root.visible=false;
 if(field){
  cockpit.yard??=buildRange();
  cockpit.yard.yard.add(model.root,pack.root,flightKit.root,flightSkin.root,slimSkin.root);
 }else if(cockpit.yard){
  flightKit.root.removeFromParent();flightSkin.root.removeFromParent();slimSkin.root.removeFromParent();scene.add(model.root,pack.root);model.root.rotation.y=.414;
 }
 // Move the light frustum up without changing the sun angle or shadow texel size.
 const marine=field&&(cockpit.ocean||cockpit.sky||cockpit.front)&&!fitting.active;
 lampCam.position.set(-10.2,34,-11.7);lampCam.lookAt(0,4,0);
 lampCam.position.y+=field?12:0;
 if(marine){lampCam.position.set(20.7,25.8,-23.1);lampCam.lookAt(0,12,0)}
 lampCam.updateMatrixWorld();
 uniforms.sunVP.value.multiplyMatrices(lampCam.projectionMatrix,lampCam.matrixWorldInverse);
 cam.far=uniforms.farZ.value=field?680:225;
 uniforms.burstLight.value.w=uniforms.pulseSource.value.w=uniforms.pulseContact.value.w=0;
 uniforms.trailCount.value=uniforms.rangeMode.value=0;
 lastShadow=-1000;
}
function rangeCamera(p,film){
 const t=p.time,y=p.camYaw+(p.arena?.watchYaw||0),fx=cockpit.motion?1:0;
 const recoil=fx*p.impulse*(1-Math.exp(-p.impulseAge*55))*Math.exp(-p.impulseAge*6);
 const land=fx*p.hit*Math.sin(29*p.land)*Math.exp(-9*p.land);
 const brake=fx*p.stopPower*Math.sin(19*p.stopAge)*Math.exp(-6.4*p.stopAge);
 const blend=gaitEase(p.lockMix),portrait=gaitSat((1.2-cam.aspect)/.68);
 const high=gaitEase((p.y-3)/23);
 // A steep view compresses the two silhouettes on a phone. Widen the
 // framing and look across the line of travel near the target.
 const crossView=portrait*high*blend*(.15+.24*p.nearFocus);
 // Frame the pilot left and the contact right. The shoulder offset is
 // world-space, not an asymmetric crop, so the reflected camera matches.
 const gunView=fx*gaitEase(p.combat.frame)*gaitEase((cam.aspect-.55)/.96);
 const maxYaw=p.mission?.gunNear??(p.focus>=0?1-gaitEase((kiteRange(p)-48)/55):0);
 const finishView=fx&&p.ace&&fullBurst(p)?gaitEase((t-p.ace.finish-.24)/.48):0;
 const free=gaitEase(p.mission?.freeSight||0)*(1-blend);
 const yaw=y-(p.cruise?(p.front?-.055:.103)*(1-portrait):0)+free*(.29-.16*portrait)+finishView*blend*(.197-.117*portrait)+blend*gunView*(.13+.21*maxYaw-.185*gaitEase(p.mission?.heavySight||0))+cockpit.az*(1-blend)+blend*(.505-.19*portrait+.27*p.nearFocus+p.panBias)+crossView;
 const az=yaw+Math.PI;
 const transit=p.mission?.nav?gaitEase((t-p.mission.entry)/.69)*gaitEase((p.mission.distance-66)/48):0;
 const along=(1-blend)*((p.outdoors?(p.cruise?(p.front?11.42:10.5)-((p.sky||p.front)?7.9*portrait:0):4.4):1.74)+transit*(p.outdoors?4.69:6.15)+4.82*free)*Math.min(1,cam.aspect*.72)+blend*(5.9-2.53*portrait);
 const f=p.streak,speed=gaitSat(p.v/30),rush=gaitSat((p.v-29)/29);
 const distance=18.7+(p.outdoors?(p.cruise?5.2:2.6):0)+3.8*high+2.55*speed+1.25*rush+blend*p.nearFocus*1.6;
 const punch=1.45*land+.45*brake;
 const raised=gaitEase(p.dynamics.framing);
 // In a close aerial exchange leave clearance for the rival's head.
 const lift=p.ace&&p.focus===0?blend*gaitEase((26-kiteRange(p,0))/11)*
  Math.max(0,Math.min(8,p.ace.unit.y-p.y-.5))*(!p.ace.result?1:gaitEase(1-(t-p.ace.finish)/.35)):0;
 const height=5.68+(p.outdoors?1.03:0)+lift*.51+raised*(1.34+.84*portrait)+(lab.ratio-1)*2.81+(p.front?1:.84+.12*high)*p.y-.37*punch;
 const center=V(-Math.cos(yaw)*along,height,Math.sin(yaw)*along);
 // The rig follows the input immediately. The boom trails acceleration,
 // then passes the stopping point by a small, bounded amount.
 center.x+=fx*Math.max(-1.4,Math.min(1.4,(p.followX-p.vx)*.032))-p.kickX*recoil*.56;
 center.z+=fx*Math.max(-1.4,Math.min(1.4,(p.followZ-p.vz)*.032))-p.kickZ*recoil*.56;
 center.y+=.21*recoil-.19*brake;
 const lockEl=Math.min(1.11,Math.max(.005,.226+p.aimPitch*.79+p.tiltCam*.24));
 const cruiseLift=transit*(1-portrait)*.109;
 const marine=p.front?(p.cruise?.155:.112)*(1-high)*(1-.7*portrait):p.city?-(p.cruise?.164:.089)*(1-.56*high):p.sky?.016*(1-high):p.outdoors?.124*(1-high)*(1-portrait*.73):0;
 const elev=(.189+.24*high+p.tiltCam-cruiseLift-marine*(1-.8*transit))*(1-blend)+(lockEl-marine*.52)*blend;
 // At altitude the entire boom clears the deck. Keep the floor constraint
 // in the asin domain even when the pilot is higher than the boom length.
 const minPitch=Math.asin(Math.max(-1,Math.min(1,(.96-height)/distance)));
 const el=Math.max(minPitch,elev);
 const size=Math.max((20.42+(p.outdoors?(p.cruise?5.9:2.1):0)+gaitSat((590-innerHeight)/250)*2.4+blend*1.25)+
  (lab.ratio-1)*6+speed*1.66+rush*2.15+high*3.1+fx*(1.39*f+3.75*recoil-.51*brake),(14.7+portrait*high*5.3)/cam.aspect+fx*recoil*1.8);
 cam.position.copy(center).addScaledVector(V(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)),distance);
 cam.lookAt(center);
 if(fx){
  cam.rotateZ((-.029*p.bank-(.015-.009*blend)*p.turn)*(.6+.4*speed)-.029*p.bank*recoil+.005*land);
  // One damped beat on the first impact, then one per eight pulses.
  const age=p.time-p.combat.accent;
  const beat=Math.sin(54*age)*Math.exp(-age*21);
  cam.rotateX(.008*brake-.013*land-.0044*beat);
  cam.rotateZ(.002*beat);
  if(p.duel){
   const t=p.time-p.duel.lastHit;
   const a=(p.duel.lastHull===p.duel.lastHit?.014:.007)*Math.exp(-t*11);
   cam.rotateX(a*Math.sin(39*t));cam.rotateZ(a*.8*p.duel.hitDir*Math.sin(32*t));
  }
  if(p.arena){
   const t=p.time-p.arena.lastBlast;
   const shake=p.mission?.rush&&!p.ace ? .32 : 1;
   cam.rotateX(shake*.013*Math.sin(36*t)*Math.exp(-t*9));
   cam.rotateZ(shake*.008*Math.sin(28*t)*Math.exp(-t*11));
  }
  if(p.site){
   const hit=p.site.events.at(-1);
   if(hit&&hit.kind==='ram'){
    const a=t-hit.birth;
    cam.rotateX(.010*Math.sin(49*a)*Math.exp(-a*15));
   }
  }
  if(p.impact?.enabled)impactCamera(p,cam);
  const ray=p.combat.beam;
  if(ray?.start){
   const age=(ray.tick-beamDelay)*rangeStep;
   cam.rotateX(.014*Math.sin(age*35)*Math.exp(-age*12));
  }
 }
 const cutAge=p.time-p.combat.cutAt;
 const cutKick=fx*(p.impact?.enabled?.60:1)*(p.combat.cutPower===32?2.05:1.23)*Math.exp(-cutAge*12);
 if(cutKick>.01)cam.rotateZ(.012*cutKick*Math.sin(cutAge*49));
 const blast=p.combat.beam;
 const bump=fx&&blast?.start?1.7*Math.exp(-(blast.tick-beamDelay)*rangeStep*9):0;
 // Reserve space for the outside pair on narrow screens. Ease back only
 // after the final pair has curved inward, even if the target changes.
 const room=1+.27*gaitEase((.9-cam.aspect)/.4)*gaitEase(p.combat.fanView);
 cam.fov=2*Math.atan((size*room+lift*.77+bump+cutKick+raised*2.95)/(2*distance))*180/Math.PI;
 if(fx&&p.ace&&fullBurst(p))burstCamera(p,cam);
 if(fx&&p.mission?.approach){
  const q=t-p.mission.approach.at;
  // Give the incoming silhouette headroom, then restore the same tracking
  // camera as the duel takes over. The orbit and input never change owners.
  cam.rotateX(.083*gaitEase((q+1.30)/.65)*(1-gaitEase((q-.59)/.72)));
 }
 if(fx&&p.front&&p.district?.active){
  const hit=p.district.drops.at(-1)?.fall;
  if(hit){
   const age=p.time-hit.birth;
   const a=Math.min(1,50/(Math.hypot(hit.x-p.x,hit.z-p.z)+1));
   const j=age-hit.duration;
   const k=a*(.004*Math.exp(-age*4)+(j<0?0:.009*Math.exp(-j*4.3)));
   cam.rotateX(k*Math.sin(58*age));cam.rotateZ(k*.41*Math.sin(71*age));
  }
 }
 if(p.titan)eclipseCamera(p);
 else if(p.mission)launchCamera(p);
 if(p.front)streetCamera(p,cam);
 cam.updateProjectionMatrix();
 uniforms.shotFocus.value=p.front?distance*Math.max(.5,p.boom??1):distance;
 dirty=true;
}
function queueQuick(){
 const i=pilotKeys();
 cockpit.quickInput={quick:true,quickSide:i.side,quickForward:i.forward};
}
function queueBoost(){
 cockpit.boost=true;
 if(cockpit.field){
  const input=pilotKeys();
  cockpit.boostInput={boostSide:input.side,boostForward:input.forward};
 }
}
function queueStep(){
 const input=pilotKeys();
 cockpit.evade=true;cockpit.stepInput={stepSide:input.side,stepForward:input.forward};
}
const rangeBindings={KeyZ:'evade',...pilotBindings,KeyA:'left',KeyD:'right',ArrowLeft:'left',ArrowRight:'right',KeyW:'ahead',KeyS:'aft',ArrowUp:'ahead',ArrowDown:'aft',KeyQ:'ccw',KeyE:'cw'};
const rangeViews=[0,1.18,Math.PI];
function rangeKeys(keys){
 const side=Number(keys.has('right'))-Number(keys.has('left'))+cockpit.side+pilotPad.side;
 const forward=Number(keys.has('ahead'))-Number(keys.has('aft'))+cockpit.forward+pilotPad.forward;
 const turn=Math.max(-1,Math.min(1,Number(keys.has('cw'))-Number(keys.has('ccw'))+pilotPad.turn));
 return {side,forward,turn,attack:cockpit.fire,attackHeld:keys.has('attack')||cockpit.attackPointer!=null,evade:cockpit.evade,evadeHeld:keys.has('evade'),...cockpit.stepInput,...cockpit.boostInput,look:cockpit.look,...cockpit.quickInput,run:cockpit.sprint,
  jump:cockpit.jump,jumpHeld:keys.has('jump'),boost:cockpit.boost,boostHeld:keys.has('boost')};
}
const unlockHoldMs=360;
function cancelAimHold(ptr){
 if(ptr?.timer==null)return;
 clearTimeout(ptr.timer);ptr.timer=null;
 $('kiteLock').classList.remove('releasing');
}
function setupRange(){
 $('kiteLock').style.setProperty('--release-ms',unlockHoldMs+'ms');
 const stick=$('rangeStick'),root=$('cockpit');
 const move=e=>{
  if(e.pointerId!==cockpit.stickId)return;
  const r=stick.getBoundingClientRect(),d=r.width*.345;
  const [x,y]=radialClamp((e.clientX-r.left-r.width/2)/d,(e.clientY-r.top-r.height/2)/d);
  const length=Math.hypot(x,y),power=gaitSat((length-.105)/.82)/(length||1);
  cockpit.side=x*power;cockpit.forward=-y*power;
  cockpit.sprint=length>.948;
  $('rangeKnob').style.transform='translate('+x*d+'px,'+y*d+'px)';
  stick.classList.toggle('fast',cockpit.sprint);
 };
 stick.onpointerdown=e=>{
  if(e.pointerType==='mouse'&&e.button!==0)return;
  if(cockpit.stickId!=null)return;
  e.preventDefault();if(paused)pilotPause(false);
  cockpit.stickId=e.pointerId;stick.setPointerCapture(e.pointerId);move(e);
 };
 stick.onpointermove=move;
 stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=e=>{
  if(e.pointerId===cockpit.stickId)releaseRangeStick();
 };
 const canAim=e=>!missionMenu(lab.pilot)&&cockpit.active&&cockpit.field&&!paused&&
  !e.target.closest('button,select,#rangeStick,.pbrand,#courseBox,.track,.pnav');
 const unlock=ptr=>{
  if(ptr.held)return;
  ptr.held=true;
  if(lab.pilot.focus>=0||lab.pilot.autoFocus)pilotFocus(-1);
 };
 const startAim=e=>{
  if(!canAim(e)||cockpit.pan)return;
  e.preventDefault();root.setPointerCapture(e.pointerId);
  const x=e.clientX,y=e.clientY;
  // Latch on press so the pilot can move during the click. A drag is
  // always a camera adjustment, even if it comes back to its origin.
  const p=lab.pilot,mouse=e.pointerType==='mouse',hit=pickKite(x,y,!mouse);
  const ptr=cockpit.pan={id:e.pointerId,x,y,drag:false,slop:e.pointerType==='touch'?13:6,
   hit:mouse&&hit<0&&p.focus<0?nearestKite(p):hit,mouse,since:e.timeStamp};
  if(mouse){
   $('kiteLock').classList.add('releasing');
   ptr.timer=setTimeout(()=>{
    cancelAimHold(ptr);
    if(cockpit.pan===ptr&&!ptr.drag&&!paused)unlock(ptr);
   },unlockHoldMs);
  }
 };
 const finishAim=(e,release)=>{
  const ptr=cockpit.pan;
  if(ptr?.id!==e.pointerId)return;
  cancelAimHold(ptr);cockpit.pan=null;
  if(!release||paused||ptr.drag||ptr.held||
     Math.hypot(e.clientX-ptr.x,e.clientY-ptr.y)>ptr.slop)return;
  const elapsed=e.timeStamp-ptr.since;
  // A busy frame may defer the timer until after pointerup.
  if(ptr.mouse&&elapsed>=unlockHoldMs){unlock(ptr);return}
  if(!ptr.mouse&&elapsed>460)return;
  if(ptr.hit>=0)pilotFocus(ptr.hit);
  else if(ptr.mouse)pilotChange('cycle');
 };
 // Latch short clicks even when both edges fall between rendered frames.
 // Record that state separately. A second button on one mouse sends
 // pointermove rather than another pointerdown, in either press order.
 const mouseButtons=e=>{
  if(e.button===0&&(e.buttons&1)&&canAim(e)){
   cockpit.attackPointer=e.pointerId;cockpit.fire=true;
   root.setPointerCapture(e.pointerId);
  }
  if(cockpit.attackPointer===e.pointerId&&!(e.buttons&1))cockpit.attackPointer=null;
  if(e.button===2){
   if(e.buttons&2)startAim(e);
   else finishAim(e,true);
  }
 };
 root.onpointerdown=e=>e.pointerType==='mouse'?mouseButtons(e):startAim(e);
 root.onpointermove=e=>{
  if(e.pointerType==='mouse'){
   cockpit.hover=canAim(e)?{x:e.clientX,y:e.clientY}:null;
   mouseButtons(e);
   if(cockpit.field&&lab.pilot&&!cockpit.pan)kiteHover(lab.pilot);
  }
  const ptr=cockpit.pan;if(ptr?.id!==e.pointerId||!lab.pilot)return;
  if(ptr.mouse&&!(e.buttons&2)){finishAim(e,false);return}
  if(!ptr.drag&&Math.hypot(e.clientX-ptr.x,e.clientY-ptr.y)<=ptr.slop)return;
  cancelAimHold(ptr);ptr.drag=true;
  cockpit.look+=(e.clientX-ptr.x)*Math.max(.005,4.5/innerWidth);
  const p=lab.pilot;p.tiltCam=Math.max(-.399,Math.min(.49,p.tiltCam+(e.clientY-ptr.y)*1.41/innerHeight));
  ptr.x=e.clientX;ptr.y=e.clientY;
 };
 root.onpointerup=e=>e.pointerType==='mouse'?mouseButtons(e):finishAim(e,true);
 root.onlostpointercapture=root.onpointercancel=e=>{
  if(cockpit.attackPointer===e.pointerId){
   cockpit.attackPointer=null;
   if(lab.pilot?.combat)clearCharge(lab.pilot.combat);
  }
  finishAim(e,false);
 };
 root.onpointerleave=()=>{cockpit.hover=null};
 root.addEventListener('wheel',e=>{
  if(!canAim(e)||e.ctrlKey||!e.deltaY)return;
  e.preventDefault();
  if(e.timeStamp-cockpit.wheelTime<145)return;
  cockpit.wheelTime=e.timeStamp;
  pilotFocus(kiteDirection(lab.pilot,Math.sign(e.deltaY)));
 },{passive:false});
 root.oncontextmenu=e=>e.preventDefault();
}
function releaseRangeStick(){
 cockpit.stickId=null;cockpit.side=cockpit.forward=0;cockpit.sprint=false;
 $('rangeKnob').style.transform='';$('rangeStick').classList.remove('fast');
}
