// The equipment viewer borrows the actual flight rig and an independent pilot.
// A paused inspection can rotate, compare the shells and hide gear at the same tick.
const fitting={active:false,index:0,pointers:new Map()};
const fitChapters=[
 ['全景','AT–12','ドラッグで回転、ホイールかピンチで拡大',null,0,960,1],
 ['主射撃','パルスガントレット','連射からチャージ照射へ。装甲が左右に展開',fanTape,0,323,.62],
 ['格闘','エナジーサーベル','横一閃、斬り上げ、振り下ろし、溜め斬り',actionTape,202,574,.63],
 ['腰部','腰部バルカン','左右の砲座がせり出し、交互に発光',relayTape,183,331,.41],
 ['背部','滞空弾ポッド','内側から4発。続いて外側から4発',relayTape,0,188,.47],
 ['フィン','誘導レーザー','左右のフィンを開き、下段から一対ずつ射出',fanTape,0,174,.43],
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
 if(i===1){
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
 if(!i)dist=Math.min(22.2,10.25/Math.max(.01,Math.abs(Math.sin(ay))),17.2/Math.max(.01,-Math.cos(ay)));
 cam.position.copy(centre).addScaledVector(V(Math.sin(ay)*Math.cos(el),Math.sin(el),Math.cos(ay)*Math.cos(el)),dist);
 cam.position.y=Math.max(.94,cam.position.y);
 cam.lookAt(centre);
 const margin=innerHeight<495?1.24:1.093;
 const extent=Math.max((size+(i===0?high:0))*margin,width/cam.aspect)*g.zoom;
 cam.fov=Math.atan(extent/(2*dist))*360/Math.PI;
 cam.updateProjectionMatrix();uniforms.shotFocus.value=dist;dirty=true;
}
function fitLabels(){
 const g=fitting,p=lab.pilot;
 const [title,key,desc,,start,end]=fitChapters[g.index];
 $('fitName').textContent=key;$('fitDesc').textContent=desc;
 $('fitNum').textContent='0'+(g.index+1)+'  /  06';
 $('fitSkin').textContent=cockpit.sculpt?'外装 新':'外装 旧';
 $('fitSkin').setAttribute('aria-pressed',String(cockpit.sculpt));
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
  Object.assign(g,{active:true,old:{pilot:lab.pilot,paused,demo:cockpit.demo,record:cockpit.record},hide:!lab.pilot.kit});
  $('cockpit').hidden=true;$('fit').hidden=false;
  cockpit.demo=false;cockpit.record=false;
 }
 const change=first||index!==g.index;
 if(change){
  g.pointers.clear();Object.assign(g,{az:0,el:0,zoom:1});
  setRange(index!==0);
  if(index===0)scene.add(flightKit.root,flightSkin.root);
  uniforms.rangeMode.value=index===0?1:2;
 }
 g.index=index;g.tick=0;g.fraction=0;
 const p=lab.pilot=rangeState(lab.rig.profile.scale,index?0:-1);
 p.autoFocus=!!index;p.socket=pulseSocket;p.hideGear=g.hide;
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
 g.active=false;g.pointers.clear();
 $('fit').hidden=true;$('cockpit').hidden=false;
 lab.pilot=g.old.pilot;
 cockpit.demo=g.old.demo;cockpit.record=g.old.record;
 paused=g.old.paused;g.old=null;
 setRange(true);uniforms.rangeMode.value=2;
 if(!cockpit.demo)pilotClear();
 prev=performance.now();pilotFrame();
}
function setupFit(){
 const g=fitting,v=$('fit');
 for(const [i,a] of fitChapters.entries()){
  const b=document.createElement('button');b.dataset.id=i;b.textContent=a[0];b.onclick=()=>fitNew(i);
  $('fitModes').append(b);
 }
 $('fitBack').onclick=closeFit;
 $('fitSkin').onclick=()=>{cockpit.sculpt=!cockpit.sculpt;dirty=true;fitLabels()};
 $('fitShow').onclick=()=>{g.hide=lab.pilot.hideGear=!g.hide;dirty=true;fitLabels()};
 $('fitHold').onclick=()=>{paused=!paused;prev=performance.now();fitLabels()};
 $('fitSeek').oninput=e=>{
  const [,,,,a,b]=fitChapters[g.index],tick=Math.round(a+(b-a-1)*e.target.value/1000);
  if(tick<g.tick)fitNew(g.index,tick);else{paused=true;fitAdvanceTo(tick);fitLabels()}
 };
 $('fitHome').onclick=()=>{g.az=g.el=0;g.zoom=1;fitCamera()};
 const pts=g.pointers;
 const zoomBy=ratio=>{g.zoom=Math.max(.48,Math.min(1.5,g.zoom*ratio));fitCamera()};
 v.onpointerdown=e=>{
  if(e.target.closest('button,input')||pts.size>=2)return;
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
 v.onwheel=e=>{e.preventDefault();zoomBy(Math.exp(e.deltaY*.001))};
 v.oncontextmenu=e=>e.preventDefault();
}
function fitKey(e){
 if(e.altKey||e.ctrlKey||e.metaKey||e.code==='Tab')return;
 if(e.code==='Enter'&&e.target?.tagName==='BUTTON')return;
 if(e.target===$('fitSeek')&&e.code.startsWith('Arrow'))return;
 e.preventDefault();if(e.repeat)return;
 const id={KeyC:'fitHold',Space:'fitHold',KeyK:'fitSkin',KeyV:'fitShow',Escape:'fitBack',KeyR:'fitHome'}[e.code];
 if(id)$(id).click();
 else if(/^Digit[1-6]$/.test(e.code))fitNew(+e.code.slice(-1)-1);
 else if(e.code==='ArrowRight'||e.code==='ArrowLeft')fitNew((fitting.index+(e.code==='ArrowRight'?1:5))%6);
}
