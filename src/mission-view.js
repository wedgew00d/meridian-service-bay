function missionMenu(p){return !!(p?.mission?.brief||p?.mission?.report)}
// One tiny offscreen draw per material during briefing. A compile alone can
// still leave the first draw, texture upload and driver specialisation to the
// intrusion frame. Reuse the live buffers, with no changes to scene visibility.
function prepareSortie(deck){
 // SKYWAY can be the first sortie on a direct link. Warm the extra debris
 // materials when the player subsequently enters ECLIPSE for the first time.
 if(deck.prepared&&deck.warmedBoss===deck.orrery)return;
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
  deck.prepared=true;deck.warmedBoss=deck.orrery;
 }finally{
  renderer.setRenderTarget(previous);
  probe.dispose();
  for(const mesh of stage.children)if(mesh.isInstancedMesh)mesh.dispose();
 }
}
function setupMission(){
 for(const base of ['blip','pick']){
  const src=$(base+0);
  for(let i=6;i<kiteSlots.length;i++){
   const s=src.cloneNode(true);s.hidden=true;s.id=base+i;src.parentElement.append(s);
  }
 }
 initWingTurn();
 const dest=$('sortieSelect');
 const seaChoices=$('seaChoices').cloneNode(true);
 seaChoices.id='briefSeaChoices';dest.add(seaChoices);
 for(const option of $('pilotCourse').options)if(!option.value.startsWith('climate-')&&option.value!=='missionDemo'&&option.value!=='compare')dest.add(option.cloneNode(true));
 dest.onchange=()=>{
  const target=$('pilotCourse');
  target.value=dest.value;dest.selectedIndex=0;dest.blur();
  target.dispatchEvent(new Event('change'));
 };
}
function launchMission(demo){
 // Preserve the phase of waves and spray across the continuous camera move.
 // Recorded takes start from a fixed clock so they remain reproducible.
 const prior=lab.pilot;
 const seaClock=!demo&&prior?.outdoors&&prior.mission?.brief?(prior.titan?.show||prior.mission.seaClock||0):0;
 cockpit.demo=demo;cockpit.demoMode='mission';cockpit.demoTime=0;
 cockpit.tactical=cockpit.duel=cockpit.drill=true;
 if(demo)cockpit.support=cockpit.rapid=cockpit.chargeEnabled=cockpit.fastAir=true;
 cockpit.view=0;
 pilotReset();
 lab.pilot.mission.brief=false;
 if(seaClock)lab.pilot.mission.seaClock=seaClock;
 pilotFrame();
}
// Orbit the real chassis; lerping the camera's position through the pilot
// would clip the back-mounted equipment as the controls become available.
function launchCamera(p){
 const m=p.mission;
 if(!m.brief&&(!cockpit.motion||p.time>=.87))return;
 const w=m.brief?1:1-gaitEase(p.time/.87);
 const portrait=cam.aspect<.99,dist=p.outdoors?(portrait?33:33.5):portrait?25:24.6;
 const look=cam.quaternion.clone(),dst=cam.position.clone();
 const az=Math.atan2(dst.x,dst.z),rad=Math.hypot(dst.x,dst.z);
 const angle=az+arcDelta((p.front?-.16:p.city?-.011:p.sky?-.493:p.outdoors?-.359:2.24)-az)*w,reach=rad+(dist-rad)*w;
 cam.position.set(Math.sin(angle)*reach,dst.y+((p.front?8.8:p.city?13.66:p.sky?10.3:p.outdoors?8.3:5.35)-dst.y)*w,Math.cos(angle)*reach);
 cam.lookAt(0,portrait?5.65:p.outdoors?6.3:7.38,0);
 cam.quaternion.slerp(look,(1-w)**5);
 cam.fov+=( (portrait?55:Math.max(37,43/cam.aspect))-cam.fov)*w;
 cam.translateX(-w*(portrait?0:Math.min(13,dist*Math.tan(cam.fov*Math.PI/360)*cam.aspect*.45)));
}
function syncMissionHUD(p,label){
 const m=p.mission,root=$('cockpit'),card=$('sortieMenu'),flash=$('sortieCall');
 const menu=missionMenu(p),mob=m&&!p.ace,boss=!!p.titan;
 root.classList.toggle('eclipse',boss);
 root.classList.toggle('ocean',!!p.outdoors);
 root.classList.toggle('aloft',!!p.sky);
 root.classList.toggle('front',!!p.front);
 root.classList.toggle('metro',!!p.city);
 root.classList.toggle('skyCruise',!!((p.front||p.sky)&&p.cruise));
 if(root.dataset.climate!==(p.front?'street':p.city?'city':p.sky?'sky':p.sea?'ocean':'deck')){
  root.dataset.climate=p.front?'street':p.city?'city':p.sky?'sky':p.sea?'ocean':'deck';
  for(const menu of [$('pilotCourse'),$('sortieSelect')]){
   const opt=menu.querySelector('option[value=skyway]');
   if(opt)opt.textContent='作戦 03　'+(p.front?'海岸通りの防衛線':p.city?'湾岸の迎撃線':p.sky?'雲上の迎撃線':p.sea?'外洋の迎撃線':'暁の回廊');
  }
 }
 if(root.dataset.streetForm!==(p.front?String(cockpit.deepTrees):'')){
  root.dataset.streetForm=p.front?String(cockpit.deepTrees):'';
  for(const opt of root.querySelectorAll('option[value=streetTrees]')){
   opt.disabled=opt.hidden=!p.front;
   opt.textContent='街路樹　'+(cockpit.deepTrees?'立体 → 従来':'従来 → 立体')+'　,';
  }
 }
 if(root.dataset.cityLamp!==(p.city?String(cockpit.cityLight):'')){
  root.dataset.cityLamp=p.city?String(cockpit.cityLight):'';
  for(const opt of root.querySelectorAll('option[value=cityLight]')){
   opt.disabled=opt.hidden=!p.city;
   opt.textContent='都市光　'+(cockpit.cityLight?'ON → OFF':'OFF → ON')+'　,';
  }
 }
 $('cloudSwitch').hidden=!((p.sky||p.front)&&p.cruise);
 $('cloudSwitch').setAttribute('aria-pressed',String(p.front?cockpit.streetDetail:cockpit.condensation));
 label('cloudSwitch',p.front?'街路樹・車':'飛行雲');
 $('cloudSwitch').title=(p.front?'街路樹・車両':'飛行雲')+'を切替　.';
 root.classList.toggle('briefing',menu);
 root.classList.toggle('squad',!!mob);
 root.classList.toggle('rush',!!m?.rush);
 root.classList.toggle('wide',!!m?.wide);
 const transit=!!m?.nav&&!menu&&!m.result;
 $('skyGuide').hidden=$('skyBlip').hidden=!transit;
 root.classList.toggle('route',transit);
 if(transit){
  const dx=m.nav.x-p.x,dz=m.nav.z-p.z;
  // Same camera used to project KITE targets. A behind-camera destination
  // keeps the correct left/right bearing instead of flipping across the HUD.
  const view=V(dx,4,dz).applyMatrix4(cam.matrixWorldInverse);
  const dir=cam.getWorldDirection(V());
  const angle=arcDelta(Math.atan2(dir.x,dir.z)-Math.atan2(dx,dz));
  const side=angle<0?-1:1,behind=view.z>=0;
  const target=view.applyMatrix4(cam.projectionMatrix);
  const w=innerWidth,h=innerHeight,pad=Math.min(84,w*.24);
  const x=behind?(.5+.5*side)*w:(.5+.5*target.x)*w;
  const off=behind||x<0||x>w;
  // Leave the controls clear when the bearing moves to the left edge.
  const labelY=h<=490?(x<244?184:145):w<=360?215:w<=660?185:Math.min(178,h*.38);
  const y=off?h*.51:(.5-.5*target.y)*h-(h<490?24:45);
  const guide=$('skyGuide');
  guide.style.left=Math.max(pad,Math.min(w-pad,x))+'px';
  guide.style.top=Math.min(.59*h,Math.max(labelY,y))+'px';
  guide.classList.toggle('outside',off);
  guide.style.setProperty('--pointer',off?(side*90)+'deg':'180deg');
  const remaining=Math.max(0,Math.ceil(m.distance-66));
  const destination=p.front?(m.group===0?'中央広場':'港湾区'):'BC'[m.group]+' 区';
  label('skyWaypoint',destination+'　'+remaining+' m');
  label('skyDrive',off?(side>0?'右へ旋回':'左へ旋回'):m.cruise>.59?'高速巡航':pilotPad.name?'左スティック ↑':matchMedia('(pointer:coarse)').matches?'左パッド ↑':'W 長押しで巡航');
  guide.style.setProperty('--travel',gaitSat(1-(m.distance-66)/Math.max(1,m.startDistance-66)));
  const dot=$('skyBlip');
  dot.style.left=(50+dx/m.distance*39)+'%';dot.style.top=(50+dz/m.distance*39)+'%';
 }
 card.hidden=!menu;flash.hidden=true;
 if(!m)return;
 if(menu){
  const r=m.report,title=boss?'環蝕':m.wide?(p.front?'海岸通りの防衛線':p.city?'湾岸の迎撃線':p.sky?'雲上の迎撃線':p.outdoors?'外洋の迎撃線':'暁の回廊'):m.rush?'閃光の掃討戦':'薄明の迎撃線';
  label('briefCode',boss?'MISSION　04　 /　 ORBITAL SIEGE':m.flight?'MISSION　03　 /　 MIXED FLIGHT':m.wide?'MISSION　03　 /　 LONG RANGE':m.rush?'MISSION　02　 /　 SWEEP':'MISSION　01　 /　 ORBITAL DEFENSE');
  label('briefTitle',boss?'ECLIPSE':m.wide?'SKYWAY':m.rush?'RIPTIDE':'BREAKWATER');
  label('briefName',title);
  $('environment').hidden=!!r;
  $('sail').hidden=!p.outdoors;
  label('sail',p.front?'自由移動':p.sky?'自由飛行':'自由航行');
  $('weather').hidden=!p.outdoors||!!r;
  const choices=$('briefSeaChoices');
  if(choices.disabled!==$('weather').hidden)choices.hidden=choices.disabled=$('weather').hidden;
  if(p.outdoors){
   const time=cockpit.climate.preset;
   label('weather',time.name+'　⇄');
   $('weather').dataset.band=time.id;
  }
  $('waterFx').hidden=!p.outdoors||!!r;
  $('waterFx').setAttribute('aria-pressed',String(p.front?cockpit.streetDetail:p.sky?cockpit.condensation:!!cockpit.fluid));
  $('waterFx').title=(p.front?'街路樹・車両を切替':p.sky?'飛行雲を切替':'航跡を切替')+'　.';
  label('waterFx',p.front?(cockpit.streetDetail?'街路樹・車 ON':'街路樹・車 OFF'):p.sky?(cockpit.condensation?'飛行雲 ON':'飛行雲 OFF'):cockpit.fluid?'航跡　流体':'航跡　従来');
  label('environment',p.front?'上空へ':p.city?'雲海へ':p.sea?'甲板へ':'海上へ');
  label('rushPlace',p.front?'市街地に':p.sky?'雲上に':p.sea?'海域に':'第七甲板に');
  label('firstPlace',p.front?'湾岸地区に敵編隊が接近中。':p.sky?'飛行空域に敵編隊が接近中。':p.sea?'外洋に敵編隊が接近中。':'第七甲板に敵編隊が接近中。');
  if(p.outdoors){
   label('briefCode','MISSION　0'+(boss?4:m.wide?3:m.rush?2:1)+ (p.sky?'　 /　 ALT 4200 M　 ·　 ':'　 /　 PACIFIC　 ·　 ')+cockpit.climate.preset.clock);
   if(m.wide&&!boss){
    label('briefTitle',p.front?'CITY FRONT':p.city?'METROPOLIS':p.sky?'STRATOS':'OCEAN FRONT');label('briefName',title);
   }else label('briefName',(p.front?'地上都市　／　':p.city?'都市上空　／　':p.sky?'雲上戦　／　':'洋上戦　／　')+title);
  }
  if(p.front)label('briefCode','MISSION　0'+(boss?4:m.wide?3:m.rush?2:1)+'　 /　 HARBOR　 ·　 '+cockpit.climate.preset.clock);
  $('sortieSwap').hidden=!m.wide||!!r;
  label('sortieSwap',boss?(p.outdoors?'作戦 03 へ':'作戦 03　暁の回廊へ'):'作戦 04 へ');
  label('resultEnemy',boss?'ORRERY':'CARMINE');label('chainLabel',boss?'衝撃波回避':'最大連続撃破');
  $('orbitPlan').hidden=!boss;$('planOrbit').style.display=boss?'':'none';
  $('switchApron').hidden=p.outdoors||!m.wide||boss;$('sortieDeck').hidden=p.outdoors||m.wide;
  $('switchApron').setAttribute('aria-pressed',String(cockpit.dawn));
  label('switchApron',cockpit.dawn?'甲板　暁　⇄':'甲板　旧　⇄');
  $('formation').hidden=!m.wide||!!r||boss;
  $('formation').setAttribute('aria-pressed',String(!!m.flight));
  label('formation',m.flight?'敵　混成':'敵　KITE');
  label('defeatedLabel',boss?'部位破壊':m.flight?'編隊撃破':'KITE 撃破');
  $('facilities').hidden=p.outdoors||!m.wide||!!r||boss;
  $('facilities').setAttribute('aria-pressed',String(!!p.site));
  label('facilities',p.site?'設備　ON':'設備　OFF');
  label('skyTip',p.front?'高架を抜け、中央広場から港へ進め。':p.sky?'急上昇で回避。高度 4,200 m に戻ると EN 回復。':m.flight?'白い指揮機を撃破し、護衛を巻き込め。':p.site?'橙の柵はブーストで突破。青い塔は遮蔽に使える。':'区画間は前進を続けると高速巡航に移る。');
  label('briefSize',boss?'ORRERY　/　SOL ＋ LUNA':r&&m.flight?'指揮機 '+m.flight.destroyed+' / 4　連鎖誘爆 '+m.flight.chained:m.wide?(p.front?'1,200 × 1,200 M':'640 × 960 M'):'320 × 320 M');
  $('skyPlan').hidden=!m.wide||boss;
  $('planSky').style.display=m.wide&&!boss?'':'none';$('planShort').style.display=m.wide?'none':'';
  $('rushPlan').hidden=!m.rush||m.wide;$('classicPlan').hidden=m.rush||boss;
  $('extraWing').style.display=m.rush?'':'none';
  const viewing=!!m.scan&&m.brief;
  card.classList.toggle('identifying',viewing);
  $('inspectWing').hidden=!m.brief||!m.flight;
  $('inspectWing').setAttribute('aria-pressed',String(viewing));
  label('inspectWing',(pilotPad.name?'□ ':'')+(viewing?'作戦概要':'敵機識別'));
  $('intelCard').hidden=$('intelTurn').hidden=!viewing;
  if(viewing){
   const page=m.scan.page,role=scanOrder[page],data=identification[role];
   label('intelClass','FILE　0'+(page+1)+'　/　'+data[0]);label('intelName',wingRoles[role]);
   label('intelDrive',data[3]);label('intelCount',data[4]+' 機');
   label('intelProfile',data[1]);label('intelCounter',data[2]);
   label('intelHelp',pilotPad.name?'L1 ・ R1　機体変更　／　□　戻る':'左右にドラッグで回転　／　← →　機体変更');
   card.style.setProperty('--unit',['#ffb354','#ff858b','#d7a8ff','#ffcf7a'][role]);
   for(let i=0;i<4;i++)$('wingFile'+i).setAttribute('aria-pressed',String(page===i));
  }
  $('sortieBrief').hidden=!!r||viewing;$('sortieResult').hidden=!r;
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
   label('debriefCode',(cockpit.demo?'実演記録':'作戦記録')+'　/　'+title);
   label('finalRank',r.rank);
   label('finalTime',r.time.toFixed(2)+' s');
   label('finalKills',r.kills+' / '+m.total);
   label('finalAce',r.win?'撃破':boss||p.ace?'健在':'未遭遇');
   label('finalHealth',r.health+' / 120');
   label('finalCuts',String(r.cuts));
   label('finalChain',String(r.best));
   label('rankNote',r.win?'S 条件　'+m.limit+'秒以内  ·  残りHP 90以上  ·  誘導切断 2回以上':
    '攻撃の予告が出たらステップで誘導を切ろう。');
  }
  return;
 }
 const total=String(m.total).padStart(2,'0');
 label('drillScore',p.ace?total+' / '+total:m.wide?'640×960 M':'FD / 320 M');
 if(mob){
  const bar=$('aceHud');
  bar.hidden=false;
  bar.classList.remove('opening','overdrive');
  bar.classList.toggle('sealed',boss&&p.titan.broken<2);
  if(boss){
   const h=p.titan,open=h.broken===2,parts=p.arena.units;
   const tone=['#ff8392','#d9a9ff','#ffcc72'][p.focus]||'#ffcc72';
   $('kiteScope').style.setProperty('--unit',tone);
   label('aceCall','ORRERY');
   label('aceState',m.result?m.result==='win'?'撃破':'作戦失敗':open?'コア露出':'両翼　'+h.broken+' / 2');
   for(const [j,id] of ['aceSH','aceHP','aceEN'].entries())$(id).style.setProperty('--level',parts[j].hp/parts[j].cap);
   const age=p.time-m.last;
   if(h.broken&&age<1.48&&!m.result){
    flash.hidden=false;flash.classList.remove('warning','arrival');flash.style.opacity=gaitEase((1.48-age)/.32);
    flash.style.setProperty('--progress',String(age/1.48));
    label('sortieNotice',open?'CORE EXPOSED':(h.fallen[0]?'SOL':'LUNA')+'　/　BREAK');
    label('sortieMsg',open?'中央のコアを撃破せよ':h.fallen[0]?'斉射停止　／　残る紫の翼を狙え':'照射停止　／　残る赤の翼を狙え');
   }
   return;
  }
  label('aceCall',transit?'SECTOR '+('BC'[m.group]):m.phase==='alarm'?(m.approach?'CARMINE':'UNKNOWN'):(m.flight?'撃破　':'KITE　')+String(m.kills).padStart(2,'0')+' / '+total);
  label('aceState',m.phase==='alarm'?'急速接近':m.wide?transit?'光柱へ向かえ':m.phase==='inbound'?'区画制圧':'ABC'[m.group]+' 区　残 '+p.arena.units.filter(u=>!u.dead).length:m.phase==='inbound'?'増援接近':'第 '+(m.group+1)+' 波　 '+p.time.toFixed(1)+' s');
  for(let j=0;j<3;j++){
   const u=p.arena.units[j],row=$(['aceSH','aceHP','aceEN'][j]);
   if(m.wide){
    const fraction=j<m.group?1:j>m.group?0:(m.kills-m.offset)/p.arena.units.length;
    row.style.setProperty('--level',String(fraction));
   }else if(m.rush){
    const left=p.arena.units[2*j],right=p.arena.units[2*j+1];
    row.style.setProperty('--a',100*left.hp/left.cap+'%');
    row.style.setProperty('--b',100*right.hp/right.cap+'%');
   }else row.style.setProperty('--level',String(u.hp/u.cap));
  }
 }
 if(transit)return;
 const age=p.time-m.entry,gap=m.deadline-p.time;
 const alarm=m.phase==='alarm',reinforce=m.phase==='inbound',start=!m.group&&!m.deadline;
 if(m.result||!(alarm||reinforce||start)||m.brief)return;
 const delay=alarm?.47:reinforce?(m.rush?.50:.28):.15,end=start?(m.flight&&innerHeight<=550?.88:1.45):m.deadline-m.entry;
 if(age<delay||age>end||gap<0&&!start)return;
 flash.hidden=false;
 flash.classList.toggle('warning',alarm);
 flash.classList.toggle('arrival',alarm&&gap<1.97);
 const fade=alarm?gaitEase((gap-brakeLead-.08)/.2):gaitEase((end-age)/.23);
 flash.style.opacity=gaitEase((age-delay)/.16)*fade;
 flash.style.setProperty('--progress',String(gaitSat((age-delay)/(end-delay))));
 label('sortieNotice',alarm?'CARMINE':reinforce?'REINFORCEMENTS':'ENGAGE');
 if(m.wide&&!alarm){
  label('sortieNotice',start?'SECTOR A':'SECTOR '+('ABC'[m.group])+' CLEAR');
  label('sortieMsg',start?m.flight?'指揮機 WARDEN　／　コア開放中は威力２倍':'連動射撃で敵編隊を掃討':'金色の光柱へ　／　前進長押しで巡航');
 }else if(m.rush&&!alarm){
  label('sortieMsg',start?'長押しで連射　／　連動射撃で分散攻撃':m.group?'低空接近　／　斬ったら再入力で追撃':'縦列接近　／　フルチャージを放して貫通');
 }else label('sortieMsg',alarm?(gap<1.97?'高機動機　／　急速接近':'緊急警報　／　上空に高熱源'):reinforce?(m.group?'増援　／　低空から接近':'増援　／　上空から接近'):'第七甲板　／　敵編隊を迎撃');
 if(!start&&(!m.rush||age>.60))$('killNote').hidden=true;
}
