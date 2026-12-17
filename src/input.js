const $=id=>document.getElementById(id),test=new URLSearchParams(location.search).has("test");
let logTimer,comp=false,pair=false,cleanSide=false,frozen,travel=0,autoTier=0,fps=0;
let start=performance.now(),prev=start,frames=0;
const adapt=qualityTracker();

let studyPair=false,finalPair=false;
const studyCuts=[['v0.9.0',['inkOn','volumeOn']],['旧セル',['inkOn']],['輪郭なし',['inkWidth']],['従来の蒸気',['volumeOn']],['渦の細部なし',['rollPower']],['自己遮蔽なし',['flowShade']]];
const studyKeys=['inkOn','inkWidth','celBands','celTint','celLight','volumeOn','jetPower','rollPower','flowShade'];
function setStudy(key,v){
 if(!studyKeys.includes(key)||!Number.isFinite(+v))return;
 const el=$(key),u=uniforms[key];
 if(el.type==='checkbox'){el.checked=!!v;u.value=+!!v}
 else{
  u.value=T.MathUtils.clamp(+v,0,+el.max);el.value=u.value;
  $(key+'Out').value=Math.round(u.value*100)+'%';
 }
 lastShadow=-1000;dirty=true
}
function enableFlow(){
 air(true);setStudy('volumeOn',1);
 if(!uniforms.steamPower.value)airGain('steamPower',1);
 if(!uniforms.jetPower.value)setStudy('jetPower',1);
}
function studyView(i){
 if(comp||!Number.isInteger(i)||i<0||i>3)return;
 if(revision!=='full')assembly('full');
 channel(0);$('help').hidden=true;
 if(i<2)setStudy('inkOn',1);else enableFlow();
 style(i<2?2:0);seek(36+i);
}
function gust(t=clock){
 if(comp)return;
 if(view!==38&&view!==39)studyView(2);
 enableFlow();wind.trigger(t);paused=false;tour=false;$('help').hidden=true;ui()
}
function quiet(){wind.stop();dirty=true}
for(const k of studyKeys){
 const el=$(k);
 if(el.type==='checkbox')el.onchange=()=>{setStudy(k,el.checked);if(k==='volumeOn'&&el.checked)enableFlow()};
 else el.oninput=()=>{setStudy(k,+el.value);if(k==='jetPower'||k==='rollPower'){air(true);setStudy('volumeOn',1)}else setStudy('inkOn',1)}
}
Array.from($('studyViews').children).forEach((e,i)=>e.onclick=()=>studyView(i));
$('studyReset').onclick=()=>{quiet();for(const k of studyKeys)setStudy(k,1)};
$('studyCompare').onclick=()=>compare('study');
$('gust').onclick=()=>gust();
let servicePair=false,serviceRate=1;
const serviceCuts=[['v0.8.0','ops'],['機体静止','servo'],['工具なし','toolsOn'],['作業光なし','arcGain'],['排気なし','purgeGain']];
const opStarts=[0,3.55,4.49,8.35];
function setService(enabled){
 uniforms.ops.value=Number(!!enabled);$('ops').checked=!!enabled;lastShadow=-1000;dirty=true;syncService();
}
function setChannel(key,val){
 if(!['servo','toolsOn','arcGain','purgeGain'].includes(key)||!Number.isFinite(val))return;
 if(key==='servo'||key==='toolsOn'){
  uniforms[key].value=+!!val;$(key).checked=!!val;
 }else{
  const n=T.MathUtils.clamp(val,0,1.75);
  $(key).value=uniforms[key].value=n;
  $(key==='arcGain'?'arcLevel':'gasLevel').textContent=Math.round(n*100)+'%';
 }
 lastShadow=-1000;dirty=true;
}
function syncService(){
 const u=cycleAt(clock),on=uniforms.ops.value&&revision!=='old';
 const name=revision==='old'?'初期型は整備対象外':!on?'待機動作・整備なし':u<2?'工具接近':u<5.78?'前腕の接合':u<7.3?'肩の排気':u<10.14?'指の作動試験':u<14.41?'外装検査':u<16.8?'復帰・排気':'待機';
 $('opsPhase').textContent=name;
 $('opsElapsed').textContent=u.toFixed(2).padStart(5,'0')+' s';
 if(!$('opsTime').matches(':active'))$('opsTime').value=u;$('opsPause').textContent=paused?'再生':'一時停止';
 press('opsSpeed',serviceRate<1);
 for(let i=0;i<4;i++)pressOp(i);
}
function pressOp(i){$('opsViews').children[i].setAttribute('aria-pressed',String(view===32+i))}
function opView(i){
 if(comp)return;
 setService(true);if(!(works.mask&4))equipment(works.mask|4);
 if(revision!=='full')assembly('full');
 channel(0);clock=opStarts[i];$('help').hidden=true;lastShadow=-1000;seek(32+i)
}
$('ops').onchange=e=>setService(e.target.checked);
for(const k of ['servo','toolsOn'])$(k).onchange=e=>{setChannel(k,Number(e.target.checked));setService(true)};
for(const k of ['arcGain','purgeGain'])$(k).oninput=e=>{setChannel(k,+e.target.value);setService(true)};
$('opsTime').oninput=e=>{
 const u=+e.target.value;clock+=u-cycleAt(clock);lastShadow=-1000;tour=false;paused=true;ui();
};
$('opsPause').onclick=()=>{togglePause();$('opsPause').blur()};
$('opsSpeed').onclick=()=>{serviceRate=serviceRate===1?.5:1;syncService()};
for(const e of $('opsViews').children)e.onclick=()=>opView(+e.dataset.op);
let deckPair=false;
const deckCuts=[['v0.7.0','deckFX'],['乾いた床','wetPower'],['擦り傷なし','grainPower'],['旧金属','alloyPower'],['誘導灯の反射なし','runwayPower'],['平面反射なし','hasMirror']];
const deckKeys=['wetPower','grainPower','alloyPower','runwayPower'];
function floorFinish(on){
 uniforms.deckFX.value=Number(!!on);$('deckFX').checked=!!on;dirty=true;
}
function floorGain(k,v){
 if(!deckKeys.includes(k)||!Number.isFinite(v))return;
 const value=T.MathUtils.clamp(v,0,2);
 uniforms[k].value=value;$(k).value=value;$(k+'Out').value=Math.round(100*value)+'%';dirty=true;
}
function showFloor(){
 floorFinish(true);
 if(!uniforms.rig.value)lighting(true);
}
$('deckFX').onchange=e=>e.target.checked?showFloor():floorFinish(false);
for(const k of deckKeys)$(k).oninput=e=>{showFloor();floorGain(k,+e.target.value)};
$('deckReset').onclick=()=>{showFloor();for(const k of deckKeys)floorGain(k,1)};
for(const el of $('deckViews').children)el.onclick=()=>{$('help').hidden=true;seek(+el.dataset.floor)};
let filmPair=false,picking=false;
const filmCuts=[['v0.6.0','cinema'],['旧階調','response'],['色調整なし','grading'],['ブルームなし','glowPower'],['レンズ光なし','lensPower'],['AAなし','edgeAA'],['ぼけなし','focusGain'],['接触影なし','contactGain'],['従来の輪郭','stableEdge']];
let airPair=false;
const airCuts=[['v0.5.0','airModel'],['蒸気なし','steamPower'],['浮遊塵なし','dustPower'],['霞なし','hazePower'],['光芒なし','shaftPower']];
const airKeys=['steamPower','dustPower','hazePower'];
let lightPair=false,equipPair=false,cutStage=0;
const equipmentCuts=[['v0.4.0',0],['配管なし',6],['足場・設備なし',5],['吊り設備なし',3]];
const cutNames=['v0.3.0','間接光なし','環境反射なし','整備灯なし','光芒なし'];
const keys=new Set(),joystick={x:0,y:0},held={};
const mobile=matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0;
const effects=[...document.querySelectorAll('[data-uniform]')];
function message(s){
 $('toast').textContent=s;$('toast').style.opacity=1;clearTimeout(logTimer);logTimer=setTimeout(()=>$('toast').style.opacity=0,1850)
}
const canUseMS=optics.support4&&!mobile&&self===top;
function layout(){
 adapt.reset();
 const preset=$('quality').value;
 let w=Math.max(1,innerWidth),h=Math.max(1,innerHeight);
 if(projection.active){
  const aspect=w/h<.92?1.04:20/9;
  w=Math.min(w,h*aspect);h=w/aspect
 }
 if(comp&&!pair){w=Math.min(w,h*16/9);h=w*9/16}
 canvas.style.width=w+'px';canvas.style.height=h+'px';
 canvas.style.left=(innerWidth-w)*.5+'px';canvas.style.top=(innerHeight-h)*.5+'px';
 let cap={lo:430000,mid:1152000,hi:2740000,auto:mobile||self!==top?720000:1660000}[preset];
 const plan=budget(preset==='auto'?autoTier:0,canUseMS);
 let a=plan.scale*Math.min(Math.max(1,devicePixelRatio),Math.sqrt(cap/(w*h)));
 if(test&&preset==="auto")a=1;
 uniforms.quality.value=preset==='lo'?0:1;
 uniforms.useMS.value=+(preset==='hi'||(preset==='auto'&&plan.ms));
 resize(Math.max(16,Math.round(w*a)),Math.max(16,Math.round(h*a)),plan.aux);
 if(projection.active)stageReel(projection.t);
 if(lab.active)labCamera();
 if(lab.pilot?.field&&!fitting.active)pilotHUD();
}
function press(id,val){$(id).setAttribute('aria-pressed',String(val))}
let finishMode='used',lastFinish='used',mileage=100;
const finishText={legacy:'旧材質',clean:'新品',used:'稼働後'};
function channel(id){
 if(id>0&&(revision==='old'||finishMode==='legacy'))treatment(lastFinish);
 uniforms.diagnostic.value=id;
 $('channel').value=String(id);
 $('channelKey').hidden=id!==3;
 dirty=true;
}
function treatment(key,wear){
 if(!(key in finishText))return;
 if(revision==='old')setVariant('full');
 finishMode=key;
 if(key==='legacy')channel(0);
 else lastFinish=key;
 if(wear>0)mileage=T.MathUtils.clamp(wear,1,125);
 const value=key==='used'?mileage:0;
 uniforms.useLevel.value=value/100;
 assignFinish(key==='legacy');
 ui();
}
function ui(){
 for(let i=0;i<4;i++)$('studyViews').children[i].setAttribute('aria-pressed',String(view===36+i));
 syncService();
 $('num').textContent=String(view+1).padStart(2,'0');
 $('name').textContent=stops[view][0];press('tour',tour);press('fly',fly);press('pause',paused);press('settings',!$('help').hidden);
 $('up').hidden=$('down').hidden=!fly;
 $('pauseIcon').setAttribute('d',paused?'M6 4 19 12 6 20Z':'M8 5v14m8-14v14');
 for(let el of $('looks').children){
   let c=+el.dataset.look===mode;
   el.classList.toggle('on',c);el.setAttribute('aria-pressed',String(c))
 }
 for(let el of $('model').children){
  const selected=el.dataset.revision===revision;
  el.classList.toggle('on',selected);el.setAttribute('aria-pressed',String(selected))
 }
 for(const el of $('finish').children){
   const selected=revision!=='old'&&el.dataset.finish===finishMode;
   el.classList.toggle('on',selected);el.setAttribute('aria-pressed',String(selected));
 }
 $('wear').value=Math.round(uniforms.useLevel.value*100);
 $('wearValue').value=revision==='old'||finishMode==='legacy'?'—':$('wear').value+'%';
 $('worksOn').checked=!!works.mask;
 $('pairToggle').textContent=studyPair?studyCuts[cutStage][0]+'　⇄':servicePair?serviceCuts[cutStage][0]+'　⇄':deckPair?deckCuts[cutStage][0]+'　⇄':filmPair?filmCuts[cutStage][0]+'　⇄':airPair?airCuts[cutStage][0]+'　⇄':equipPair?equipmentCuts[cutStage][0]+'　⇄':lightPair?cutNames[cutStage]+'　⇄':cleanSide?'新品　⇄':'旧材質　⇄';
 const label=finalPair?'v1.0.0':comp&&!pair?(uniforms.finalPass.value?'v1.0.0':'v0.12.1'):filmPair&&cutStage===filmCuts.length-1?'輪郭補正':studyPair?'v0.10.0':servicePair?'v0.9.0':deckPair?'v0.8.0':filmPair?'v0.7.0':airPair?'v0.6.0':equipPair?'v0.5.0':lightPair?'新照明':pair?'稼働後 '+mileage+'%':revision==='old'?'v0.1':(revision==='frame'?'内部・':'')+finishText[finishMode];
 $('styleName').textContent=label+'  /  '+['PBR','HYBRID','CEL'][mode];
 dirty=true;
}
const gainKeys=['bouncePower','reflectionPower','taskPower','shaftPower'];
const lensKeys=['glowPower','lensPower','contactGain','focusGain'];
const filmSwitches=['response','grading','edgeAA','stableEdge'];
function cinema(on){
 uniforms.cinema.value=Number(!!on);$('cinema').checked=!!on;dirty=true
}
function lensGain(key,value){
 if(!lensKeys.includes(key)||!Number.isFinite(value))return;
 const v=T.MathUtils.clamp(value,0,2);
 uniforms[key].value=v;$(key).value=v;$(key+'Out').value=Math.round(v*100)+'%';
 dirty=true;
}
function focusUI(){
 const m=uniforms.manualFocus.value;
 $('focusDist').value=m||uniforms.shotFocus.value;
 $('focusOut').value=m?m.toFixed(2)+'m':'自動';
}
function focusAt(m){
 if(!Number.isFinite(m))return;
 uniforms.manualFocus.value=m?T.MathUtils.clamp(m,.3,40):0;
 if(m){cinema(true);if(!uniforms.focusGain.value)lensGain('focusGain',1)}
 focusUI();dirty=true
}
function setPick(on){
 picking=on;canvas.style.cursor=on?'crosshair':'';
 if(on){$('help').hidden=true;exitTour();ui();message('ピントを合わせる位置をタップ')}
}
function restoreParent(k){
 const parent=k==='contactGain'?'ao':k==='glowPower'||k==='lensPower'?'lightFX':null;
 if(parent){uniforms[parent].value=1;effects.find(e=>e.dataset.uniform===parent).checked=true}
}
$('cinema').onchange=e=>cinema(e.target.checked);
for(const k of filmSwitches)$(k).onchange=e=>{cinema(true);uniforms[k].value=+e.target.checked};
for(const k of lensKeys)$(k).oninput=e=>{cinema(true);restoreParent(k);lensGain(k,+e.target.value)};
$('focusDist').oninput=e=>focusAt(+e.target.value);
$('focusAuto').onclick=()=>focusAt(0);
$('focusPick').onclick=()=>setPick(true);
$('filmReset').onclick=()=>{
 cinema(true);focusAt(0);
 for(const k of lensKeys){restoreParent(k);lensGain(k,1)}
 for(const k of filmSwitches){uniforms[k].value=1;$(k).checked=true}
};
for(const el of $('filmViews').children)el.onclick=()=>{$('help').hidden=true;seek(+el.dataset.film)};
function refreshAir(){
 $('airEnabled').checked=!!(uniforms.airModel.value&&uniforms.rig.value&&uniforms.atmo.value);
}
function air(on){
 if(on){
  lighting(true);
  uniforms.atmo.value=1;document.querySelector('[data-uniform="atmo"]').checked=true;
 }
 uniforms.airModel.value=Number(!!on);
 refreshAir();dirty=true
}
function airGain(key,value){
 if(!airKeys.includes(key)||!Number.isFinite(value))return;
 uniforms[key].value=T.MathUtils.clamp(value,0,2);
 $(key).value=uniforms[key].value;
 $(key+'Out').value=Math.round(uniforms[key].value*100)+'%';
 dirty=true;
}
$('airEnabled').onchange=e=>air(e.target.checked);
for(const key of airKeys)$(key).oninput=e=>{air(true);airGain(key,+e.target.value)};
$('airReset').onclick=()=>{air(true);for(const key of airKeys)airGain(key,1)};
for(const el of $('airViews').children)el.onclick=()=>{$('help').hidden=true;seek(+el.dataset.air)};
function lighting(on){
 uniforms.rig.value=Number(!!on);
 refreshAir();if($('rig'))$('rig').checked=!!on;
 dirty=true;
}
function lightGain(key,value){
 if(!gainKeys.includes(key)||!Number.isFinite(value))return;
 let v=T.MathUtils.clamp(value,0,1.5);
 uniforms[key].value=v;
 if($(key)){
  $(key).value=v;
  $(key+'Out').value=Math.round(100*v)+'%';
 }
 dirty=true;
}
$('rig').onchange=e=>lighting(e.target.checked);
for(const key of gainKeys)$(key).oninput=e=>{lighting(true);lightGain(key,+e.target.value)};
$('lightReset').onclick=()=>{lighting(true);for(const key of gainKeys)lightGain(key,1)};
for(const el of $('lightViews').children)el.onclick=()=>{$('help').hidden=true;seek(+el.dataset.bay)};
function equipment(mask){
 works.apply(mask);ui()
}
function setEquipment(on){equipment(on?7:0);message(on?'格納庫　/　v0.5.0':'格納庫　/　v0.4.0')}
$('worksOn').onchange=e=>setEquipment(e.target.checked);
for(let b of $('worksViews').children)b.onclick=()=>{$('help').hidden=true;seek(+b.dataset.work)};
function assembly(value){
 if(!['old','full','frame'].includes(value))return;
 if(value==='old')channel(0);
 setVariant(value);ui()
}
for(let el of $('model').children)el.onclick=()=>assembly(el.dataset.revision);
for(const el of $('finish').children)el.onclick=()=>treatment(el.dataset.finish,100);
$('wear').oninput=e=>treatment(+e.target.value===0?'clean':'used',+e.target.value);
$('channel').onchange=e=>channel(+e.target.value);
function style(l){mode=l;uniforms.look.value=l;ui()}
function seek(i){tour=false;setPick(false);stop(i);focusAt(0);ui()}
function closeup(i){if(revision!=='full')assembly('full');$('help').hidden=true;seek(i)}
for(const el of $('inspect').children)el.onclick=()=>closeup(+el.dataset.inspect);
function exitTour(){if(tour){tour=false;fly=cam.position.y>2.01;ui()}}
function tourMode(){
 if(tour)exitTour();
 else{focusAt(0);tour=true;travel=0;paused=false;fly=false;view=0;cruise(0);ui()}
}
function deckEye(x,z){
 if(!(works.mask&2)||Math.abs(x-stair.x)>.52||z<stair.back||z>stair.front)return 1.62;
 // Use a continuous pitch-line so the 181 mm risers do not jerk the camera.
 return 1.62+stair.height*T.MathUtils.clamp((stair.front-z)/(stair.front-stair.top),0,1)
}
function collide(x,z,y,walking=false){
 const access=(works.mask&2)!==0;
 const wasOn=walking&&Math.abs(cam.position.x-stair.x)<=.51&&cam.position.z<=stair.front&&cam.position.z>stair.back;
 if(access&&walking&&(wasOn||cam.position.z>=stair.front&&Math.abs(x-stair.x)<.49)&&z<=stair.front)
  return [T.MathUtils.clamp(x,stair.x-.493,stair.x+.493),Math.max(z,stair.back+.292)];
 x=Math.max(-11.08,Math.min(11.08,x));z=Math.max(-16.8,Math.min(21.56,z));
 function rect(a,b,c,d){
   if(x>a&&x<b&&z>c&&z<d){
     let ds=[x-a,b-x,z-c,d-z],i=ds.indexOf(Math.min(...ds));
     if(i===0)x=a;else if(i===1)x=b;else if(i===2)z=c;else z=d;
   }
 }
 if(y<3.79){
   rect(-4.67,-.91,-1.66,3.55);rect(.98,4.98,-3.16,2.02);
   if(!works.mask)rect(-11.84,-9.02,-.64,4.71);
   else{
    if(works.mask&1)rect(-11.87,-9.645,1.79,3.53);
    if(access){
     rect(-10.373,-8.568,-.99,2.866);
     rect(7.634,11.712,-1.842,3.04);
     rect(6.059,7.9,-.126,2.515);
     rect(-11.62,-8.609,-9.35,-7.741);
     rect(8.609,11.62,-9.35,-7.741);
     rect(-1.913,1.91,-18.52,-15.926)
    }
   }
   rect(cart.position.x-1.82,cart.position.x+1.82,-12.88,-10.42);
 }
 if(y>=3.79&&y<12.7)rect(-4.88,4.97,-3,3.4);
 if(y<8.11){
   rect(5.9,12,-6.39,-1.36);
   if(!access)rect(-12,-5.9,-6.39,-1.36);
   else{
    rect(-12,-5.9,-6.39,-1.96);
    if(y<4.87)rect(stair.x-.94,stair.x+.94,-2.29,stair.front+.023)
   }
 }
 return [x,z];
}
function toggleFly(){
 exitTour();fly=!fly;
 if(!fly){
  let p=cam.position;let [x,z]=collide(p.x,p.z,1.62,true);
  p.set(x,deckEye(x,z),z);
 }
 ui();message(fly?'飛行  /  E・Q で昇降':'歩行  /  WASD で移動')
}
function move(dt){
 if(comp)return;
 const left=(keys.has('KeyA')||keys.has('ArrowLeft'))?1:0,right=(keys.has('KeyD')||keys.has('ArrowRight'))?1:0;
 const forward=(keys.has('KeyW')||keys.has('ArrowUp'))?1:0,back=(keys.has('KeyS')||keys.has('ArrowDown'))?1:0;
 const a=right-left+joystick.x,b=forward-back-joystick.y;
 const rise=fly?(+keys.has('KeyE')-keys.has('KeyQ')):0;
 if(!a&&!b&&!rise)return;
 exitTour();
 let s=dt*(keys.has('ShiftLeft')||keys.has('ShiftRight')?7.7:3.84)/Math.max(1,Math.hypot(a,b));
 let p=cam.position;
 const y=fly?T.MathUtils.clamp(p.y+s*rise,.59,16.57):1.62;
 let [x,z]=collide(p.x+s*(Math.cos(yaw)*a-Math.sin(yaw)*b),p.z+s*(-Math.cos(yaw)*b-Math.sin(yaw)*a),y,!fly);
 const floorHeight=deckEye(x,z);
 // Ease from the low dolly to walking eye height, preserving stair contacts.
 const walkY=view===0&&p.y<1.62?Math.min(floorHeight,p.y+2.47*dt):floorHeight;
 p.set(x,fly?y:walkY,z);dirty=true;
}
function resetInput(){
 for(const id of Object.keys(held))delete held[id];joystick.x=joystick.y=0;$('stick').hidden=true;keys.clear()
}
canvas.onpointerdown=e=>{
 if(comp)return;
 if(picking||e.altKey){
  setPick(false);exitTour();
  const r=canvas.getBoundingClientRect();
  const d=optics.pickDepth((e.clientX-r.left)/r.width,1-(e.clientY-r.top)/r.height);
  if(d>0){focusAt(d);message('ピント　/　'+$('focusOut').value)}
  return;
 }
 document.activeElement?.blur();
 canvas.setPointerCapture(e.pointerId);
 exitTour();$('help').hidden=true;
 const joy=e.pointerType==='touch'&&e.clientX<innerWidth*.43;
 held[e.pointerId]={joy,x:e.clientX,y:e.clientY};
 if(joy){$('stick').hidden=false;Object.assign($('stick').style,{left:e.clientX+'px',top:e.clientY+'px'});$('knob').style.transform='none'}
 ui()
};
canvas.onpointermove=e=>{
 let a=held[e.pointerId];if(!a)return;
 let dx=e.clientX-a.x,dy=e.clientY-a.y;
 if(a.joy){
  let k=1/Math.max(42,Math.hypot(dx,dy));joystick.x=dx*k;joystick.y=dy*k;
  $('knob').style.transform='translate('+(joystick.x*32)+'px,'+(joystick.y*32)+'px)';
 }else{
  let k=fov*Math.PI/180/Math.min(innerHeight,innerWidth)*1.47;
  yaw-=dx*k;pitch=T.MathUtils.clamp(pitch-dy*k,-1.465,1.465);
  cam.rotation.set(pitch,yaw,0,'YXZ');dirty=true;a.x=e.clientX;a.y=e.clientY;
 }
};
canvas.onlostpointercapture=e=>{
 if(held[e.pointerId]?.joy){joystick.x=joystick.y=0;$('stick').hidden=true}
 delete held[e.pointerId]
};
canvas.onwheel=e=>{exitTour();fov=T.MathUtils.clamp(fov+e.deltaY*.018,24,84);sizeFov();dirty=true};
for(let [id,key] of [['up','KeyE'],['down','KeyQ']]){
 $(id).onpointerdown=e=>{$(id).setPointerCapture(e.pointerId);keys.add(key)};
 $(id).onlostpointercapture=()=>keys.delete(key);
}
addEventListener('blur',resetInput);
function togglePause(){paused=!paused;ui()}
function toggleHud(){
 $('hud').classList.toggle('hidden');
 $('restore').hidden=!$('hud').classList.contains('hidden');
 if(!mobile)$('restore').hidden=true;
}
canvas.ondblclick=()=>{if($('hud').classList.contains('hidden'))toggleHud()};
function toggleHelp(){$('help').hidden=!$('help').hidden;ui()}
function split(x){let t=T.MathUtils.clamp(x/innerWidth*100,0,100);$('split').style.clipPath='inset(0 '+(100-t)+'% 0 0)';$('divider').style.left=t+'%'}
// The left frame is rendered once per look/view change. Moving the divider
// only changes a CSS clip, so the camera, reflections and clock stay matched.
function copyLeft(){
 const left=$('baseline');
 left.width=canvas.width;left.height=canvas.height;
 left.getContext('2d',{alpha:false}).drawImage(canvas,0,0);
}
function drawPair(){
 if(finalPair){
  // Fix the camera, world time and current treatment on both sides. Neither
  // the chosen look nor exposure is reset when entering or leaving a wipe.
  const u=uniforms.finalPass,store=u.value;
  try{
   u.value=0;render(clock,true);copyLeft();
   u.value=1;render(clock,true)
  }finally{u.value=store}
  dirty=false;return
 }
 if(studyPair){
  const save=studyCuts[cutStage][1].map(k=>[uniforms[k],uniforms[k].value]);
  try{for(const [u] of save)u.value=0;render(clock,true);copyLeft()}
  finally{for(const [u,n] of save)u.value=n}
  render(clock,true);dirty=false;return
 }
 if(servicePair||deckPair||filmPair){
  const key=(servicePair?serviceCuts:deckPair?deckCuts:filmCuts)[cutStage][1];
  const master=servicePair?uniforms.ops:deckPair?uniforms.deckFX:uniforms.cinema;
  const oldRig=uniforms.rig.value;
  if(deckPair)uniforms.rig.value=1;
  const old=master.value;master.value=1;
  const u=uniforms[key],value=u.value;
  try{
   u.value=0;render(clock,true);copyLeft();
   u.value=value;render(clock,true)
  }finally{u.value=value;master.value=old;uniforms.rig.value=oldRig}
  dirty=false;return
 }
 if(airPair){
  const key=airCuts[cutStage][1];
  const saved={};
  for(const k of new Set(['rig','airModel','atmo',key]))saved[k]=uniforms[k].value;
  try{
   uniforms.rig.value=uniforms.atmo.value=uniforms.airModel.value=1;
   const value=uniforms[key].value;uniforms[key].value=0;
   render(clock,true);copyLeft();
   uniforms[key].value=value;render(clock,true)
  }finally{for(const k in saved)uniforms[k].value=saved[k]}
  dirty=false;return
 }
 if(equipPair){
  let mask=works.mask;
  try{
   works.apply(equipmentCuts[cutStage][1]);render(clock,true);copyLeft();
   works.apply(7);render(clock,true)
  } finally {works.apply(mask)}
  dirty=false;return
 }
 if(lightPair){
  const old=uniforms.rig.value;
  const target=uniforms[gainKeys[cutStage-1]]||uniforms.rig;
  const value=target.value;
  try{
   uniforms.rig.value=1;target.value=0;
   render(clock,true);copyLeft();
   target.value=value;uniforms.rig.value=1;
   render(clock,true);
  }finally{
   target.value=value;uniforms.rig.value=old;
  }
  dirty=false;return;
 }
 const old=revision,level=uniforms.useLevel.value;
 if(old==='old')setVariant('full');
 assignFinish(!cleanSide);uniforms.useLevel.value=0;
 render(clock,true);copyLeft();
 assignFinish(false);uniforms.useLevel.value=mileage/100;
 render(clock,true);
 assignFinish(finishMode==='legacy');uniforms.useLevel.value=level;
 if(old==='old')setVariant(old);
 dirty=false;
}
function otherSide(){
 if(finalPair)return;
 if(studyPair)cutStage=(cutStage+1)%studyCuts.length;else if(servicePair)cutStage=(cutStage+1)%serviceCuts.length;else if(deckPair)cutStage=(cutStage+1)%deckCuts.length;else if(filmPair)cutStage=(cutStage+1)%filmCuts.length;else if(airPair)cutStage=(cutStage+1)%airCuts.length;else if(equipPair)cutStage=(cutStage+1)%equipmentCuts.length;else if(lightPair)cutStage=(cutStage+1)%cutNames.length;else cleanSide=!cleanSide;
 ui();if(test)drawPair()
}
$('pairToggle').onclick=otherSide;
function compare(materials=false){
 resetInput();comp=!comp;
 if(comp){
  const mask=uniforms.diagnostic.value;if(mask)channel(0);
  setPick(false);finalPair=materials==='final';studyPair=materials==='study';servicePair=materials==='service';deckPair=materials==='deck';filmPair=materials==='film';airPair=materials==='air';equipPair=materials==='works';lightPair=materials==='lights';cutStage=0;
  pair=materials===true||finalPair||studyPair||servicePair||deckPair||filmPair||lightPair||equipPair||airPair;
  cleanSide=false;
  if(pair)$('help').hidden=true;
  frozen={shot:uniforms.shotFocus.value,manual:uniforms.manualFocus.value,mask,pos:cam.position.clone(),yaw,pitch,fov,view,fly,clock,paused,tour};
  tour=false;paused=true;
  if(!pair){clock=0;stop(0);focusAt(0)}
  split(innerWidth*.5);
 }else{
  if(pair){$('baseline').width=$('baseline').height=1;pair=false;finalPair=false;lightPair=false;equipPair=false;airPair=false;filmPair=false;deckPair=false;servicePair=false;studyPair=false}
  ({yaw,pitch,fov,view,fly,clock,paused,tour}=frozen);
  if(frozen.mask&&revision!=='old'&&finishMode!=='legacy')channel(frozen.mask);
  uniforms.shotFocus.value=frozen.shot;uniforms.manualFocus.value=frozen.manual;focusUI();
  cam.position.copy(frozen.pos);cam.rotation.set(pitch,yaw,0,'YXZ')
 }
 $('refTitle').textContent=finalPair?'v0.12.1':'AAA 目標画';
 $('refTitle').hidden=pair&&!finalPair;
 $('goal').hidden=pair;
 $('baseline').hidden=!pair;
 $('pairToggle').hidden=!pair||finalPair;
 $('ref').classList.toggle('active',comp);$('hud').hidden=comp;layout();ui();
 if(test&&pair)drawPair();
}
$('ref').onpointerdown=e=>{
 if(e.target.closest('button'))return;$('ref').setPointerCapture(e.pointerId);split(e.clientX)
};
$('ref').onpointermove=e=>{if($('ref').hasPointerCapture(e.pointerId))split(e.clientX)};
let ctx,master,swirl,serviceSound;
async function sound(){
 if(!ctx){
  ctx=new AudioContext();master=ctx.createGain();master.gain.value=0;master.connect(ctx.destination);
  const reverb=ctx.createConvolver(),ir=ctx.createBuffer(2,Math.floor(ctx.sampleRate*2.6),ctx.sampleRate);
  for(let ch=0;ch<2;ch++){let data=ir.getChannelData(ch);for(let j=0;j<data.length;j++)data[j]=(rand()*2-1)*Math.pow(1-j/data.length,3)}
  reverb.buffer=ir;reverb.connect(master);
  function connect(o,a){const g=ctx.createGain();g.gain.value=a;o.connect(g);g.connect(master);g.connect(reverb)}
  for(let f of [36.71,54.82,73.42,74.07,110.17,219.62]){
    const o=ctx.createOscillator();o.frequency.value=f;connect(o,Math.min(.055,2.54/f));o.start()
  }
  const src=ctx.createBufferSource(),buffer=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate);
  const d=buffer.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=rand()*2-1;
  src.buffer=buffer;src.loop=true;
  swirl=ctx.createBiquadFilter();swirl.type='lowpass';swirl.frequency.value=540;src.connect(swirl);connect(swirl,.156);src.start();
  // Band-limited contact hiss and valve discharge share the bay impulse response.
  const zone=(input,hz,q,pan)=>{
   const bp=ctx.createBiquadFilter(),g=ctx.createGain(),p=ctx.createStereoPanner();
   bp.type='bandpass';bp.frequency.value=hz;bp.Q.value=q;p.pan.value=pan;
   g.gain.value=0;input.connect(bp);bp.connect(g);g.connect(p);p.connect(master);p.connect(reverb);return g.gain
  };
  const motor=ctx.createOscillator();motor.type='triangle';motor.frequency.value=136;motor.start();
  const torch=zone(src,2450,1.43,.36),valve=zone(src,972,.61,0),drive=zone(motor,195,.8,0);
  const score=inspectionSound(ctx,master,reverb,src),ignitionScore=ignitionSound(ctx,master,reverb,src);
  const rigSound=motionSound(ctx,master,reverb,src);
  serviceSound=()=>{
   const {u=0,arc,vent,move,scan,active,live,task}=service.info,now=ctx.currentTime;
   rigSound(lab,now,!paused&&!document.hidden);
   const v=active&&!document.hidden&&!paused?1:0;
   const power=projection.active&&projection.power;
   score(projection.active&&!power?projection.t:-1,now,!paused&&!document.hidden);
   ignitionScore(power?projection.t:-1,now,!paused&&!document.hidden);
   torch.setTargetAtTime(v*(arc||0)*.079,now,.031);
   valve.setTargetAtTime(v*(vent||0)*.117,now,.094);
   const speed=power?move:live?windowAt(u,5.94,6.4,7.6,8.36)+windowAt(u,9.06,9.61,10.28,11.65):0;
   motor.frequency.setTargetAtTime(123+89*(move||0)+162*(scan||0),now,.07);
   drive.setTargetAtTime(v*(.032*speed+.014*(scan||0)+.021*(task||0)*windowAt(u,.09,.3,1.33,1.83)),now,.065);
  };
  document.addEventListener('visibilitychange',serviceSound);

 }
 await ctx.resume();let on=$('sound').getAttribute('aria-pressed')!=='true';
 press('sound',on);press('labSound',on);master.gain.setTargetAtTime(on?.64:0,ctx.currentTime,.18)
}
$('finalPass').onchange=e=>{
 uniforms.finalPass.value=Number(e.target.checked);lastShadow=-1000;dirty=true
};
const actions={finalCompare:()=>compare('final'),targetCompare:()=>{$('help').hidden=true;compare()},opsCompare:()=>compare('service'),deckButton:()=>compare('deck'),filmCompare:()=>compare('film'),filmButton:()=>compare('film'),airCompare:()=>compare('air'),airButton:()=>compare('air'),bayCompare:()=>compare('works'),worksButton:()=>compare('works'),lightCompare:()=>compare('lights'),matCompare:()=>compare(true),next:()=>seek(view+1),prev:()=>seek(view-1),shot:()=>seek(view),tour:tourMode,pause:togglePause,fly:toggleFly,compare,refEnd:compare,settings:toggleHelp,hide:toggleHud,restore:toggleHud,sound};
for(const [id,fn] of Object.entries(actions))$(id).onclick=fn;
for(const el of $('looks').children)el.onclick=()=>style(+el.dataset.look);
$('expo').oninput=e=>{uniforms.ev.value=.785*Math.pow(2,+e.target.value);dirty=true};
for(let el of effects)el.onchange=()=>{uniforms[el.dataset.uniform].value=Number(el.checked);refreshAir();dirty=true};
$('quality').onchange=()=>{autoTier=0;layout()};
addEventListener('resize',layout);
addEventListener('keydown',e=>{
 if(!$('start').hidden)return;
 if(lab.active){labKey(e);return}
 if(!comp&&!projection.active&&e.shiftKey&&e.code==='KeyM'&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
  e.preventDefault();if(!e.repeat)enterLab();return
 }
 if(!comp&&e.shiftKey&&e.code==='KeyG'&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
  e.preventDefault();if(e.repeat)return;
  $('edgeAA').checked=true;uniforms.edgeAA.value=1;cinema(true);
  $('stableEdge').click();
  message(uniforms.stableEdge.value?'輪郭の安定化　ON':'輪郭の安定化　OFF');
  return
 }
 if(projection.active){reelKey(e);return}
 if(!comp&&e.shiftKey&&(e.code==='KeyT'||e.code==='KeyB')&&!e.ctrlKey&&!e.altKey&&!e.metaKey){e.preventDefault();if(!e.repeat)enterReel(e.code==='KeyB');return}
 if((e.target.nodeName==='SELECT'||e.target.nodeName==='INPUT')&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Enter'].includes(e.code))return;
 if(e.ctrlKey||e.metaKey||e.altKey)return;
 if(/^Digit[123]$/.test(e.code)){style(+e.code.slice(-1)-1);return}
 if(e.repeat)return;
 if(pair){
  if(e.code==='Enter')e.preventDefault();
  if(['Enter','KeyP','KeyK','KeyZ','KeyJ','Escape','KeyC'].includes(e.code))compare();
  else if(e.code==='KeyN')otherSide();
  return;
 }
 if(e.shiftKey&&!comp){
  if(e.code==='KeyC'){e.preventDefault();compare('final');return}
  if(e.code==='KeyL'){studyView(view>=36&&view<39?view-35:0);return}
  if(e.code==='KeyK'){compare('study');return}
  if(e.code==='KeyF'){gust();return}
  if(e.code==='KeyY'){setStudy('volumeOn',!uniforms.volumeOn.value);if(uniforms.volumeOn.value)enableFlow();message(uniforms.volumeOn.value?'流体煙':'従来の蒸気');return}
  if(e.code==='KeyV'){setStudy('inkOn',!uniforms.inkOn.value);if(!mode)style(2);message(uniforms.inkOn.value?'新セル調':'旧セル調');return}
  if(e.code==='KeyJ'){compare('service');return}
  if(e.code==='KeyO'){setService(!uniforms.ops.value);message(uniforms.ops.value?'整備サイクル　ON':'整備サイクル　OFF');return}
  if(e.code==='KeyP'){opView(view>=32&&view<35?view-31:0);return}
 }
 if(e.code==='KeyU'){setEquipment(!works.mask);return}
 if(e.code==='KeyL'){lighting(!uniforms.rig.value);message(uniforms.rig.value?'照明　/　新照明':'照明　/　v0.3.0');return}
 if(e.code==='KeyB'){treatment(finishMode==='legacy'?lastFinish:'legacy');return}
 if(e.code==='KeyN'){treatment(finishMode==='clean'?'used':'clean');return}
 if(e.code==='KeyV'){assembly(revision==='old'?'full':'old');return}
 if(e.code==='KeyX'){assembly(revision==='frame'?'full':'frame');return}
 if(comp){if(['KeyC','Escape'].includes(e.code))compare();return}
 if(e.code==='Enter'){e.preventDefault();compare(e.shiftKey?'deck':'film');return}
 if(e.code==='Slash'){cinema(!uniforms.cinema.value);message(uniforms.cinema.value?'映像　/　v0.7.0':'映像　/　v0.6.0');return}
 if(e.code==='Minus'){
  if(uniforms.deckFX.value&&uniforms.rig.value)floorFinish(false);else showFloor();
  message(uniforms.deckFX.value?'甲板と金属　/　v0.8.0':'甲板と金属　/　v0.7.0');return
 }
 if(e.code==='Comma'){$('help').hidden=true;seek(view<28||view>=31?28:view+1);return}
 if(e.code==='Period'){$('help').hidden=true;seek(view<25||view>=27?25:view+1);return}
 if(e.code==='KeyY'){air(!$('airEnabled').checked);message($('airEnabled').checked?'大気　/　v0.6.0':'大気　/　v0.5.0');return}
 if(e.code==='KeyO'){$('help').hidden=true;seek(view<22||view>=24?22:view+1);return}
 if(e.code==='Digit0'){$('help').hidden=true;seek(view<17||view>=21?17:view+1);return}
 if(/^Digit[789]$/.test(e.code)){$('help').hidden=true;seek(+e.code.slice(-1)+7);return}
 if(/^Digit[456]$/.test(e.code)){closeup(+e.code.slice(-1)+7);return}
 if(e.code==='KeyI'){channel((uniforms.diagnostic.value+1)%4);message('材質　/　'+$('channel').selectedOptions[0].textContent);return}
 if(e.code==='Escape'){
  setPick(false);
  if(uniforms.diagnostic.value)channel(0);
  if($('hud').classList.contains('hidden'))toggleHud();
  if(!$('help').hidden)toggleHelp();
  exitTour();return;
 }
 if(e.code==='KeyR'){clock=0;seek(0);return}
 let k={KeyP:'airCompare',KeyK:'bayCompare',KeyJ:'lightCompare',KeyZ:'matCompare',KeyH:'hide',KeyM:'sound',KeyG:'settings',KeyT:'tour',KeyC:'compare',Space:'pause',BracketLeft:'prev',BracketRight:'next',KeyF:'fly'}[e.code];
 if(k){e.preventDefault();actions[k]()}else keys.add(e.code)
});
addEventListener('keyup',e=>keys.delete(e.code));
document.addEventListener('visibilitychange',()=>{adapt.reset();prev=start=performance.now();frames=0});
function loop(now){
 const dt=Math.max(.001,Math.min((now-prev)/1000,.095));prev=now;
 if(lab.pilot&&!fitting.active)pollPilotPad(dt);
 if(lab.active){if(!paused&&!document.hidden)tickLab(dt)}
 else if(projection.active){if(!paused&&!document.hidden)stepReel(dt)}
 else if(!paused&&!document.hidden){clock+=dt*serviceRate;if(!$('help').hidden)syncService();if(tour){travel+=dt;cruise(travel)}dirty=true}
 if(paused)adapt.reset();
 if(!projection.active&&!lab.active)move(dt);
 if(dirty){if(pair)drawPair();else render(clock,paused);if(lab.active&&!lab.pilot)drawLabOverlay();dirty=false;frames++}
 if(serviceSound)serviceSound();
 if(swirl)swirl.frequency.setTargetAtTime(370+Math.cos(clock*.38)*166+Math.sin(clock*1.8)*41,ctx.currentTime,.18);
 if(now-start>1600){
   fps=frames*1000/(now-start);
   const live=!paused&&!document.hidden&&$('quality').value==='auto';
   const next=adapt.step(autoTier,budget(autoTier,canUseMS).last,fps,live);
   if(next!==autoTier){autoTier=next;layout()}
   const aa=!uniforms.cinema.value||!uniforms.edgeAA.value||uniforms.diagnostic.value?'AA OFF':
    (capture.samples?'MSAA 4×':'AA')+(uniforms.stableEdge.value?' ＋ 安定化':'');
   $('status').textContent='v1.34.0   /   '+canvas.width+' × '+canvas.height+'   /   '+(paused?'HOLD':fps.toFixed(0)+' FPS')+'   /   '+(hdr?'HDR':'LDR')+'   /   '+aa;
   start=now;frames=0
 }
 requestAnimationFrame(loop)
}
// Idle chrome belongs only to the interactive bay. An input over the
// hidden tools first reaches the canvas, so it cannot activate a hidden button.
let fadeTimer;
function wakeControls(){
 const hud=$('hud');
 hud.classList.remove('resting');clearTimeout(fadeTimer);
 if(!$('autoHud').checked||test)return;
 fadeTimer=setTimeout(()=>{
  if(comp||projection.active||!$('help').hidden||picking||hud.hidden||
     hud.classList.contains('hidden')||document.hidden||hud.querySelector(':focus-visible'))return;
  hud.classList.add('resting');
 },4300)
}
$('autoHud').checked=!matchMedia('(prefers-reduced-motion: reduce)').matches;
$('autoHud').onchange=wakeControls;
for(const name of ['pointerdown','pointermove','pointerup','wheel','keydown','focusin','resize','pageshow','visibilitychange'])
 addEventListener(name,wakeControls,{passive:true,capture:true});
setupProjection();layout();seek(0);style(0);setupLab();setupPilot();
if(!test){
 const film=new URLSearchParams(location.search).get('film');
 const opts=new URLSearchParams(location.search);
 if(location.hash==='#motion-lab'||opts.get('lab')==='1')enterLab();
 else if(document.documentElement.dataset.lab||location.hash==='#pilot'||opts.get('pilot')==='1')enterPilot();
 else if(location.hash==='#start-up'||film==='2')enterReel(true);
 else if(location.hash==='#film'||film==='1')enterReel();
 if(lab.pilot?.field&&(document.documentElement.dataset.fit||opts.has('fit')))fitNew(Math.max(0,Math.min(7,Number(opts.get('fit'))||0))|0);
}
window.meridian={pilot:{enter:enterPilot,exit:exitPilot,reset:()=>{if(lab.pilot)pilotReset()},info:pilotInfo},motion:labAPI,service:setService,setChannel,opView,inspection:()=>service.info,floorFinish,floorGain,version:'1.34.0',get finalPass(){return !!uniforms.finalPass.value},reel:{play:enterReel,ignite:()=>enterReel(true),exit:leaveReel,seek:jumpReel,info:reelState},setStudy,studyView,gust,quiet,windState:wind.status,cinema,lensGain,focusAt,air,airGain,equipment,lighting,lightGain,select:seek,style,assembly,treatment,channel,stats:()=>({ink:!!uniforms.inkOn.value,volume:!!uniforms.volumeOn.value,studyGains:studyKeys.map(k=>uniforms[k].value),floor:!!uniforms.deckFX.value,floorGains:deckKeys.map(k=>uniforms[k].value),cinema:!!uniforms.cinema.value,focus:uniforms.manualFocus.value||uniforms.shotFocus.value,samples:capture.samples,air:!!(uniforms.airModel.value&&uniforms.rig.value&&uniforms.atmo.value),airGains:airKeys.map(k=>uniforms[k].value),equipment:works.mask,lighting:!!uniforms.rig.value,gains:gainKeys.map(k=>uniforms[k].value),view,mode,revision,finishMode,wear:uniforms.useLevel.value,channel:uniforms.diagnostic.value,fly,comp,pair,paused,tour,clock,position:cam.position.toArray(),yaw,pitch,frames,triangles:renderer.info.render.triangles,hdr})};
if(test){
 $('start').hidden=true;
 window.reelStep=dt=>{if(projection.active&&!paused)stepReel(dt);return reelState()};
 window.reelFrame=(t,l=0,lock=false,rack=true,ms=false,power=false,lit=true)=>{
  uniforms.useMS.value=+ms;style(l);clock=t+reelIn;
  const s=placeReel(t,lock,rack,power,lit);render(clock,false);return s
 };
 window.rigTest=service.rigTest;
 window.pilotTake=pilotTake;
 window.orreryPieces=()=>{
  const h=lab.pilot?.titan;
  if(!h?.fragments)return [0,0];
  const free=h.fragments.filter(d=>d.obj?.visible).length;
  const instances=new Set(h.fragments.filter(d=>d.batch).map(d=>d.batch));
  return [free,Array.from(instances).reduce((n,m)=>n+m.count,0)];
 };
 window.fitTake=(index,tick,az=0,zoom=1,el=0)=>{
  if(!fitting.active||index!==fitting.index||tick<fitting.tick)fitNew(index,tick);
  else fitAdvanceTo(tick);
  Object.assign(fitting,{az,zoom,el});fitCamera();render(clock,true);
  return {tick:fitting.tick,kit:lab.pilot.kit?.fan,triangles:renderer.info.render.triangles};
 };
 window.pilotStep=dt=>{if(lab.pilot&&!fitting.active)pollPilotPad(dt,lab.pilot.time*1000);if(lab.pilot&&!paused)pilotUpdate(dt);return pilotInfo()};
 window.pilotRender=()=>{if(lab.pilot)render(clock,true)};
 window.labTake=t=>{lab.recording=true;const pan=gaitEase((t-.93)/2.45);
   if(lab.index>=16){
    const orbit=gaitEase((t+.03)/3.16);
    lab.az=-1.58+orbit*1.77+.33*Math.sin(Math.PI*orbit);lab.el=.095-.16*orbit-.085*Math.sin(Math.PI*orbit);
   }else{lab.az=-2.08+pan*1.55;lab.el=.05-pan*.154}
   seekLab(t);render(clock,true)};
 window.sampleService=(t,powerTime=-1)=>{syncPower(powerTime);animate(t);return service.info};
 window.powerSample=()=>({state:powerRig.phase,eye:uniforms.eyePoint.value.toArray(),bus:uniforms.busPoint.value.toArray(),lit:powerRig.lit,active:powerRig.active});
 window.recordFrame=(i,t,l=0)=>{seek(i);style(l);uniforms.useMS.value=0;clock=t;render(t,false)};
 window.refocus=m=>{focusAt(m);optics.develop(true)};
 window.micro=dx=>{cam.setViewOffset(canvas.width,canvas.height,dx,0,canvas.width,canvas.height);render(clock,true);cam.clearViewOffset()};
 window.traverseSteps=(dt,count)=>{for(let i=0;i<count;i++)move(dt);return meridian.stats()};
 window.hoseTest=()=>{
   let maxError=0,loss=0,minY=Infinity,maxZ=-Infinity,first,travel=0;
   for(let i=0;i<=140;i++){
    animate(i*.43);
    for(let [j,line] of works.bundle.cords.entries()){
     const shape=line.shape,A=line.source.localToWorld(line.a.clone()),B=line.tail.localToWorld(line.b.clone());
     maxError=Math.max(maxError,A.distanceTo(shape[0].p),B.distanceTo(shape.at(-1).p));
     let arc=0;
     for(let idx=1;idx<shape.length;idx++){
       const {p}=shape[idx];arc+=p.distanceTo(shape[idx-1].p);minY=Math.min(minY,p.y);
       if(p.x< -7.24&&p.x> -8.62)maxZ=Math.max(maxZ,p.z)
     }
     loss=Math.max(loss,Math.abs(arc/line.L-1));
     if(j===1){const m=shape[14].p;first??=m.clone();travel=Math.max(travel,m.distanceTo(first))}
    }
   }
   animate(clock);return {maxError,loss,minY,maxZ,travel}
 };
 window.fixtureInfo=()=>works.lists.map(list=>list.map(mesh=>({name:mesh.name,triangles:mesh.geometry.index.count/3})));
 window.variant=assembly;window.parts=()=>{
  const info={};
  for(const root of [legacyRoot,model.root]){
   let count=0;root.traverse(obj=>{
    if(!obj.geometry||obj.userData.poseLink)return;
    const g=obj.geometry;
    let triangles=g.index.count/3;
    count+=triangles;
    info[root.name+'/'+obj.name]={triangles,normalErrors:0};
    const pos=g.attributes.position,normal=g.attributes.normal;
    for(let i=0;i<normal.count;i++){
      const n=V().fromBufferAttribute(normal,i),q=V().fromBufferAttribute(pos,i);
      if(!(isFinite(q.x+q.y+q.z)&&Math.abs(n.length()-1)<.001))info[root.name+'/'+obj.name].normalErrors++;
    }
   });info[root.name]=count
  }
  return info;
 };window.shot=shot;window.collisionTest=collide;
 window.draw=(t,l)=>{clock=t;style(l);render(t,true);return window.meridian.stats()};
 window.snap=(n,l)=>{seek(n);return window.draw(0,l)};
 window.step=(dt=.04)=>{move(dt);render(clock,true);return window.meridian.stats()};
}else requestAnimationFrame(now=>{
 loop(now);
 if(!renderer.getContext().isContextLost())$('start').hidden=true;
 wakeControls();
});
