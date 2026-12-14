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
 if(field){
  cockpit.yard??=buildRange();
  cockpit.yard.yard.add(model.root,pack.root);
 }else if(cockpit.yard){
  scene.add(model.root,pack.root);model.root.rotation.y=.414;
 }
 cam.far=uniforms.farZ.value=field?680:225;
 uniforms.trailCount.value=uniforms.rangeMode.value=0;
 lastShadow=-1000;
}
function rangeCamera(p,film){
 const t=p.time,y=p.camYaw,fx=cockpit.motion?1:0;
 const recoil=fx*p.impulse*(1-Math.exp(-p.impulseAge*55))*Math.exp(-p.impulseAge*6);
 const land=fx*p.hit*Math.sin(29*p.land)*Math.exp(-9*p.land);
 const brake=fx*p.stopPower*Math.sin(19*p.stopAge)*Math.exp(-6.4*p.stopAge);
 const blend=gaitEase(p.lockMix),portrait=gaitSat((1.2-cam.aspect)/.68);
 // Frame the pilot left and the contact right. The shoulder offset is
 // world-space, not an asymmetric crop, so the reflected camera matches.
 const yaw=y+cockpit.az*(1-blend)+blend*(.505-.19*portrait+.27*p.nearFocus+p.panBias);
 const az=yaw+Math.PI;
 const along=(1-blend)*1.74*Math.min(1,cam.aspect*.72)+blend*(5.9-2.53*portrait);
 const f=p.streak,speed=gaitSat(p.v/30);
 const distance=18.7+2.55*speed+blend*p.nearFocus*1.6;
 const punch=1.45*land+.45*brake;
 const height=5.68+(lab.ratio-1)*2.81+.84*p.y-.37*punch;
 const center=V(-Math.cos(yaw)*along,height,Math.sin(yaw)*along);
 // The rig follows the input immediately. The boom trails acceleration,
 // then passes the stopping point by a small, bounded amount.
 center.x+=fx*(p.followX-p.vx)*.037-p.kickX*recoil*.56;
 center.z+=fx*(p.followZ-p.vz)*.037-p.kickZ*recoil*.56;
 center.y+=.21*recoil-.19*brake;
 const lockEl=Math.min(.68,Math.max(.005,.226+p.aimPitch*.79+p.tiltCam*.24));
 const elev=(.189+p.tiltCam)*(1-blend)+lockEl*blend;
 const el=Math.max(Math.asin((.96-height)/distance),elev);
 const size=Math.max((20.42+gaitSat((590-innerHeight)/250)*2.4+blend*1.25)+
  (lab.ratio-1)*6+speed*1.66+fx*(1.39*f+3.75*recoil-.51*brake),14.7/cam.aspect+fx*recoil*1.8);
 cam.position.copy(center).addScaledVector(V(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)),distance);
 cam.lookAt(center);
 if(fx){
  cam.rotateZ((-.029*p.bank-(.015-.009*blend)*p.turn)*(.6+.4*speed)-.029*p.bank*recoil+.005*land);
  cam.rotateX(.008*brake-.013*land);
 }
 cam.fov=2*Math.atan(size/(2*distance))*180/Math.PI;
 cam.updateProjectionMatrix();uniforms.shotFocus.value=distance;dirty=true;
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
 return {side,forward,turn,evade:cockpit.evade,...cockpit.stepInput,...cockpit.boostInput,look:cockpit.look,run:keys.has('run')||cockpit.sprint,
  jump:cockpit.jump,jumpHeld:keys.has('jump'),boost:cockpit.boost,boostHeld:keys.has('boost')};
}
function setupRange(){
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
 // With the left button held, pressing the right one is a pointermove.
 // A cancelled pointerdown can suppress the compatibility mousedown.
 const rightPress=e=>{
  if(e.pointerType!=='mouse'||e.button!==2||!(e.buttons&2)||!cockpit.active||e.target.closest('select'))return;
  e.preventDefault();
  if(paused)pilotPause(false);
  if(e.type==='pointerdown'&&!root.hasPointerCapture(e.pointerId))root.setPointerCapture(e.pointerId);
  cockpit.rightHeld=true;
  queueBoost();
 };
 // Chord release may also arrive as pointermove. Listen outside the
 // cockpit so the jet cannot stay latched when the mouse leaves a button.
 const rightRelease=e=>{
  if(cockpit.rightHeld&&e.pointerType==='mouse'&&(!(e.buttons&2)||e.type==='pointercancel')){
   cockpit.rightHeld=false;pilotKeys();
  }
 };
 for(const event of ['pointermove','pointerup','pointercancel'])addEventListener(event,rightRelease,true);
 root.addEventListener('pointerdown',rightPress,true);
 root.addEventListener('pointermove',rightPress,true);
 root.onpointerdown=e=>{
  if(e.pointerType==='mouse'&&e.button!==0)return;
  if(!cockpit.field||cockpit.pan||e.target.closest('button,select,#rangeStick')||paused)return;
  e.preventDefault();root.setPointerCapture(e.pointerId);
  cockpit.pan={id:e.pointerId,x:e.clientX,y:e.clientY};
 };
 root.onpointermove=e=>{
  const ptr=cockpit.pan;if(ptr?.id!==e.pointerId||!lab.pilot)return;
  if(e.pointerType==='mouse'&&!(e.buttons&1)){cockpit.pan=null;return}
  cockpit.look+=(e.clientX-ptr.x)*Math.max(.005,4.5/innerWidth);
  const p=lab.pilot;p.tiltCam=Math.max(-.399,Math.min(.49,p.tiltCam+(e.clientY-ptr.y)*1.41/innerHeight));
  ptr.x=e.clientX;ptr.y=e.clientY;
 };
 root.onpointerup=root.onlostpointercapture=root.onpointercancel=e=>{
  if(e.type==='lostpointercapture'&&e.pointerType==='mouse'&&(e.buttons&1))return;
  if(cockpit.pan?.id===e.pointerId)cockpit.pan=null;
 };
 root.oncontextmenu=e=>e.preventDefault();
}
function releaseRangeStick(){
 cockpit.stickId=null;cockpit.side=cockpit.forward=0;cockpit.sprint=false;
 $('rangeKnob').style.transform='';$('rangeStick').classList.remove('fast');
}
