// The lab owns a separate clock and restores the viewer on exit.
const labCameraAngles=[0,.414,.414-Math.PI/2,.414+Math.PI];
const labClamp=(x,a,b)=>T.MathUtils.clamp(x,a,b);
function labCamera(){
 const {az,el,zoom,ratio}=lab;
 const side=Math.abs(Math.sin(az));
 const d=Math.min(18.9,10.0/Math.max(.01,side),15/Math.max(.01,-Math.cos(az)));
 // A fixed gate keeps the supporting foot stationary on screen. Include
 // outstretched hands on phones, and keep toes above the transport bar.
 const compact=innerHeight<580,film=!!lab.recording;
 const oblique=labClamp((side-.72)/.2,0,1);
 const short=labClamp((490-innerHeight)/150,0,1);
 const destination=V(0,5.37+(ratio-1)*2.8-(film?0:innerWidth<=559?.72:compact?.65+short*.43:.4),0);
 const depth=compact?18.9+2.15*short:16.9;
 const sidebars=innerWidth>960&&innerHeight>575&&cam.aspect>1.59;
 const clear=sidebars?1-2*(labClamp(innerWidth*.166,193,243)+labClamp(innerWidth*.022,16,44)+5)/innerWidth:1;
 const across=(sidebars?19.2:20.8)+oblique*2.1+(ratio-1)*3;
 const size=film?16.2:Math.max(depth+(ratio-1)*6+2.3*oblique,across/(cam.aspect*clear))/zoom;
 cam.position.set(Math.sin(az)*d*Math.cos(el),Math.max(.72-destination.y,d*Math.sin(el)),Math.cos(az)*d*Math.cos(el)).add(destination);
 cam.lookAt(destination);cam.fov=2*Math.atan(size/(2*d))*180/Math.PI;
 uniforms.shotFocus.value=d;cam.updateProjectionMatrix();dirty=true;
}
function labProfile(n){
 if(!lab.active)return;
 lab.ratio=n===1.16?n:1;
 const profile=at12Profile(lab.ratio);
 lab.rig=createBiped(T,profile);lab.apply=bindAtlas(T,profile);
 labCamera();seekLab(lab.t);
}
function enterLab(){
 if(lab.active||comp||projection.active)return;
 resetInput();
 const prior={pos:cam.position.clone(),yaw,pitch,fov,view,fly,clock,paused,tour,travel,mode,revision,
  autoTier,picking,restore:$('restore').hidden,help:$('help').hidden,manual:uniforms.manualFocus.value,
  focus:uniforms.shotFocus.value,diagnostic:uniforms.diagnostic.value};
 Object.assign(lab,{active:true,recording:false,prior,az:0,el:-.122,zoom:1,camId:0,lock:true,override:{},t:0,
  index:4,response:2,ghost:false,rate:1,repeat:true,chosen:'knee',side:-1,bones:false,balance:false,clean:false});
 setPick(false);tour=fly=false;paused=matchMedia('(prefers-reduced-motion: reduce)').matches;
 $('hud').hidden=$('help').hidden=$('restore').hidden=true;$('labRoot').hidden=false;
 clearTimeout(logTimer);$('toast').style.opacity=0;
 setVariant('full');assignFinish(false);
 uniforms.labActive.value=1;uniforms.manualFocus.value=uniforms.diagnostic.value=0;
 $('labRoot').classList.remove('clean');$('labRoot').dataset.drawer='';$('labRate').value='1';
 document.activeElement?.blur();lastShadow=-1000;
 labProfile(1);layout();chooseClip(4);prev=performance.now();
}
function leaveLab(){
 if(!lab.active)return;
 const s=lab.prior;
 lab.active=false;uniforms.labActive.value=0;
 $('labRoot').hidden=true;$('hud').hidden=false;$('restore').hidden=s.restore;$('help').hidden=s.help;
 resetInput();setVariant(s.revision);assignFinish(finishMode==='legacy');
 uniforms.manualFocus.value=s.manual;uniforms.shotFocus.value=s.focus;uniforms.diagnostic.value=s.diagnostic;
 ({yaw,pitch,fov,view,fly,clock,paused,tour,travel,mode,autoTier,picking}=s);
 uniforms.look.value=mode;cam.position.copy(s.pos);cam.rotation.set(pitch,yaw,0,'YXZ');
 canvas.style.cursor=picking?'crosshair':'';
 lastShadow=-1000;layout();focusUI();ui();wakeControls();prev=performance.now();
}
function seekLab(t){
 if(!lab.active||!Number.isFinite(t))return;
 lab.t=labClamp(t,0,labClips[lab.index].duration);
 lab.frame=lab.rig.sample(time=>driveClip(lab.index,time,lab.response),lab.t,lab.override,lab.lock);
 clock=lab.t+1.2;
 model.root.updateWorldMatrix(true,false);
 const mat=model.root.matrixWorld;
 for(const s of [-1,1]){
  const sole=lab.frame.contacts[s],pos=sole.centre.clone().applyMatrix4(mat);
  const dir=sole.forward.clone().transformDirection(mat);
  const d=Math.hypot(dir.x,dir.z)||1;
  uniforms[s<0?'padA':'padB'].value.set(pos.x,pos.z,dir.x/d,dir.z/d);
  uniforms.padHeights.value.setComponent(s<0?0:1,sole.low);
 }
 labLabels();dirty=true;
}
function tickLab(dt){
 const t=lab.t+dt*lab.rate,end=labClips[lab.index].duration;
 if(t>=end&&!lab.repeat)paused=true;
 seekLab(lab.repeat?t%end:t);
}
function stepLab(n){if(!lab.active)return;paused=true;seekLab((Math.round(lab.t*30)+n)/30)}
function setResponse(i){
 if(!lab.active||!Number.isInteger(i)||i<0||i>2)return;
 lab.response=i;seekLab(lab.t);
}
function chooseClip(index){
 if(!lab.active||!labClips[index])return;
 lab.index=index;lab.override={};lab.lock=true;markClip();seekLab(0);
}
function labView(i){
 if(!lab.active||!(i in labCameraAngles))return;
 Object.assign(lab,{camId:i,az:labCameraAngles[i],zoom:1,el:i<2?-.122:.014});
 labCamera();labLabels();
}
function labInfo(){
 if(!lab.active)return {active:false};
 const {t,index,ratio,frame,rate,repeat,lock,chosen,side}=lab;
 return {active:true,t,index,ratio,rate,repeat,paused,lock,chosen,side,response:lab.response,support:frame.support,values:frame.values,
  low:[-1,1].map(s=>frame.contacts[s].low),com:frame.centroid.toArray(),reach:frame.reach};
}
const labAPI={enter:enterLab,exit:leaveLab,seek:seekLab,step:stepLab,clip:chooseClip,response:setResponse,view:labView,
 profile:labProfile,info:labInfo,render:()=>{if(lab.active){render(clock,true);drawLabOverlay()}}};
