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
 const t=p.time,y=p.camYaw;
 const az=y+Math.PI+(film?1.25-.39*gaitEase(t/1.77)+1.65*gaitEase((t-2.43)/2.42):cockpit.az);
 const along=film?0:1.74*Math.min(1,cam.aspect*.72);
 const f=p.streak,speed=gaitSat(p.v/30);
 const distance=18.7+2.55*speed;
 const punch=1.17*Math.sin(p.land*22)*Math.exp(-8*p.land)*p.hit;
 const height=5.68+(lab.ratio-1)*2.81+.84*p.y-.37*punch;
 const center=V(-Math.cos(y)*along,height,Math.sin(y)*along);
 const elev=film?.04+.2*gaitEase((t-.97)/1.32)-.32*gaitEase((t-2.86)/1.65):.189+p.tiltCam;
 const el=Math.max(Math.asin((.96-height)/distance),elev);
 const size=Math.max((film?17.95:20.42+gaitSat((590-innerHeight)/250)*2.4)+
  (lab.ratio-1)*6+speed*1.8+1.65*f,14.7/cam.aspect);
 cam.position.copy(center).addScaledVector(V(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)),distance);
 cam.lookAt(center);
 cam.rotateZ((-.025*p.bank-.016*p.turn)*(.6+.4*speed));
 cam.fov=2*Math.atan(size/(2*distance))*180/Math.PI;
 cam.updateProjectionMatrix();uniforms.shotFocus.value=distance;dirty=true;
}
const rangeBindings={...pilotBindings,KeyA:'left',KeyD:'right',ArrowLeft:'left',ArrowRight:'right',KeyW:'ahead',KeyS:'aft',ArrowUp:'ahead',ArrowDown:'aft',KeyQ:'ccw',KeyE:'cw'};
const rangeViews=[0,1.18,Math.PI];
function rangeKeys(keys){
 const side=Number(keys.has('right'))-Number(keys.has('left'))+cockpit.side;
 const forward=Number(keys.has('ahead'))-Number(keys.has('aft'))+cockpit.forward;
 const turn=Number(keys.has('cw'))-Number(keys.has('ccw'));
 return {side,forward,turn,look:cockpit.look,run:keys.has('run')||cockpit.sprint,
  jump:cockpit.jump,jumpHeld:keys.has('jump'),boost:cockpit.boost};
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
  if(cockpit.stickId!=null)return;
  e.preventDefault();if(paused)pilotPause(false);
  cockpit.stickId=e.pointerId;stick.setPointerCapture(e.pointerId);move(e);
 };
 stick.onpointermove=move;
 stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=e=>{
  if(e.pointerId===cockpit.stickId)releaseRangeStick();
 };
 root.onpointerdown=e=>{
  if(!cockpit.field||cockpit.pan||e.target.closest('button,select,#rangeStick')||paused)return;
  e.preventDefault();root.setPointerCapture(e.pointerId);
  cockpit.pan={id:e.pointerId,x:e.clientX,y:e.clientY};
 };
 root.onpointermove=e=>{
  const ptr=cockpit.pan;if(ptr?.id!==e.pointerId||!lab.pilot)return;
  cockpit.look+=(e.clientX-ptr.x)*Math.max(.005,4.5/innerWidth);
  const p=lab.pilot;p.tiltCam=Math.max(-.399,Math.min(.49,p.tiltCam+(e.clientY-ptr.y)*1.41/innerHeight));
  ptr.x=e.clientX;ptr.y=e.clientY;
 };
 root.onpointerup=root.onlostpointercapture=root.onpointercancel=e=>{
  if(cockpit.pan?.id===e.pointerId)cockpit.pan=null;
 };
 root.oncontextmenu=e=>e.preventDefault();
}
function releaseRangeStick(){
 cockpit.stickId=null;cockpit.side=cockpit.forward=0;cockpit.sprint=false;
 $('rangeKnob').style.transform='';$('rangeStick').classList.remove('fast');
}
