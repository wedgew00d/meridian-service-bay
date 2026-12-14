// Keep the clip inspector's clock, settings and manual joint overrides intact.
const cockpit={active:false,keys:new Set(),touch:new Map(),view:0};
const pilotNames={idle:'待機',walk:'歩行',run:'走行',boost:'ブースト',brake:'制動',launch:'踏み切り',
 rise:'上昇',apex:'頂点',fall:'降下',land:'着地',dash:'空中噴射',limit:'移動限界'};
const pilotBindings={KeyA:'back',ArrowLeft:'back',KeyD:'go',ArrowRight:'go',ShiftLeft:'run',ShiftRight:'run',Space:'jump',KeyX:'boost'};
function pilotKeys(){
 const holds=new Set([...cockpit.keys].map(k=>pilotBindings[k]).concat([...cockpit.touch.values()]));
 for(const el of document.querySelectorAll('#cockpit [data-key]'))el.classList.toggle('held',holds.has(el.dataset.key));
 return {axis:Number(holds.has('go'))-Number(holds.has('back')),run:holds.has('run'),jump:cockpit.jump,boost:cockpit.boost};
}
function pilotClear(){
 cockpit.keys.clear();cockpit.touch.clear();cockpit.boost=cockpit.jump=false;pilotKeys();
}
function pilotCamera(){
 const p=lab.pilot,j=p.pose.walk.jump,film=cockpit.record;
 const az=film?-.99+.94*gaitEase((p.time-.46)/3.33):cockpit.az;
 const el=film?.04-.13*gaitEase(p.time/3):cockpit.el;
 const short=gaitSat((570-innerHeight)/225);
 const center=V(0,5.35+(lab.ratio-1)*2.81+.71*(j?.height||0)-.11*Math.sin(29*p.land)*p.hit*Math.exp(-8*p.land),0);
 center.z=p.look;center.applyQuaternion(model.root.quaternion).add(model.root.position);
 const ray=V(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el));
 const edge=(o,v,a,b)=>Math.abs(v)<.001?100:((v>0?b:a)-o)/v;
 const d=Math.min(18.8,edge(center.x,ray.x,-9.8,9.8),edge(center.z,ray.z,-17.4,22.15));
 const size=Math.max((film?18.91:19.68+short*2.65)+(lab.ratio-1)*6+Math.max(0,14-d)*.59,14.14/cam.aspect);
 cam.position.copy(center).addScaledVector(ray,d);
 cam.lookAt(center);cam.fov=2*Math.atan(size/(2*d))*180/Math.PI;cam.updateProjectionMatrix();
 uniforms.shotFocus.value=d;dirty=true;
}
function pilotHUD(){
 const p=lab.pilot,state=pilotStatus(p),speed=Math.abs(p.v)*3.6;
 const label=(id,str)=>{if($(id).textContent!==str)$(id).textContent=str};
 const airborne=p.act==='jump',ready=airborne?!p.airUsed&&p.age<1.51:p.jetCool<=0;
 label('pilotPhase',paused?'一時停止':pilotNames[state]);
 label('pilotCode',paused?'PAUSE':state.toUpperCase());
 label('pilotSpeed',speed.toFixed(1));label('pilotHeight',(p.pose.walk.jump?.height||0).toFixed(2));
 label('pilotThrust',airborne?'空中噴射':'ブースト');
 label('pilotView',['斜め','側面','正面'][cockpit.view]);
 label('pilotRatio',lab.ratio===1.16?'脚長 +16%':'AT–12');
 label('pilotRange',p.z.toFixed(1)+' m');
 $('pilotPause').setAttribute('aria-label',paused?'再開':'一時停止');
 $('cockpit').classList.toggle('hold',paused);
 $('pilotBoost').classList.toggle('charging',!ready);
 $('pilotBoost').style.setProperty('--ready',(ready?100:airborne?0:100*(1-p.jetCool/1.29))+'%');
 $('pilotMarker').style.left=(p.z/pilotLimit+1)*50+'%';
 $('pilotSound').setAttribute('aria-pressed',$('sound').getAttribute('aria-pressed'));
}
function pilotFrame(){
 const p=lab.pilot;
 lab.t=p.time;clock=p.time+1.2;
 lab.frame=lab.rig.sample(()=>p.pose,lab.t,{},true);
 placeUnit(p.z);pilotCamera();syncSoles();pilotHUD();
}
function pilotUpdate(dt){
 const p=lab.pilot;
 const input=pilotKeys();
 pilotAdvance(p,input,dt);cockpit.jump=cockpit.boost=false;
 const az=[-.39,-1.157,.30][cockpit.view];
 const follow=1-Math.exp(-7*dt);
 cockpit.az+=(az-cockpit.az)*follow;
 cockpit.el+=([-.036,.067,-.071][cockpit.view]-cockpit.el)*follow;
 pilotFrame();
}
function pilotReset(){
 pilotClear();lab.pilot=pilotState(lab.rig.profile.scale);
 paused=false;prev=performance.now();pilotFrame();
}
function enterPilot(){
 if(cockpit.active)return;
 if(!lab.active)enterLab();
 if(!lab.active)return;
 cockpit.prior={...lab};cockpit.paused=paused;
 Object.assign(cockpit,{active:true,view:0,az:-.39,el:-.036,record:false});
 Object.assign(lab,{index:16,lock:true,rate:1,exhaust:true,wash:true});
 $('labRoot').hidden=true;$('cockpit').hidden=false;document.activeElement?.blur();
 pilotReset();
}
function exitPilot(bay=false){
 if(!cockpit.active)return;
 pilotClear();cockpit.active=false;cockpit.record=false;delete lab.pilot;
 Object.assign(lab,cockpit.prior);paused=cockpit.paused;
 $('cockpit').hidden=true;$('labRoot').hidden=false;
 if(bay)leaveLab();else{seekLab(lab.t);prev=performance.now()}
}
function pilotPause(value=!paused){
 if(!cockpit.active)return;
 pilotClear();paused=value;prev=performance.now();pilotHUD();dirty=true;
}
function pilotChange(action){
 if(action==='pause')pilotPause();
 if(action==='reset')pilotReset();
 if(action==='lab')exitPilot();
 if(action==='bay')exitPilot(true);
 if(action==='sound'){sound().then(()=>{if(cockpit.active)pilotHUD()});return}
 if(action==='view'){
  cockpit.view=(cockpit.view+1)%3;
  if(paused){cockpit.az=[-.39,-1.157,.30][cockpit.view];cockpit.el=[-.036,.067,-.071][cockpit.view];pilotFrame()}
 }
 if(action==='ratio'){
  const ratio=lab.ratio===1?1.16:1,profile=at12Profile(ratio);
  lab.ratio=ratio;lab.rig=createBiped(T,profile);lab.apply=bindAtlas(T,profile);
  lab.pilot.scale=profile.scale;pilotFrame();
 }
 if(cockpit.active)pilotHUD();
}
function pilotKey(e){
 if(e.altKey||e.ctrlKey||e.metaKey)return;
 const k=pilotBindings[e.code],action={Escape:'lab',KeyP:'lab',KeyQ:'view',KeyR:'reset',KeyL:'ratio',KeyM:'sound',KeyC:'pause',Enter:'pause'}[e.code];
 if(!k&&!action)return;
 e.preventDefault();
 if(e.repeat)return;
 if(action){pilotChange(action);return}
 if(paused)pilotPause(false);
 cockpit.keys.add(e.code);
 if(k==='jump'||k==='boost')cockpit[k]=true;
 pilotKeys();
}
function setupPilot(){
 $('openPilot').onclick=enterPilot;
 for(const b of document.querySelectorAll('#cockpit [data-action]'))b.onclick=()=>{b.blur();pilotChange(b.dataset.action)};
 for(const b of document.querySelectorAll('#cockpit [data-key]')){
  b.onpointerdown=e=>{
   e.preventDefault();
   if(paused)pilotPause(false);
   b.setPointerCapture(e.pointerId);
   const key=b.dataset.key;cockpit.touch.set(e.pointerId,key);
   if(key==='jump'||key==='boost')cockpit[key]=true;
   pilotKeys();
  };
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{cockpit.touch.delete(e.pointerId);pilotKeys()};
  b.oncontextmenu=e=>e.preventDefault();
 }
 addEventListener('keyup',e=>{if(cockpit.keys.delete(e.code))pilotKeys()});
 addEventListener('blur',()=>pilotPause(true));
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pilotPause(true)});
}
function pilotInfo(){
 if(!cockpit.active)return {active:false};
 const p=lab.pilot;
 return {active:true,paused,t:p.time,z:p.z,velocity:p.v,height:p.pose.walk.jump?.height||0,
  state:pilotStatus(p),ratio:lab.ratio,view:cockpit.view,steps:p.stepCount,landings:p.landings,low:[lab.frame.contacts[-1].low,lab.frame.contacts[1].low]};
}
function pilotTake(t){
 if(!cockpit.active)enterPilot();
 cockpit.record=true;
 const n=Math.round(t*120);
 if(!cockpit.tick||n<cockpit.tick){pilotReset();cockpit.tick=0}
 while(cockpit.tick<n)pilotAdvance(lab.pilot,pilotTape(cockpit.tick++),pilotStep);
 pilotFrame();render(clock,true);
}