const channels={
 waist:['腰の旋回','waist'],pitch:['前傾','waist'],lean:['側屈','waist'],neck:['首の旋回','neck'],nod:['首の上下','neck'],
 shoulder:['肩の前後','shoulder'],spread:['肩の開き','shoulder'],elbow:['肘の曲げ','elbow'],twist:['前腕のひねり','elbow'],
 wrist:['手首の曲げ','wrist'],roll:['手首の傾き','wrist'],grip:['手の握り込み','grip'],
 hip:['股関節の曲げ','hip'],knee:['膝の曲げ','knee'],ankle:['足首の曲げ','ankle']
};
const paired=k=>!['neck','waist'].includes(channels[k][1]);
const sideId=()=>paired(lab.chosen)?lab.side:'';
const legControl=k=>['hip','knee','ankle'].includes(k);
function labChoice(id,i){
 if($(id).dataset.index===String(i))return;
 $(id).dataset.index=i;
 Array.from($(id).children).forEach((b,n)=>b.setAttribute('aria-pressed',String(i===n)));
}
function labPlay(){
 if(paused&&lab.t>=labClips[lab.index].duration)seekLab(0);
 paused=!paused;labLabels();
}
function labClean(){
 lab.clean=!lab.clean;
 $('labRoot').classList.toggle('clean',lab.clean);
 $('labRoot').dataset.drawer='';dirty=true;
}
function labKey(e){
 if(e.metaKey||e.ctrlKey||e.altKey)return;
 if(e.code==='Escape'){
  if(lab.clean)labClean();
  else if($('labRoot').dataset.drawer)$('labRoot').dataset.drawer='';
  else leaveLab();
  return;
 }
 if(/^Digit[123]$/.test(e.code)&&lab.index>=4){setResponse(+e.code.slice(-1)-1);return}
 if(e.code==='KeyM'){if(!e.repeat)sound();return}
 if(e.code==='KeyH'){if(!e.repeat)labClean();return}
 if(e.target.nodeName==='SELECT'&&['Space','ArrowRight','ArrowLeft','ArrowDown','ArrowUp'].includes(e.code))return;
 if(e.target.id==='labValue'&&e.code.startsWith('Arrow'))return;
 if(['ArrowRight','BracketRight','ArrowLeft','BracketLeft'].includes(e.code)){
  e.preventDefault();stepLab(e.code.endsWith('Right')?1:-1);return;
 }
 if(e.code==='Space'){e.preventDefault();if(!e.repeat)labPlay()}
}
function markClip(){
 const c=labClips[lab.index];
 $('labTime').max=c.duration*30;
 $('labNow').textContent=c.code;
 $('labTicks').innerHTML=c.marks.slice(1,-1).map(t=>'<i style="left:'+100*t/c.duration+'%"></i>').join('');
 const dynamic=lab.index>=4;
 $('labDynamics').hidden=!dynamic;
 labChoice('labGroup',dynamic?0:1);
 Array.from($('labClips').children).forEach((b,i)=>b.hidden=dynamic!==(i>=4));
 labChoice('labClips',lab.index);
}
function labLabels(){
 const {chosen,side,frame,lock,ratio,repeat,override,t,camId}=lab;
 const unit=chosen==='grip'?'%':'°',suffix=sideId(),key=chosen+suffix;
 const [min,max]=lab.rig.profile.limits[chosen],val=frame.values[key];
 const show=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text};
 const fill=(id,n)=>$(id).style.setProperty('--pos',(100*n).toFixed(3)+'%');
 const c=labClips[lab.index];
 const beat=c.marks.slice(1,-1).filter(m=>m<=t).length;
 show('labPhase',c.phases?c.phases[beat]:'01 — 04');
 labChoice('labResponse',lab.response);
 const ghost=$('labGhost');ghost.disabled=lab.response===0;
 ghost.checked=lab.ghost&&!ghost.disabled;
 $('labGhostLabel').classList.toggle('dim',ghost.disabled);
 const left=frame.support===null?null:Math.round(100*frame.support);
 show('labShareR',left===null?'右  —':'右 '+(100-left)+'%');
 show('labShareL',left===null?'左  —':'左 '+left+'%');
 $('labBeam').classList.toggle('invalid',left===null);
 $('labBeam').style.setProperty('--share',left===null?'0%':(100-left)+'%');
 const range=$('labValue');
 if(+range.min!==min||+range.max!==max){range.min=min;range.max=max}
 range.value=val;fill('labValue',(val-min)/(max-min));
 show('labDeg',val.toFixed(1)+unit);
 show('labJointId',(suffix===1?'L / ':suffix===-1?'R / ':'')+chosen.toUpperCase());
 const limits='<span>'+min+unit+'</span><span>'+max+unit+'</span>';
 if($('labLimits').innerHTML!==limits)$('labLimits').innerHTML=limits;
 $('labJoint').value=chosen;
 for(const el of $('labSide').children)el.disabled=!suffix;
 labChoice('labSide',suffix?(side+1)/2:-1);
 labChoice('labProfiles',ratio===1?0:1);labChoice('labViews',camId);
 labChoice('labLooks',mode);
 $('labCamSelect').selectedIndex=camId<0?4:camId;
 $('labIK').checked=lock;$('labJ').checked=lab.bones;$('labG').checked=lab.balance;
 $('labX').checked=revision==='frame';
 show('labSolve',lock?'IK':'FK');
 const edits=Object.keys(override).length;
 $('labReset').disabled=!edits&&lock;
 show('labTip',legControl(chosen)&&lock?'角度を変えると足裏固定が外れます。':edits?'手動で固定中　'+edits+' 項目':'スライダーで角度を固定できます。');
 for(const s of [-1,1]){
  const y=frame.contacts[s].low,id=s<0?'labRight':'labLeft';
  show(id,Math.abs(y)<.005?'接地　0.00 m':(y>0?'+':'')+y.toFixed(2)+' m');
  $(id).className=y<-.005?'below':y>.005?'up':'';
 }
 $('labTime').value=Math.round(t*30);fill('labTime',t/labClips[lab.index].duration);
 const pad=n=>String(n).padStart(3,'0');
 const stamp=pad(Math.round(t*30))+' <span>/ '+pad($('labTime').max)+' F</span>';
 if($('labCounter').innerHTML!==stamp)$('labCounter').innerHTML=stamp;
 press('labLoop',repeat);
 $('labIcon').setAttribute('d',paused?'M6 3 21 12 6 21Z':'M5 4h5v16H5zM14 4h5v16h-5z');
}
function drawLabOverlay(){
 const svg=$('labBones');lab.points=[];
 const ghost=lab.index>=4&&lab.response>0&&lab.ghost;
 if(lab.clean||(!lab.bones&&!lab.balance&&!ghost)){svg.replaceChildren();return}
 const {joints,centroid}=lab.frame;
 const point=v=>{
   const p=v.clone().applyMatrix4(model.root.matrixWorld).project(cam);
   return [Math.round((1+p.x)*innerWidth*5)/10,Math.round((1-p.y)*innerHeight*5)/10];
 };
 const xy=Object.fromEntries(Object.entries(joints).map(([k,v])=>[k,point(v)]));
 const r=innerWidth<560?3.2:4.2;
 let html='';
 if(lab.bones||ghost){
  const selected=channels[lab.chosen][1]+sideId();
  const paths=[['neck','waist']];
  for(const s of [-1,1]){
   paths.push(['neck',...['shoulder','elbow','wrist','grip'].map(k=>k+s)]);
   paths.push(['waist',...['hip','knee','ankle','toe'].map(k=>k+s)]);
  }
  if(ghost){
   // Compare both responses in the same rig, manual overrides and world camera.
   const ref=lab.rig.sample(t=>driveClip(lab.index,t,0),lab.t,lab.override,lab.lock);
   const trace=paths.map(keys=>'M'+keys.map(k=>point(ref.joints[k]).join(' ')).join('L')).join('');
   html+='<path fill="none" stroke="#160a06" stroke-width="3.7" stroke-opacity=".59" d="'+trace+'"/><path fill="none" stroke="#ffc47d" stroke-width="2.3" stroke-dasharray="5 4" d="'+trace+'"/>';
  }
  const d=paths.map(keys=>'M'+keys.map(k=>xy[k].join(' ')).join('L')).join('');
  html+='<path fill="none" stroke="#082237" stroke-opacity=".62" stroke-width="3.2" d="'+d+'"/><path fill="none" stroke="#86f1ff" stroke-opacity=".9" stroke-width="1.45" d="'+d+'"/>';
  for(let [k,[x,y]] of Object.entries(xy)){
   const current=k===selected,col=current?'#ffc070':'#99f5ff';
   lab.points.push({k,x,y});
   html+='<g transform="translate('+x+' '+y+')" stroke="'+col+'" fill="#081825" stroke-width="1.45"><circle r="'+(current?r+1:r)+'"/>';
   if(current)html+='<circle r="11" fill="none"/><path d="M-16 0h7M16 0h-7M0 -16v7M0 16v-7"/>';
   html+='</g>';
  }
 }
 if(lab.balance){
  // Project the recent path using the current camera, independently of playback speed.
  // Cache at fixed clock positions so a slow-motion replay reuses samples.
  const fps=15,n=labClips[lab.index].duration*fps,curve=[];
  const signature=JSON.stringify([lab.index,lab.ratio,lab.response,lab.lock,lab.override]);
  if(lab.pathKey!==signature){lab.pathKey=signature;lab.pathPoints=new Array(n)}
  for(let k=12;k>0;k--){
   const index=(Math.ceil(lab.t*fps)-k+n)%n;
   const pos=lab.pathPoints[index]??=lab.rig.sample(
    t=>driveClip(lab.index,t,lab.response),index/fps,lab.override,lab.lock).centroid;
   curve.push(point(pos));
  }
  curve.push(point(centroid));
  html+='<path fill="none" stroke="#ffc47d" stroke-opacity=".82" stroke-width="2" d="M'+curve.map(p=>p.join(' ')).join('L')+'"/>';
  const [x,y]=point(centroid),[u,v]=point(centroid.clone().setY(0));
  html+='<g stroke="#ffca79" stroke-width="1.7" fill="none"><path stroke-dasharray="4 4" d="M'+x+' '+y+'L'+u+' '+v+'"/><ellipse cx="'+u+'" cy="'+v+'" rx="13" ry="4"/><g transform="translate('+x+' '+y+')"><circle r="8" fill="#311f08aa"/><path d="M-13 0h26M0 -13v26"/></g></g>';
 }
 svg.innerHTML=html;
}
function pickJoint(x,y){
 let near=null,d=innerWidth<610?20:15;
 for(const p of lab.points||[]){
  const delta=Math.hypot(p.x-x,p.y-y);
  if(delta<d){d=delta;near=p.k}
 }
 if(!near)return false;
 const k=near.replace(/-?1$/,'');
 lab.chosen=k==='toe'?'ankle':k;
 if(paired(lab.chosen))lab.side=near.endsWith('-1')?-1:1;
 paused=true;
 if($('labShowJoint').offsetWidth)$('labRoot').dataset.drawer='joint';
 labLabels();dirty=true;return true;
}
function setupLab(){
 const root=$('labRoot'),stage=$('labStage');
 $('labSound').onclick=sound;
 $('openLab').onclick=enterLab;$('labExit').onclick=leaveLab;
 $('labHide').onclick=$('labReveal').onclick=labClean;
 const bind=(id,f)=>Array.from($(id).children).forEach((el,i)=>el.onclick=()=>f(i));
 const drawer=k=>{root.dataset.drawer=root.dataset.drawer===k?'':k};
 $('labShowClips').onclick=()=>drawer('clips');$('labShowJoint').onclick=()=>drawer('joint');
 $('labClips').innerHTML=labClips.map((c,i)=>'<button><b>0'+(i>=4?i-3:i+1)+'</b>'+c.name+'<small>'+c.duration+'s</small></button>').join('');
 bind('labGroup',i=>{if((lab.index<4)!==!!i)chooseClip(i?0:4)});
 bind('labResponse',setResponse);
 $('labGhost').onchange=e=>{lab.ghost=e.target.checked;dirty=true};
 bind('labClips',i=>{chooseClip(i);root.dataset.drawer=''});
 bind('labLooks',i=>{style(i);labLabels()});
 bind('labViews',labView);$('labCamSelect').onchange=e=>{labView(e.target.selectedIndex);e.target.blur()};
 bind('labProfiles',i=>labProfile(i?1.16:1));
 bind('labSide',i=>{lab.side=i?1:-1;labLabels();dirty=true});
 $('labJoint').innerHTML=Object.entries(channels).map(([k,[v]])=>'<option value="'+k+'">'+v+'</option>').join('');
 $('labJoint').onchange=e=>{lab.chosen=e.target.value;labLabels();dirty=true;e.target.blur()};
 $('labValue').oninput=e=>{
   paused=true;
   if(legControl(lab.chosen))lab.lock=false;
   lab.override[lab.chosen+sideId()]=+e.target.value;seekLab(lab.t);
 };
 $('labReset').onclick=()=>{lab.override={};lab.lock=true;seekLab(lab.t)};
 $('labIK').onchange=e=>{
   lab.lock=e.target.checked;
   if(lab.lock)for(const key of Object.keys(lab.override))if(legControl(key.replace(/-?1$/,'')))delete lab.override[key];
   seekLab(lab.t);
 };
 $('labJ').onchange=e=>{lab.bones=e.target.checked;dirty=true};
 $('labG').onchange=e=>{lab.balance=e.target.checked;dirty=true};
 $('labX').onchange=e=>setVariant(e.target.checked?'frame':'full');
 $('labTime').oninput=e=>{paused=true;seekLab(+e.target.value/30)};
 $('labPlay').onclick=labPlay;
 $('labPrev').onclick=()=>stepLab(-1);$('labNext').onclick=()=>stepLab(1);
 $('labRate').onchange=e=>{lab.rate=+e.target.value;e.target.blur()};
 $('labLoop').onclick=()=>{lab.repeat=!lab.repeat;labLabels()};
 const fingers=new Map();
 const dist=()=>{const [a,b]=fingers.values();return Math.hypot(a.x-b.x,a.y-b.y)};
 stage.onpointerdown=e=>{
  document.activeElement?.blur();stage.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId,{x:e.clientX,y:e.clientY,travel:0});
  if(fingers.size>1)for(const f of fingers.values())f.travel=50;
 };
 stage.onpointermove=e=>{
  const f=fingers.get(e.pointerId);if(!f)return;
  const dx=e.clientX-f.x,dy=e.clientY-f.y,z=fingers.size===2?dist():0;
  f.x=e.clientX;f.y=e.clientY;f.travel+=Math.hypot(dx,dy);
  if(z>1)lab.zoom=labClamp(lab.zoom*dist()/z,.77,2.7);
  else if(fingers.size===1&&f.travel>4){
   lab.az-=dx*.007;lab.el=labClamp(lab.el+dy*.005,-.209,.5);lab.camId=-1;
  }else return;
  labCamera();labLabels();
 };
 stage.onpointerup=e=>{
  const f=fingers.get(e.pointerId);fingers.delete(e.pointerId);
  if(f&&f.travel<6&&!lab.clean){
   if(root.dataset.drawer)root.dataset.drawer='';
   else pickJoint(e.clientX,e.clientY);
  }
 };
 stage.onlostpointercapture=e=>fingers.delete(e.pointerId);
 stage.onwheel=e=>{e.preventDefault();lab.zoom=labClamp(lab.zoom*Math.exp(-e.deltaY*.001),.77,2.7);labCamera()};
 stage.ondblclick=()=>{if(lab.clean)labClean();else labView(0)};
}
