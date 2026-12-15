function missionMenu(p){return !!(p?.mission?.brief||p?.mission?.report)}
// One tiny offscreen draw per material during briefing. A compile alone can
// still leave the first draw, texture upload and driver specialisation to the
// intrusion frame. Reuse the live buffers, with no changes to scene visibility.
function prepareSortie(deck){
 if(deck.prepared)return;
 deck.rival??=buildRival(deck.horizon);
 deck.rival.root.visible=false;
 const stage=new T.Scene(),materials=new Set();
 function sample(mesh,mat){
  if(materials.has(mat))return;
  materials.add(mat);
  const proxy=mesh.isInstancedMesh?new T.InstancedMesh(mesh.geometry,mat,1):new T.Mesh(mesh.geometry,mat);
  if(mesh.instanceColor)proxy.setColorAt(0,new T.Color());
  proxy.frustumCulled=false;
  stage.add(proxy);
 }
 for(const root of [deck.horizon,pack.flames])root.traverse(obj=>{
  if(!obj.isMesh||obj===deck.floor)return;
  sample(obj,obj.material);
 });
 sample(deck.kites[0],deck.kites[0].userData.sight.ghost);
 const previous=renderer.getRenderTarget(),probe=new T.WebGLRenderTarget(16,16,{type:capture.texture.type});
 const eye=new T.PerspectiveCamera(50,1,.1,100);
 eye.position.set(0,6,15);eye.lookAt(0,3,0);
 try{
  renderer.setRenderTarget(probe);
  renderer.render(stage,eye);
  if(optics.support4&&uniforms.useMS.value&&uniforms.edgeAA.value&&uniforms.cinema.value){
   probe.dispose();probe.samples=4;
   renderer.setRenderTarget(probe);
   renderer.render(stage,eye);
  }
  deck.prepared=true;
 }finally{
  renderer.setRenderTarget(previous);
  probe.dispose();
  for(const mesh of stage.children)if(mesh.isInstancedMesh)mesh.dispose();
 }
}
function setupMission(){
 const dest=$('sortieSelect');
 for(const option of $('pilotCourse').options)if(!option.value.startsWith('mission')&&option.value!=='compare')dest.add(option.cloneNode(true));
 dest.onchange=()=>{
  const target=$('pilotCourse');
  target.value=dest.value;dest.selectedIndex=0;dest.blur();
  target.dispatchEvent(new Event('change'));
 };
}
function launchMission(demo){
 cockpit.demo=demo;cockpit.demoMode='mission';cockpit.demoTime=0;
 cockpit.tactical=cockpit.duel=cockpit.drill=true;
 if(demo)cockpit.support=cockpit.rapid=cockpit.chargeEnabled=cockpit.fastAir=true;
 cockpit.view=0;
 pilotReset();
 lab.pilot.mission.brief=false;pilotFrame();
}
// Orbit the real chassis; lerping the camera's position through the pilot
// would clip the back-mounted equipment as the controls become available.
function launchCamera(p){
 const m=p.mission;
 if(!m.brief&&(!cockpit.motion||p.time>=.87))return;
 const w=m.brief?1:1-gaitEase(p.time/.87);
 const portrait=cam.aspect<.99,dist=portrait?25:24.6;
 const look=cam.quaternion.clone(),dst=cam.position.clone();
 const az=Math.atan2(dst.x,dst.z),rad=Math.hypot(dst.x,dst.z);
 const angle=az+arcDelta(2.24-az)*w,reach=rad+(dist-rad)*w;
 cam.position.set(Math.sin(angle)*reach,dst.y+(5.35-dst.y)*w,Math.cos(angle)*reach);
 cam.lookAt(0,portrait?5.65:7.38,0);
 cam.quaternion.slerp(look,(1-w)**5);
 cam.fov+=( (portrait?55:Math.max(37,43/cam.aspect))-cam.fov)*w;
 cam.translateX(-w*(portrait?0:Math.min(13,dist*Math.tan(cam.fov*Math.PI/360)*cam.aspect*.45)));
}
function syncMissionHUD(p,label){
 const m=p.mission,root=$('cockpit'),card=$('sortieMenu'),flash=$('sortieCall');
 const menu=missionMenu(p),mob=m&&!p.ace;
 root.classList.toggle('briefing',menu);
 root.classList.toggle('squad',!!mob);
 card.hidden=!menu;flash.hidden=true;
 if(!m)return;
 if(menu){
  const r=m.report;
  $('sortieBrief').hidden=!!r;$('sortieResult').hidden=!r;
  card.classList.toggle('summary',!!r);
  card.classList.toggle('failed',!!r&&!r.win);
  label('sortieHelp',pilotPad.name?'左スティック 移動　／　□ 長押し 連射　／　L1 ステップ':
   matchMedia('(pointer:coarse)').matches?'左パッドで移動　／　射撃を長押し　／　敵をタップでロック':'WASD 移動　／　左クリック長押し 連射　／　Z ステップ');
  label('briefKey',pilotPad.name?'×':matchMedia('(pointer:coarse)').matches?'':'ENTER');
  label('retryKey',pilotPad.name?'×':matchMedia('(pointer:coarse)').matches?'':'R');
  label('watchKey',pilotPad.name?'△':matchMedia('(pointer:coarse)').matches?'':'I');
  label('sortieSound',$('sound').getAttribute('aria-pressed')==='true'?'音声 ON':'音声 OFF');
  if(r){
   label('debriefTitle',r.win?'MISSION CLEAR':'MISSION FAILED');
   label('debriefCode',(cockpit.demo?'実演記録':'作戦記録')+'　/　薄明の迎撃線');
   label('finalRank',r.rank);
   label('finalTime',r.time.toFixed(2)+' s');
   label('finalKills',r.kills+' / '+missionCount);
   label('finalAce',r.win?'撃破':p.ace?'健在':'未遭遇');
   label('finalHealth',r.health+' / 120');
   label('finalCuts',String(r.cuts));
   label('finalChain',String(r.best));
   label('rankNote',r.win?'S 条件　45秒以内  ·  残りHP 90以上  ·  誘導切断 2回以上':
    '攻撃の予告が出たらステップで誘導を切ろう。');
  }
  return;
 }
 label('drillScore',p.ace?'09 / 09':'FD / 320 M');
 if(mob){
  const bar=$('aceHud');
  bar.hidden=false;
  bar.classList.remove('opening','overdrive');
  label('aceCall',m.phase==='alarm'?'UNKNOWN':'KITE　'+String(m.kills).padStart(2,'0')+' / 09');
  label('aceState',m.phase==='alarm'?'急速接近':m.phase==='inbound'?'増援接近':'第 '+(m.group+1)+' 波　 '+p.time.toFixed(1)+' s');
  for(let j=0;j<3;j++){
   const u=p.arena.units[j],row=$(['aceSH','aceHP','aceEN'][j]);
   row.style.setProperty('--level',String(u.hp/u.cap));
  }
 }
 const age=p.time-m.entry,gap=m.deadline-p.time;
 const alarm=m.phase==='alarm',reinforce=m.phase==='inbound',start=!m.group&&!m.deadline;
 if(m.result||!(alarm||reinforce||start)||m.brief)return;
 const delay=alarm?.47:reinforce?.28:.15,end=start?1.45:m.deadline-m.entry;
 if(age<delay||age>end||gap<0&&!start)return;
 flash.hidden=false;
 flash.classList.toggle('warning',alarm);
 flash.style.opacity=gaitEase((age-delay)/.16)*gaitEase((end-age)/.23);
 flash.style.setProperty('--progress',String(gaitSat((age-delay)/(end-delay))));
 label('sortieNotice',alarm?'CARMINE':reinforce?'REINFORCEMENTS':'ENGAGE');
 label('sortieMsg',alarm?'警戒　／　高機動機が乱入':reinforce?(m.group?'増援　／　低空から接近':'増援　／　上空から接近'):'第七甲板　／　敵編隊を迎撃');
 if(!start)$('killNote').hidden=true;
}
