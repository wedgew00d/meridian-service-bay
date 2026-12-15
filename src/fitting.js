// The equipment viewer borrows the actual flight rig and an independent pilot.
// A paused inspection can rotate, compare the shells and hide gear at the same tick.
function liftTape(i){
 return {focus:i===0?-1:undefined,assist:false,jump:i===22,jumpHeld:i>=22&&i<93};
}
function crossTape(i){
 return {focus:i===0?0:undefined,snap:i===0,attackHeld:i<142};
}
const fitting={bare:false,line:new URLSearchParams(location.search).get('pose')!=='117',active:false,index:0,pointers:new Map()};
const fitChapters=[
 ['全景','AT–12','ドラッグで回転、ホイールかピンチで拡大',null,0,960,1],
 ['主射撃','パルスガントレット','連射からチャージ照射へ。装甲が左右に展開',fanTape,0,323,.62],
 ['格闘','エナジーサーベル','横一閃、斬り上げ、振り下ろし、溜め斬り',actionTape,202,574,.63],
 ['腰部','腰部バルカン','左右の砲座がせり出し、交互に発光',relayTape,183,331,.41],
 ['背部','滞空弾ポッド','内側から4発。続いて外側から4発',relayTape,0,188,.47],
 ['フィン','誘導レーザー','左右のフィンを開き、下段から一対ずつ射出',fanTape,0,174,.43],
 ['背面','垂直ジャンプ','J で前の姿勢と比較。ドラッグで視点移動',liftTape,0,388,.84],
 ['連動','中距離連動','背部 4発 → 腰部が左右交互に4発 → 背部 4発',crossTape,0,196,.49],
];
function fitHangar(p,t){
 p.yaw=.31;p.time=t;p.x=p.z=0;p.fitHangar=true;
 const w=Math.sin(t*tau/8);
 const pose=p.pose=rangePose(p,0,0),c=pose.commands;
 Object.assign(c,{waist:-1,lean:.3,pitch:2.3+.48*w,neck:2+4*w,nod:6+w,
  'shoulder-1':-4,'elbow-1':22+.7*w,'twist-1':0,'spread-1':2.9,'wrist-1':-6,'grip-1':98,
  shoulder1:-6,elbow1:10,spread1:-2,twist1:-5,grip1:48});
 pose.offset=[0,-.003,0];pose.pelvisAngles=[0,0,0];
 for(let s of [-1,1])Object.assign(pose.targets[s],{step:-s*.041,stepX:s*1.027/lab.rig.profile.scale,lift:0,pitch:0,stage:'flat'});
 if(lab.rig.profile.slim){
  // The wrist line is nearly vertical in the reference. The thumb clears
  // the hip rail and the free fingers remain open.
  Object.assign(c,{pitch:1.5+.41*w,nod:8+w,'shoulder-1':-7,shoulder1:-5,
   'spread-1':-2,spread1:-3,'elbow-1':9+.7*w,elbow1:9,'twist-1':-6,twist1:-6,grip1:29,'grip-1':p.hideGear?30:98});
  for(const s of [-1,1])pose.targets[s].stepX=s*1.34/lab.rig.profile.scale;
 }
 const k=p.kit;k.fan=.99;k.bays=[.283,.283];k.side=.13;
 k.dir=V(-.742,-.579,.368).normalize();
 const a=palmCentre(kitFrame(p));
 p.displayBlade=Math.min(8.61,(a.y-.22)/-k.dir.y)-1.23;
}
function fitCamera(){
 const g=fitting,i=g.index,p=lab.pilot,r=lab.frame;
 const high=lab.rig.profile.dy;
 const centre=V(-.274,(cam.aspect>1.07?5.21:5.86)+high*.5,0);
 let yaw=-.411+.046*Math.sin(g.tick*tau/960),elev=-.154,size=16.64,width=20.35,dist=22.2;
 if(i===0){
  yaw=-.454+.033*Math.sin(g.tick*tau/960);elev=-.179;
  centre.set(-.163,5.554+(lab.ratio-1)*2.8,0);
  size=17.38-(lab.ratio-1)*5.624-(lab.rig.profile.slim?.49:0);
 }else if(i===6){
  const rise=gaitEase((p.y-3)/23);
  yaw=Math.PI;elev=.189+.24*rise;dist=18.7+3.8*rise;
  centre.set(-.461,6.94+(.887+.085*rise)*p.y,0);
  width=18.25;size=22.43+rise*2.65;
 }else if(i===7){
  centre.copy(r.joints.waist);centre.y+=1.51;centre.z+=.24;
  yaw=-.766+1.32*gaitEase((g.tick-5)/183);elev=.153-.197*gaitEase(g.tick/173);
  size=12.14;width=18.8;dist=17;
 }else if(i===1){
  const gun=armMount(p,r);
  centre.copy(r.joints['elbow-1']).lerp(gun.tip,.445);
  yaw=-1.26-.65*gaitEase((g.tick-40)/210);elev=.142;size=6.05;width=10.5;dist=11.5;
 }else if(i===2){
  centre.copy(r.joints.waist);centre.y+=.8;
  yaw=-2.16;elev=.091;size=20.8;width=25;dist=24;
 }else if(i===3){
  centre.copy(r.joints.waist);centre.z+=.84;
  yaw=-.52+.99*gaitEase((g.tick-183)/147);elev=-.091;size=7.85;width=11.7;dist=14;
 }else if(i===4||i===5){
  centre.copy(upperBase(r,1,0,10.82,-1.65));
  yaw=i===4?-.53+.92*gaitEase(g.tick/186):Math.PI+.55-.94*gaitEase(g.tick/172);
  elev=i===4?.402:.18;size=i===4?7:12;width=i===4?11:20;dist=i===4?11:16;
 }
 const a=bodyYaw(p),ay=yaw+a+g.az,el=Math.max(-.36,Math.min(.88,elev+g.el));
 centre.applyAxisAngle(V(0,1,0),a);
 // A short boom avoids the service gantries when rotating to the side.
 if(!i)dist=Math.min(24.3,10.25/Math.max(.01,Math.abs(Math.sin(ay))),17.2/Math.max(.01,-Math.cos(ay)));
 cam.position.copy(centre).addScaledVector(V(Math.sin(ay)*Math.cos(el),Math.sin(el),Math.cos(ay)*Math.cos(el)),dist);
 cam.position.y=Math.max(.94,cam.position.y);
 cam.lookAt(centre);
 const margin=innerHeight<495?1.24:1.093;
 const extent=g.ref?17.41*Math.max(1,(1672/941)/cam.aspect):Math.max((size+(i===0?high:0))*margin,width/cam.aspect)*g.zoom;
 cam.fov=Math.atan(extent/(2*dist))*360/Math.PI;
 cam.updateProjectionMatrix();uniforms.shotFocus.value=dist;dirty=true;
}
function fitLabels(){
 const g=fitting,p=lab.pilot;
 const [title,key,desc,,start,end]=fitChapters[g.index];
 $('fitName').textContent=key;$('fitDesc').textContent=desc;
 $('fitNum').textContent='0'+(g.index+1)+'  /  08';
 $('fitSkin').textContent=({118:'S 型',117:'飛行型',116:'旧型'})[cockpit.skin]+' ↻';
 $('fitSkin').dataset.skin=cockpit.skin;
 $('fitTarget').hidden=g.index!==0;
 $('fitCycle').textContent='3D　/　'+$('fitSkin').textContent;
 $('fitBody').textContent=g.bare?'骨格':'装甲';
 $('fitBody').setAttribute('aria-pressed',String(g.bare));
 $('fitJump').hidden=g.index!==6;
 $('fitJump').textContent=g.line?'新姿勢':'旧姿勢';
 $('fitJump').setAttribute('aria-pressed',String(g.line));
 if(!g.index)$('fitName').textContent=({118:'AT–12 S',117:lab.ratio===1.16?'AT–12 L':'AT–12',116:'AT–12'})[cockpit.skin];
 $('fitShow').textContent=p.hideGear?'武装 OFF':'武装 ON';
 $('fitShow').setAttribute('aria-pressed',String(!p.hideGear));
 $('fitHold').textContent=paused?'▶':'Ⅱ';
 $('fitHold').setAttribute('aria-label',paused?'再生':'一時停止');
 for(const b of $('fitModes').children)b.setAttribute('aria-pressed',String(Number(b.dataset.id)===g.index));
}
function fitFrame(){
 const g=fitting,p=lab.pilot;
 if(!g.index)fitHangar(p,g.tick*rangeStep);
 pilotFrame();
 const [,,,tape,start,end]=fitChapters[g.index];
 $('fitSeek').value=(g.tick-start)/(end-start)*1000;
}
function fitAdvanceTo(n){
 const g=fitting,p=lab.pilot,tape=fitChapters[g.index][3];
 if(tape)while(g.tick<n)rangeAdvance(p,tape(g.tick++),rangeStep);
 else g.tick=n;
 fitFrame();
}
function fitNew(index,seek){
 const g=fitting,first=!g.active;
 if(first){
  const aim=cockpit.demo;pilotClear(aim);
  Object.assign(g,{active:true,old:{pilot:lab.pilot,paused,demo:cockpit.demo,record:cockpit.record},bare:false,hide:!lab.pilot.kit});
  $('cockpit').hidden=true;$('fit').hidden=false;
  cockpit.demo=false;cockpit.record=false;
 }
 const change=first||index!==g.index;
 if(change){
  g.pointers.clear();Object.assign(g,{az:0,el:0,zoom:1});
  setRange(index!==0);
  if(index===0)scene.add(flightKit.root,flightSkin.root,slimSkin.root);
  uniforms.rangeMode.value=index===0?1:2;
 }
 g.index=index;g.tick=0;g.fraction=0;
 const p=lab.pilot=rangeState(lab.rig.profile.scale,index&&index!==6?0:-1,lab.rig.profile.slim);
 p.verticalPose=g.line;p.autoFocus=!!index&&index!==6;p.socket=pulseSocket;p.hideGear=g.hide;
 attachKit(p);
 paused=seek!==undefined;
 fitAdvanceTo(seek??fitChapters[index][4]);fitLabels();prev=performance.now();
}
function tickFit(dt){
 const g=fitting,[,,,,start,end,rate]=fitChapters[g.index];
 g.fraction+=dt*120*rate;
 const n=Math.floor(g.fraction);g.fraction-=n;
 if(g.tick+n>=end){fitNew(g.index);return}
 if(n)fitAdvanceTo(g.tick+n);
}
function closeFit(){
 const g=fitting;
 if(!g.active)return;
 if(g.ref)fitReference(false);
 g.active=false;g.pointers.clear();
 $('fit').hidden=true;$('cockpit').hidden=false;
 lab.pilot=g.old.pilot;lab.pilot.slim=!!lab.rig.profile.slim;
 cockpit.demo=g.old.demo;cockpit.record=g.old.record;
 paused=g.old.paused;g.old=null;
 setRange(true);uniforms.rangeMode.value=2;
 if(!cockpit.demo)pilotClear();
 prev=performance.now();pilotFrame();
}
function fitReference(on){
 const g=fitting;
 if(on){
  if(g.index||g.ref)return;
  g.ref={az:g.az,el:g.el,zoom:g.zoom,hide:g.hide,bare:g.bare,paused};
  Object.assign(g,{az:0,el:0,zoom:1,hide:true,bare:false});
  $('fitConcept').src=$('goal').src;
  $('fitSheet').style.setProperty('--split','50%');
  paused=true;
 }else if(g.ref){
  const {paused:hold,...restore}=g.ref;
  Object.assign(g,restore);g.ref=null;paused=hold;
 }else return;
 g.pointers.clear();lab.pilot.hideGear=g.hide;
 $('fitSheet').hidden=!on;$('fit').classList.toggle('fitRef',on);
 fitFrame();fitLabels();prev=performance.now();dirty=true;
 (on?$('fitEnd'):$('fitTarget')).focus({preventScroll:true});
}
function setupFit(){
 const g=fitting,v=$('fit');
 for(const [i,a] of fitChapters.entries()){
  const b=document.createElement('button');b.dataset.id=i;b.textContent=a[0];b.onclick=()=>fitNew(i);
  $('fitModes').append(b);
 }
 $('fitBack').onclick=closeFit;
 $('fitTarget').onclick=()=>fitReference(true);
 $('fitEnd').onclick=()=>fitReference(false);
 $('fitCycle').onclick=()=>$('fitSkin').click();
 const sheet=$('fitSheet');
 const splitAt=e=>{
  if(sheet.hasPointerCapture(e.pointerId))
    sheet.style.setProperty('--split',Math.min(100,Math.max(0,e.clientX/innerWidth*100))+'%');
 };
 sheet.onpointerdown=e=>{
  if(e.target.closest('button'))return;
  sheet.setPointerCapture(e.pointerId);splitAt(e);
 };
 sheet.onpointermove=splitAt;
 // Re-evaluate all socket history at the same tick. A paused toggle
 // must never leave last frame's flashes behind in a different rig.
 const replay=()=>{
  const {index,tick,fraction}=g,held=paused;fitNew(index,tick);
  g.fraction=fraction;paused=held;fitLabels();dirty=true;
 };
 $('fitSkin').onclick=()=>{
  cockpit.skin=cockpit.skin===116?118:cockpit.skin-1;
  cockpit.sculpt=cockpit.skin!==116;
  installFlightRig();replay();
 };
 $('fitBody').onclick=()=>{g.bare=!g.bare;dirty=true;fitLabels()};
 $('fitJump').onclick=()=>{if(g.index===6){g.line=!g.line;replay()}};
 $('fitShow').onclick=()=>{g.hide=lab.pilot.hideGear=!g.hide;fitFrame();dirty=true;fitLabels()};
 $('fitHold').onclick=()=>{paused=!paused;prev=performance.now();fitLabels()};
 $('fitSeek').oninput=e=>{
  const [,,,,a,b]=fitChapters[g.index],tick=Math.round(a+(b-a-1)*e.target.value/1000);
  if(tick<g.tick)fitNew(g.index,tick);else{paused=true;fitAdvanceTo(tick);fitLabels()}
 };
 $('fitHome').onclick=()=>{g.az=g.el=0;g.zoom=1;fitCamera()};
 const pts=g.pointers;
 const zoomBy=ratio=>{g.zoom=Math.max(.48,Math.min(1.5,g.zoom*ratio));fitCamera()};
 v.onpointerdown=e=>{
  if(g.ref||e.target.closest('button,input')||pts.size>=2)return;
  v.setPointerCapture(e.pointerId);pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
 };
 v.onpointermove=e=>{
  const d=pts.get(e.pointerId);if(!d)return;
  const x=e.clientX,y=e.clientY;
  if(pts.size===2){
   const q=Array.from(pts.values()).find(a=>a!==d);
   zoomBy(Math.max(5,Math.hypot(d.x-q.x,d.y-q.y))/Math.max(5,Math.hypot(x-q.x,y-q.y)));
  }else{
   g.az-=(x-d.x)*.009;g.el=Math.max(-.54,Math.min(.82,g.el+(y-d.y)*.006));
   fitCamera();
  }
  d.x=x;d.y=y;
 };
 v.onpointercancel=v.onpointerup=v.onlostpointercapture=e=>pts.delete(e.pointerId);
 v.onwheel=e=>{e.preventDefault();if(!g.ref)zoomBy(Math.exp(e.deltaY*.001))};
 v.oncontextmenu=e=>e.preventDefault();
}
function fitKey(e){
 if(e.altKey||e.ctrlKey||e.metaKey||e.code==='Tab')return;
 if(e.code==='Enter'&&e.target?.tagName==='BUTTON')return;
 if(e.target===$('fitSeek')&&e.code.startsWith('Arrow'))return;
 e.preventDefault();if(e.repeat)return;
 if(fitting.ref){
  if(['KeyG','Escape'].includes(e.code))fitReference(false);
  if(e.code==='KeyK')$('fitSkin').click();
  if(e.code==='ArrowRight'||e.code==='ArrowLeft'){
   const style=$('fitSheet').style,at=parseFloat(style.getPropertyValue('--split'));
   style.setProperty('--split',Math.max(0,Math.min(100,at+(e.code==='ArrowRight'?3:-3)))+'%');
  }
  return;
 }
 const id={KeyG:'fitTarget',KeyB:'fitBody',KeyJ:'fitJump',KeyC:'fitHold',Space:'fitHold',KeyK:'fitSkin',KeyV:'fitShow',Escape:'fitBack',KeyR:'fitHome'}[e.code];
 if(id)$(id).click();
 else if(/^Digit[1-8]$/.test(e.code))fitNew(+e.code.slice(-1)-1);
 else if(e.code==='ArrowRight'||e.code==='ArrowLeft')fitNew((fitting.index+(e.code==='ArrowRight'?1:7))%8);
}
