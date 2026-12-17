// Keep the clip inspector's clock, settings and manual joint overrides intact.
const pilotOptions=new URLSearchParams(location.search);
const skinId=Number(pilotOptions.get('skin'));
const liveOption=pilotOptions.get('training')!=='1'&&pilotOptions.get('ai')!=='0';
const aiOption=pilotOptions.get('ai');
const cockpit={mixed:pilotOptions.get('formation')!=='classic',structures:pilotOptions.get('structures')!=='0',dawn:pilotOptions.get('deck')!=='classic',tactical:aiOption!=='base'&&aiOption!=='compare',impact:pilotOptions.get('impact')!=='0',skin:[116,117,118].includes(skinId)?skinId:118,sculpt:pilotOptions.get('skin')!=='116',fullMotion:!['115','114','base'].includes(pilotOptions.get('pose')),actionPose:!['base','114'].includes(pilotOptions.get('pose')),dynamicPose:pilotOptions.get('pose')!=='base',support:pilotOptions.get('support')!=='0',fastAir:pilotOptions.get('air')!=='base',drill:pilotOptions.get('training')!=='1',duel:liveOption,demoMode:pilotOptions.get('demo')||(liveOption?(pilotOptions.get('course')==='duel'?'dodge':'rival'):'break'),demo:!!document.documentElement.dataset.beamDemo,chargeEnabled:true,rapid:true,facing:'auto',active:false,keys:new Set(),touch:new Map(),view:0};
const airspace=pilotOptions.get('env');
cockpit.front=airspace===null?!!document.documentElement.dataset.front:airspace==='front';
cockpit.deepTrees=pilotOptions.get('trees')!=='classic';
cockpit.streetDetail=pilotOptions.get('detail')!=='0';
cockpit.city=airspace===null?!!document.documentElement.dataset.city:airspace==='city';
cockpit.cityLight=pilotOptions.get('glow')!=='0';
cockpit.climate=marineClimate(pilotOptions.get('weather')||(cockpit.city?'night':'clear'));
cockpit.streetWeather=cockpit.front?cockpit.climate.preset.id:"clear";
cockpit.fluid=pilotOptions.get('wake')!=='classic';
cockpit.breach=cockpit.front&&pilotOptions.get('course')==='breach';
cockpit.cruise=cockpit.breach||pilotOptions.get('course')==='cruise';
cockpit.sky=cockpit.city||(airspace===null?!!document.documentElement.dataset.sky:airspace==='sky');
cockpit.condensation=pilotOptions.get('vapor')!=='0';
cockpit.ocean=!cockpit.front&&!cockpit.sky&&(cockpit.cruise||(pilotOptions.has('env')?pilotOptions.get('env')==='ocean':!!document.documentElement.dataset.ocean));
const directMission=['mission','rush','skyway','eclipse'].includes(pilotOptions.get('course'))||
 (document.documentElement.dataset.lab&&!document.documentElement.dataset.fit&&!cockpit.demo&&
  !['course','ai','demo','pose','kit','skin','lane','training','free','fit','legs','impact','air','blast'].some(k=>pilotOptions.has(k)));
cockpit.eclipse=pilotOptions.get('course')==='eclipse'||directMission&&!cockpit.front&&!cockpit.ocean&&!cockpit.sky&&!pilotOptions.has('course')&&!['formation','structures','deck','entry'].some(q=>pilotOptions.has(q));
cockpit.wide=cockpit.eclipse||pilotOptions.get('course')==='skyway'||directMission&&!pilotOptions.has('course');
cockpit.rush=pilotOptions.get('course')==='rush'||directMission&&pilotOptions.get('course')!=='mission';
cockpit.legacySize=pilotOptions.get('course')==='compact';
if(directMission||pilotOptions.get('demo')==='mission'){
 cockpit.demoMode='mission';cockpit.duel=cockpit.drill=true;
}
if(cockpit.cruise){cockpit.drill=cockpit.duel=false;cockpit.demoMode='action'}
const pilotNames={blade:'格闘',beam:'収束砲',quick:'急加速',step:'ステップ',float:'フワステ',coast:'慣性ジャンプ',hover:'ホバー',glide:'高速ホバー',turn:'旋回',lift:'上昇噴射',idle:'待機',walk:'歩行',run:'走行',boost:'ブースト',brake:'制動',launch:'踏み切り',
 rise:'上昇',apex:'頂点',fall:'降下',land:'着地',dash:'空中噴射',limit:'移動限界'};
const pilotBindings={KeyA:'back',ArrowLeft:'back',KeyD:'go',ArrowRight:'go',ShiftLeft:'run',ShiftRight:'run',Space:'jump',KeyX:'boost'};
function pilotKeys(){
 const holds=new Set([...cockpit.keys].map(k=>(cockpit.field?rangeBindings:pilotBindings)[k]).concat([...cockpit.touch.values(),...pilotPad.holds]));
 for(const el of document.querySelectorAll('#cockpit [data-key]'))el.classList.toggle('held',holds.has(el.dataset.key));
 if(cockpit.field)return rangeKeys(holds);
 return {axis:Number(holds.has('go'))-Number(holds.has('back')),run:holds.has('run'),jump:cockpit.jump,boost:cockpit.boost,boostHeld:holds.has('boost')};
}
function pilotClear(keepTape=false){
 clearPadMotion();releaseRangeStick();cancelAimHold(cockpit.pan);cockpit.pan=null;cockpit.hover=null;cockpit.wheelTime=-Infinity;cockpit.look=0;
 cockpit.attackPointer=null;cockpit.fire=false;
 if(keepTape!==true&&lab.pilot?.combat)clearCharge(lab.pilot.combat);cockpit.taps={};cockpit.evade=false;cockpit.quickInput=null;cockpit.stepInput=null;cockpit.boostInput=null;
 cockpit.keys.clear();cockpit.touch.clear();cockpit.boost=cockpit.jump=false;pilotKeys();
}
function pilotCamera(){
 const p=lab.pilot,j=p.pose.walk.jump,film=cockpit.record;
 if(fitting.active)return fitCamera();
 if(p.field)return rangeCamera(p,film);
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
 if(fitting.active)return;
 const p=lab.pilot,state=p.field?rangeStatus(p):pilotStatus(p),speed=Math.abs(p.v)*3.6;
 const label=(id,str)=>{if($(id).textContent!==str)$(id).textContent=str};
 const dive=p.field&&divingBeam(p),cut=p.combat?.blade;
 const rising=p.field&&p.air&&p.vy>.05&&isBraced(p.combat);
 const airborne=p.field?p.air:p.act==='jump',ready=p.field?p.jetCool<=0&&p.fuel>=boostCost:airborne?!p.airUsed&&p.age<1.51:p.jetCool<=0;
 label('pilotPhase',paused?'一時停止':cut?(cut.heavy?'溜め斬り':'格闘 '+cut.stage+'段'):state==='beam'?(rising?'上昇照射':dive?'降下照射':p.combat.beam.slide?'滑走照射':pilotNames.beam):state==='quick'?pilotNames.quick:p.autoJet?'自動噴射':p.sustain?'継続噴射':p.sky&&['idle','hover','land','launch'].includes(state)?(state==='land'?'巡航復帰':state==='launch'?'急上昇':'巡航'):pilotNames[state]);
 label('pilotCode',paused?'PAUSE':cut?(cut.heavy?'BURST':'BLADE'):state==='beam'?(rising?'RISE':dive?'DIVE':p.combat.beam.slide?'SLIDE':'BEAM'):state==='quick'?'QUICK':p.autoJet?'AUTO':p.sustain?'CRUISE':p.sky&&['idle','hover','land'].includes(state)?'LEVEL':state.toUpperCase());
 label('pilotSpeed',speed.toFixed(1));label('pilotHeight',p.sky?(4200+p.y).toFixed(1):(p.pose.walk.jump?.height||0).toFixed(2));
 if(p.field){
  const a=$('climbInfo');
  const padName=p.front&&!p.air?({road:'高架上',roof:'屋上'})[p.ground]:null;
  const ceiling=p.front?streetLevel(p).ceiling:flightCeiling;
  a.hidden=!p.air&&!p.sky&&!padName;
  a.style.setProperty('--alt',Math.min(1,p.y/ceiling));
  const top=p.y>=ceiling-.01;
  a.classList.toggle('limit',top);
  const flightState=top?'上限':p.air?(p.vy>1?'上昇':p.vy< -1?'降下':'飛行'):p.land<.68?'巡航復帰':'巡航';
  label('verticalRate',padName|| (p.sky?flightState+(p.air?'  '+(p.vy>=0?'+':'')+p.vy.toFixed(1)+' m/s':p.fuel<1&&p.refill<=0&&!p.sustain?'  EN ↑':'') : top?'MAX  '+ceiling.toFixed(0)+' m':(p.vy>.05?'↑ ':p.vy<-.05?'↓ ':'')+Math.abs(p.vy).toFixed(1)+' m/s'));
 }
 label('pilotThrust',p.needsRelease?'押し直し':p.sustain?'噴射中':airborne?'空中噴射':'ブースト');
 label('pilotView',(p.field?['追従','側面','正面']:['斜め','側面','正面'])[cockpit.view]);
 label('pilotRatio',lab.ratio===1.16?'脚長 +16%':'AT–12');
 if(p.field){
  const canStep=canStartStep(p,p.stepAge,1);
  $('pilotStepButton').classList.toggle('charging',!canStep);
  $('cockpit').classList.toggle('cancel',p.stepOpen&&p.fuel>=hopCost);
  label('pilotJump',p.sky&&!p.stepOpen?'急上昇':p.stepOpen&&p.fuel>=hopCost?'フワステ':!p.air&&(p.v>10.4||p.boost>0)?'慣性跳躍':'跳躍 / 上昇');
  $('pilotMotion').setAttribute('aria-pressed',String(cockpit.motion));
 }
 label('pilotRange',p.field?'EN '+Math.round(p.fuel*100).toString().padStart(3,'0'):p.z.toFixed(1)+' m');
 label('pilotTitle',p.mission?(cockpit.demo?'実演':p.titan?'作戦 04':p.mission.wide?'作戦 03':p.mission.rush?'作戦 02':'作戦 01'):p.field?(cockpit.demo?'DEMO  /  AUTO':p.ace?(cockpit.tactical?'一騎打ち':'従来戦'):p.duel?'模擬戦':p.arena?'撃破演習':p.cruise?(p.breach?'破壊演習':p.front?'自由移動':p.sky?'自由飛行':'自由航行'):'無限訓練'):'PILOT MODE');
 label('runLabel',p.field?'急加速':'走行');
 if(p.field){
  const f=p.combat,recent=p.time-f.contact;
  $('pilotImpact').hidden=!p.ace;
  $('pilotImpact').setAttribute('aria-pressed',String(cockpit.impact));
  label('impactLabel',cockpit.impact?'新':'旧');
  label('poseLabel',p.fullMotion?'新':p.actionPose?'前':'旧');
  $('pilotPose').setAttribute('aria-pressed',String(p.fullMotion));
  $('pilotDemo').setAttribute('aria-pressed',String(cockpit.demo));
  label('demoLabel',cockpit.demo?'操縦へ':p.mission?'作戦実演':cockpit.demoMode==='rival'?'対戦実演':cockpit.demoMode==='dodge'?'回避実演':cockpit.demoMode==='guard'?'防御実演':cockpit.demoMode==='break'?'撃破実演':cockpit.demoMode==='burn'?'照射実演':'実演');
  const inertia=cockpit.demoMode==='inertia';
  const parallel=cockpit.demo&&!p.mission&&cockpit.demoMode!=='rival'&&(drillTape(cockpit.demoMode)||inertia||!cockpit.demoMode||cockpit.demoMode==='action');
  $('pilotReel').hidden=!parallel;$('pilotRate').hidden=parallel;
  label('pilotReel',cockpit.demoMode==='dodge'?'防御へ':cockpit.demoMode==='guard'?'回避へ':cockpit.demoMode==='break'?'照射へ':inertia||cockpit.demoMode==='burn'?'格闘へ':'機動へ');
  label('auxLabel',f.support?'ON':'OFF');
  const link=activeWing(f),fire=$('pilotFire');
  if(fire.dataset.link!==link)fire.dataset.link=link;
  $('pilotAux').setAttribute('aria-pressed',String(f.support));
  label('airLabel',p.fastAir?'高速':'従来');
  $('pilotAir').setAttribute('aria-pressed',String(p.fastAir));
  label('burstLabel',f.rapid?'15/s':'5/s');
  $('pilotRate').setAttribute('aria-pressed',String(f.rapid));
  $('pilotFire').classList.toggle('firing',p.time-f.report<.105);
  $('pulseHit').hidden=recent>.43||p.focus!==f.lastId;
  $('kiteScope').classList.toggle('hit',recent<.138&&p.focus===f.lastId);
  if(recent<.44)label('pulseHit','HIT  '+String(f.hits).padStart(2,'0'));
  $('kiteScope').classList.toggle('punch',cockpit.motion&&p.time-f.accent<.085&&p.focus===f.lastId);
  const relay=relayTarget(p)>=0,near=bladeTarget(p),rush=near>=0&&f.chargeTicks===chargeLimit;
  const blade=rush||!!cut||(!isBraced(f)&&(f.wasHeld?f.kind==='blade':relay||near>=0));
  $('pilotFire').classList.toggle('blade',blade);
  $('pilotFire').classList.toggle('rush',rush);
  $('kiteScope').classList.toggle('close',relay||near>=0);
  // Surface the actual press/release gate beside the lock distance.
  // Never advertise a new melee input while a held burst is still firing.
  const ready=near>=0&&!isBraced(f);
  const cue=relay?'追撃':!ready?'':cut?(cut.heavy?'溜め斬り':cut.stage+' / 3'):
   rush?'離して斬る':f.wasHeld?(f.kind==='pulse'?'再入力で格闘':f.chargeEnabled?'溜め中':''):'格闘圏';
  label('cutCue',cue);
  label('attackLabel',rush||cut?.heavy?'溜め斬り':blade?'格闘':'射撃');
  const meter=$('beamSwitch'),full=f.chargeTicks>=chargeLimit,active=isBraced(f);
  const b=f.beam,scored=b&&b.start&&b.target>=0&&b.target===p.focus&&b.tick<beamBrace;
  meter.classList.toggle('rush',rush);
  meter.setAttribute('aria-pressed',String(f.chargeEnabled));
  meter.style.setProperty('--charge',(active?100*(1-b.tick/beamBrace):100*f.chargeTicks/chargeLimit)+'%');
  meter.classList.toggle('full',full);meter.classList.toggle('blast',active);
  label('beamText',rush?'離して斬る':active?(rising?'上昇中':dive?'降下中':b.slide?'滑走中':'発射中'):!f.chargeEnabled?'OFF':full?'離して発射':f.chargeTicks?Math.floor(100*f.chargeTicks/chargeLimit)+'%':'ON');
  if(scored){
   $('pulseHit').hidden=false;label('pulseHit',(p.ace?.counter?'COUNTER  ':'BEAM  ×')+(p.ace?.impact??beamPower));
  }
  if(p.time-f.cutAt<.31&&p.focus===f.cutTarget){
   $('pulseHit').hidden=false;label('pulseHit',(p.ace?.counter?'COUNTER  ':f.cutPower===32?'BURST ×':'CUT ×')+(p.ace?.impact??f.cutPower));
  }
  $('pilotFire').classList.toggle('charged',full&&!blade);
  const qb=$('quickButton');
  qb.classList.toggle('recharging',p.quickAge<quickCooldown||p.fuel<quickCost);
  qb.style.setProperty('--qb',100*Math.min(1,p.quickAge/quickCooldown,p.fuel/quickCost)+'%');
 }
 if(!p.field)label('pilotJump','跳躍');
 $('pilotTrail').setAttribute('aria-pressed',String(cockpit.trail));
 if(p.field){
  syncKiteHUD(p);syncDuelHUD(p,label);
  label('facingLabel',{auto:'自動',guard:'対敵',fixed:'固定'}[p.facing]);
  const heading=((Math.round((Math.PI-bodyYaw(p))*180/Math.PI)%360)+360)%360;
  label('course',String(heading).padStart(3,'0')+'°');
  $('radarUnit').style.transform='translate('+(p.mission?.wide?0:p.x/p.bound*41)+'%,'+(p.mission?.wide?0:p.z/p.bound*41)+'%) rotate('+heading+'deg)';
  $('pilotMarker').style.width=p.fuel*100+'%';
  $('cockpit').classList.toggle('reserve',p.fuel<boostCost);
 }
 $('pilotPause').setAttribute('aria-label',paused?'再開':'一時停止');
 $('cockpit').classList.toggle('hold',paused);
 $('pilotBoost').classList.toggle('charging',!ready&&!p.sustain);
 $('pilotBoost').style.setProperty('--ready',(p.sustain?100*p.fuel:ready?100:p.field?100*Math.min(p.fuel/boostCost,gaitSat(1-p.jetCool/.256)):airborne?0:100*(1-p.jetCool/1.29))+'%');
 if(!p.field)$('pilotMarker').style.left=(p.z/pilotLimit+1)*50+'%';
 const menu=$('seaChoices');
 menu.hidden=menu.disabled=!p.outdoors;
 if($('pilotCourse').value!=='streetTrees'&&$('pilotCourse').value!=='cityLight'&&!$('pilotCourse').value.startsWith('climate-'))cockpit.courseBeforeWeather=$('pilotCourse').value;
 syncMissionHUD(p,label);
 $('pilotSound').setAttribute('aria-pressed',$('sound').getAttribute('aria-pressed'));
}
function pilotFrame(){
 const p=lab.pilot;
 lab.t=p.time;clock=p.time+1.2;
 lab.frame=lab.rig.sample(()=>p.pose,lab.t,{},true);
 if(p.field){
  p.sea=cockpit.ocean&&!fitting.active;
  p.sky=cockpit.sky&&!fitting.active;p.city=p.sky&&cockpit.city;p.outdoors=p.sky||p.sea||p.front;
  cockpit.yard.resize(p.bound,p.mission?.phase==='alarm'?.85:.0,p.depth??p.bound,p.mission);
  model.root.rotation.y=bodyYaw(p);flyKites(p);cockpit.yard.pulses.update(p);
  cockpit.yard.facilities(p);
  cockpit.yard.horizon.position.set(-p.x,0,-p.z);
  uniforms.yardOffset.value.set(p.x,p.z);
  const environment=cockpit.yard.ocean||cockpit.yard.stratos;
  if(p.front)cockpit.yard.front.update(p,p.time+(p.titan?.show||p.mission?.seaClock||0));
  if(environment){
   p.recordWake=environment.log;p.splashPart=environment.wreck||null;
   syncMaritimeLight(cockpit.climate,p.city);
   p.seaRain=cockpit.climate.mix[3];
   environment.update(p,p.time+(p.titan?.show||p.mission?.seaClock||0));
  }else p.recordWake=p.splashPart=null;
 }
 syncTrail(p);placeUnit(p.field?0:p.z);pilotCamera();syncSoles();pilotHUD();
 if(p.field&&cockpit.yard)drawIdentification(p);
}
// Allow an offline viewer to watch the exact charge tape at native resolution.
// Live input takes over at the current pose and never releases a stored beam.
function stopDemo(){
 if(!cockpit.demo)return;
 cockpit.demo=false;
 // Take over a running tape at the current pose. Training stays infinite.
 if(lab.pilot?.field&&cockpit.drill&&!lab.pilot.arena){
  if(cockpit.duel)openDuel(lab.pilot);else openDrill(lab.pilot);
  $('pilotCourse').value=cockpit.duel?'duel':'field';
 }
 if(lab.pilot?.combat)clearCharge(lab.pilot.combat);
}
const duelTape=name=>name==='mission'||name==='dodge'||name==='guard'||name==='rival';
const drillTape=name=>duelTape(name)||name==='break'||name==='burn';
// A/B always uses the same pilot inputs. ?ai=base also preserves the
// previous recording, which the v1.22 contact tests use frame for frame.
const duelRecording=aiOption==='base'?classicRivalTape:rivalTape;
const pilotTapes=new Map([['rival',duelRecording],['dodge',dodgeTape],['guard',guardTape],['break',breakTape],['burn',burnTape],['inertia',inertiaTape],['action',actionTape],['fan',fanTape],['relay',relayTape],['sky',skyTape],
 ['flow',flowTape],['blade',bladeTape],['beam',beamTape],['pulse',pulseTape],['facing',facingTape]]);
function pilotUpdate(dt){
 if(fitting.active)return tickFit(dt);
 if(lab.pilot.outdoors)cockpit.climate.advance(dt);
 if(lab.pilot.ace)lab.pilot.ace.slow=cockpit.motion;
 if(lab.pilot.mission){
  lab.pilot.mission.slow=cockpit.motion;
  if(missionMenu(lab.pilot)){
   if(lab.pilot.outdoors&&!lab.pilot.titan&&lab.pilot.mission.brief&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const m=lab.pilot.mission;m.seaClock=(m.seaClock||0)+dt;pilotFrame();
   }
   if(lab.pilot.titan&&lab.pilot.mission.brief&&!matchMedia('(prefers-reduced-motion: reduce)').matches){lab.pilot.titan.show=(lab.pilot.titan.show||0)+dt;pilotFrame()}
   if(lab.pilot.mission.scan)drawIdentification(lab.pilot,dt);
   if(cockpit.menuPad!==pilotPad.name){cockpit.menuPad=pilotPad.name;pilotHUD()}
   return;
  }
 }
 if(cockpit.demo&&cockpit.field){
  if(pilotPad.holds.size||Math.hypot(pilotPad.side,pilotPad.forward,pilotPad.turn)>.12)stopDemo();
  else{
   cockpit.demoTime=(cockpit.demoTime||0)+dt;
   while(cockpit.demoTime+1e-9>=rangeStep){
    if(lab.pilot.mission){
     if(lab.pilot.mission.report)break;
     rangeAdvance(lab.pilot,missionInput(lab.pilot),rangeStep);cockpit.tick++;
     cockpit.demoTime-=rangeStep;continue;
    }
    if(cockpit.tick>=(cockpit.demoMode==='rival'?(aiOption==='base'?1992:rivalEndTick):cockpit.demoMode==='dodge'?720:cockpit.demoMode==='guard'?980:576))pilotReset();
    rangeAdvance(lab.pilot,(pilotTapes.get(cockpit.demoMode)||actionTape)(cockpit.tick++),rangeStep);
    cockpit.demoTime-=rangeStep;
   }
   pilotFrame();return;
  }
 }
 const p=lab.pilot;
 if(!p.mission&&!p.ace&&p.duel?.down>=0&&p.time-p.duel.down>=2.25){pilotReset();return}
 const input=pilotKeys();
 (p.field?rangeAdvance:pilotAdvance)(p,input,dt);cockpit.look=0;cockpit.quickInput=null;cockpit.stepInput=null;cockpit.boostInput=null;cockpit.fire=cockpit.evade=cockpit.jump=cockpit.boost=false;
 const az=(p.field?rangeViews:[-.39,-1.157,.30])[cockpit.view];
 const follow=1-Math.exp(-7*dt);
 cockpit.az+=(az-cockpit.az)*follow;
 cockpit.el+=([-.036,.067,-.071][cockpit.view]-cockpit.el)*follow;
 pilotFrame();
}
function installFlightRig(ratio=lab.ratio){
 const profile=at12Profile(ratio,cockpit.field&&cockpit.skin===118);
 lab.ratio=ratio;lab.rig=createBiped(T,profile);lab.apply=bindAtlas(T,profile);
}
function pilotReset(recording=null){
 pilotClear();cockpit.tick=0;
 const auto=cockpit.demo||drillTape(recording)||pilotOptions.get('free')!=='1';
 lab.pilot=cockpit.field?rangeState(lab.rig.profile.scale,auto?0:-1,lab.rig.profile.slim):pilotState(lab.rig.profile.scale);
 if(cockpit.field){
  lab.pilot.front=cockpit.front&&!fitting.active;
  if(lab.pilot.front){
   lab.pilot.cityDamage=pilotOptions.get('damage')!=='0';
   streetDistrict(lab.pilot);
  }
  lab.pilot.sky=cockpit.sky&&!fitting.active;lab.pilot.city=lab.pilot.sky&&cockpit.city;
  const finite=recording?drillTape(recording):cockpit.demo?drillTape(cockpit.demoMode):cockpit.drill;
  const course=recording||cockpit.demoMode;
  if(course==='mission'&&(finite||cockpit.demo)){
   if(cockpit.eclipse)cockpit.yard.orrery??=cockpit.yard.makeOrrery();
   prepareSortie(cockpit.yard);
   if(cockpit.eclipse)openEclipse(lab.pilot,!recording&&!cockpit.demo,pilotOptions.get('breakup')!=='classic');
   else openMission(lab.pilot,!recording&&!cockpit.demo,cockpit.impact,cockpit.rush,cockpit.wide,!cockpit.front&&!cockpit.ocean&&!cockpit.sky&&cockpit.structures,cockpit.mixed,pilotOptions.get('entry')!=='classic');
  }else if(finite)openDrill(lab.pilot);
  if(!lab.pilot.mission&&finite&&(recording?duelTape(recording):cockpit.demo?duelTape(cockpit.demoMode):cockpit.duel))openDuel(lab.pilot);
  if(lab.pilot.duel&&(recording||cockpit.demoMode)==='rival'){
   if(cockpit.tactical&&!cockpit.demo&&!recording&&!cockpit.legacySize)lab.pilot.bound=arenaLimit;
   openRival(lab.pilot,cockpit.impact,cockpit.tactical);
   lab.pilot.ace.slow=cockpit.motion;
   lab.pilot.ace.fullBurst=pilotOptions.get('blast')!=='base';
  }
  if(cockpit.cruise&&!finite&&!recording&&!cockpit.demo){
   const p=lab.pilot;p.cruise=true;p.focus=-1;p.autoFocus=false;p.lockMix=0;
   p.bound=320;p.depth=480;p.z=386;
   if(p.front){
    p.bound=p.depth=600;p.x=frontAxis;
    if(cockpit.breach){
     p.breach=true;p.x=499;p.z=379;p.yaw=p.camYaw=Math.atan2(431-p.x,373-p.z);
    }
   }
  }
  $('pilotCourse').value=lab.pilot.cruise?(lab.pilot.breach?'breach':cockpit.front?'frontRide':cockpit.city?'metroFly':cockpit.sky?'fly':'cruise'):lab.pilot.mission?(lab.pilot.titan?'eclipse':lab.pilot.mission.wide?'skyway':lab.pilot.mission.rush?'rush':'mission'):lab.pilot.ace?(cockpit.tactical?(lab.pilot.bound===fieldLimit?'compact':'rival'):'classic'):lab.pilot.duel?'duel':lab.pilot.arena?'field':'training';
  lab.pilot.verticalPose=pilotOptions.get('pose')!=='117';lab.pilot.fullMotion=cockpit.fullMotion;lab.pilot.actionPose=cockpit.actionPose;
  lab.pilot.dynamicPose=cockpit.dynamicPose;lab.pilot.poseMix=+cockpit.dynamicPose;
  lab.pilot.form={};lab.pilot.pose=rangePose(lab.pilot,0,0);
  lab.pilot.backSocket=dorsalSocket;
  lab.pilot.combat.support=cockpit.support;lab.pilot.fastAir=cockpit.fastAir;lab.pilot.facing=cockpit.facing;lab.pilot.socket=pulseSocket;lab.pilot.auxSocket=shoulderSocket;lab.pilot.combat.rapid=cockpit.rapid;lab.pilot.combat.chargeEnabled=cockpit.chargeEnabled;
  if(pilotOptions.get('kit')!=='0'||fitting.active)attachKit(lab.pilot);
 }
 if(cockpit.field&&auto&&!lab.pilot.cruise){cockpit.view=0;lab.pilot.autoFocus=true}
 paused=false;prev=performance.now();pilotFrame();
}
function enterPilot(field){
 if(cockpit.active)return;
 const direct=!lab.active;
 if(direct)enterLab();
 if(!lab.active)return;
 if(typeof field!=='boolean')field=new URLSearchParams(location.search).get('lane')!=='1';
 cockpit.prior={...lab};
 if(direct&&field&&pilotOptions.get("legs")!=="100")labProfile(1.16);
 cockpit.paused=paused;
 cockpit.env=['airModel','atmo','rig'].map(k=>[k,uniforms[k].value]);
 for(const [k] of cockpit.env)uniforms[k].value=1;
 Object.assign(lab,{index:16,lock:true,rate:1,exhaust:true,wash:true});
 $('labRoot').hidden=true;$('cockpit').hidden=false;
 switchCourse(field);
}
function switchCourse(field){
 if(!field)stopDemo();
 document.activeElement?.blur();
 setRange(field);uniforms.rangeMode.value=field?2:1;
 $('pilotCourse').value=field?'field':'lane';
 $('cockpit').classList.toggle('field',field);
 $('pilotView').title='視点切替　'+(pilotPad.name?'△':field?'F':'Q');
 $('pilotMarker').style.cssText='';
 Object.assign(cockpit,{active:true,field,trail:true,motion:!matchMedia('(prefers-reduced-motion: reduce)').matches,view:0,az:field?0:-.39,el:-.036,record:false});
 installFlightRig();pilotReset();
}
function exitPilot(bay=false){
 if(fitting.active)closeFit();
 stopDemo();
 if(!cockpit.active)return;
 pilotClear();cockpit.active=false;cockpit.record=false;delete lab.pilot;setRange(false);
 for(const [k,v] of cockpit.env)uniforms[k].value=v;
 Object.assign(lab,cockpit.prior);paused=cockpit.paused;
 $('cockpit').hidden=true;$('labRoot').hidden=false;
 if(bay)leaveLab();else{seekLab(lab.t);prev=performance.now()}
}
function pilotPause(value=!paused){
 if(!cockpit.active)return;
 if(fitting.active){paused=value;prev=performance.now();fitLabels();return}
 pilotClear(cockpit.demo);paused=value;prev=performance.now();pilotHUD();dirty=true;
}
function pilotFocus(id){
 const p=lab.pilot;
 if(id>=0&&!kiteLive(p,id))return;
 // Manual release stays free. A deliberate pick beyond the normal range
 // is kept until the player brings it into range or chooses another one.
 p.autoFocus=id>=0;
 p.farPick=id>=0&&kiteRange(p,id)>92;
 if(id>=0){cockpit.view=0;p.tiltCam=0}
 selectKite(p,id);cockpit.look=0;pilotFrame();
}
function setSeaWeather(name){
 if(!lab.pilot?.outdoors)return;
 const quiet=paused||!cockpit.motion||matchMedia('(prefers-reduced-motion: reduce)').matches;
 const duration=quiet||lab.pilot.mission?.report ? 0 : missionMenu(lab.pilot) ? .78 : 1.36;
 if(!cockpit.climate.set(name,duration))return;
 if(lab.pilot.front)cockpit.streetWeather=cockpit.climate.preset.id;
 pilotFrame();dirty=true;
 if(!missionMenu(lab.pilot)){
  const badge=$('washMode');badge.textContent=(lab.pilot.front?'地上都市　':lab.pilot.city?'都市　':lab.pilot.sky?'雲上　':'海上　')+cockpit.climate.preset.name;badge.hidden=false;
  clearTimeout(cockpit.washNote);cockpit.washNote=setTimeout(()=>badge.hidden=true,1250);
 }
}
function switchGrove(){
 if(!lab.pilot?.front)return;
 cockpit.deepTrees=!cockpit.deepTrees;
 cockpit.streetDetail=true;
 pilotFrame();dirty=true;
 const badge=$('washMode');
 if(!missionMenu(lab.pilot)){
  badge.textContent='街路樹　'+(cockpit.deepTrees?'立体':'従来');badge.hidden=false;
  clearTimeout(cockpit.washNote);cockpit.washNote=setTimeout(()=>badge.hidden=true,1250);
 }
}
function toggleCityLight(){
 if(!lab.pilot?.city)return;
 cockpit.cityLight=!cockpit.cityLight;
 pilotFrame();dirty=true;
 if(missionMenu(lab.pilot))return;
 const badge=$('washMode');
 badge.textContent='都市光　'+(cockpit.cityLight?'ON':'OFF');badge.hidden=false;
 clearTimeout(cockpit.washNote);cockpit.washNote=setTimeout(()=>badge.hidden=true,1250);
}
function pilotChange(action){
 if(action==='weather'){setSeaWeather();return}
 if(action==='waterFx'&&lab.pilot.outdoors){
  if(lab.pilot.front)cockpit.streetDetail=!cockpit.streetDetail;
  else if(lab.pilot.sky)cockpit.condensation=!cockpit.condensation;
  else cockpit.fluid=!cockpit.fluid;
  pilotFrame();dirty=true;
  if(!missionMenu(lab.pilot)){
   const badge=$('washMode');badge.textContent=lab.pilot.front?(cockpit.streetDetail?'街路樹・車両　ON':'街路樹・車両　OFF'):lab.pilot.sky?(cockpit.condensation?'飛行雲　ON':'飛行雲　OFF'):cockpit.fluid?'航跡　流体':'航跡　従来';badge.hidden=false;
   clearTimeout(cockpit.washNote);cockpit.washNote=setTimeout(()=>badge.hidden=true,1250);
  }
  return;
 }
 if(action==='environment'&&lab.pilot.mission?.brief){
  if(cockpit.front){cockpit.front=false;cockpit.sky=cockpit.city=true;cockpit.climate.set('night',0)}
  else if(cockpit.city){cockpit.city=false}
  else{cockpit.ocean=!cockpit.ocean;cockpit.sky=false}
  switchCourse(true);return;
 }
 if(action==='cruise'){
  const target=$('pilotCourse');target.value=cockpit.front?'frontRide':cockpit.city?'metroFly':cockpit.sky?'fly':'cruise';target.dispatchEvent(new Event('change'));return;
 }
 if(action==='sortieSwap'){
  const course=$('pilotCourse');course.value=lab.pilot.titan?'skyway':'eclipse';course.dispatchEvent(new Event('change'));return;
 }
 if(action==='intel'||action.startsWith('scan')){identifyWing(action);return}
 if(action==='formation'&&lab.pilot.mission?.wide&&lab.pilot.mission.brief){
  cockpit.mixed=!cockpit.mixed;
  pilotReset();dirty=true;return;
 }
 if(action==='facilities'&&lab.pilot.mission?.wide&&lab.pilot.mission.brief){
  cockpit.structures=!cockpit.structures;
  lab.pilot.site=cockpit.structures?serviceYard():null;
  pilotFrame();dirty=true;
  return;
 }
 if(action==='apron'&&lab.pilot.mission?.wide){
  if(cockpit.ocean||cockpit.sky||cockpit.front)return;
  cockpit.dawn=!cockpit.dawn;
  pilotFrame();dirty=true;
  return;
 }
 if(action==='deploy'||action==='retry'){launchMission(false);return}
 if(action==='missionDemo'){launchMission(true);return}
 if(action==='brief'){stopDemo();cockpit.demoMode='mission';pilotReset();return}
 if(lab.pilot.mission){
  if(action==='reset'){launchMission(false);return}
  if(action==='compare'||action==='impact'&&cockpit.demo)return;
  if(action==='demo'&&!cockpit.demo){launchMission(true);return}
 }
 if((action==='impact'||action==='compare')&&lab.pilot.ace){
  if(action==='compare'){
   cockpit.tactical=!cockpit.tactical;
   if(!cockpit.demo){pilotChange('rival');return}
  }else cockpit.impact=!cockpit.impact;
  const p=lab.pilot;
  if(cockpit.demo){
   const still=paused,n=cockpit.tick,rest=cockpit.demoTime;
   pilotReset();cockpit.demoTime=0;
   for(let i=0;i<n;i++)rangeAdvance(lab.pilot,duelRecording(cockpit.tick++),rangeStep);
   cockpit.demoTime=rest;paused=still;
  }else{
   for(const rig of [p,p.ace.unit]){
    rig.impact=chassisImpact();rig.impact.enabled=cockpit.impact;
   }
  }
  pilotFrame();dirty=true;return;
 }
 if(action==='tools'){
  const shown=$('kiteRack').classList.toggle('expanded');
  $('duelTools').setAttribute('aria-expanded',String(shown));return;
 }
 if(action==='fit'&&cockpit.field){fitNew(0);return}
 if(action==='pose'&&cockpit.field){
  cockpit.fullMotion=lab.pilot.fullMotion=!cockpit.fullMotion;
  cockpit.actionPose=lab.pilot.actionPose=true;
  cockpit.dynamicPose=lab.pilot.dynamicPose=true;
  if(cockpit.demo){
   // When paused, rebuild the alternate rig at the same recording tick.
   // Replaying also positions the stroke history and its contact sparks.
   const still=paused,tick=cockpit.tick,rest=cockpit.demoTime;
   cockpit.demoTime=0;pilotReset();
   if(still){pilotUpdate(tick*rangeStep);cockpit.demoTime=rest;paused=true;dirty=true}
  }
  pilotHUD();return;
 }
 if(action==='aux'&&cockpit.field){
  cockpit.support=lab.pilot.combat.support=!cockpit.support;
  if(!cockpit.support)lab.pilot.combat.wingFollow=null;
  if(cockpit.demo){cockpit.demoTime=0;pilotReset()}
  pilotHUD();return;
 }
 if(action==='air'&&cockpit.field){
  cockpit.fastAir=lab.pilot.fastAir=!cockpit.fastAir;
  if(cockpit.demo){cockpit.demoTime=0;pilotReset()}
  pilotHUD();return;
 }
 if(drillTape(action)&&cockpit.field){
  cockpit.demoMode=action;cockpit.duel=duelTape(action);cockpit.drill=true;cockpit.support=true;
 }
 if(cockpit.field&&(drillTape(action)||action==='reel'||action==='action'||action==='inertia')){
  cockpit.demoMode=action==='reel'?({dodge:'guard',guard:'dodge',break:'burn',burn:'action',inertia:'action'}[cockpit.demoMode]||'inertia'):action;
  if(duelTape(cockpit.demoMode))cockpit.support=true;
  cockpit.demo=true;cockpit.demoTime=0;cockpit.rapid=cockpit.chargeEnabled=true;
  pilotReset();return;
 }
 if(action==='demo'&&cockpit.field){
  if(cockpit.demo)stopDemo();
  else{
   if(drillTape(cockpit.demoMode)){cockpit.drill=true;cockpit.duel=duelTape(cockpit.demoMode);cockpit.support=true}
   cockpit.demo=true;cockpit.demoTime=0;
   cockpit.rapid=true;cockpit.chargeEnabled=true;pilotReset();
  }
  pilotHUD();return;
 }
 if(!['pause','sound','motion','trail'].includes(action))stopDemo();
 if(cockpit.field&&(action==='lock'||action==='cycle')){
  const p=lab.pilot;
  if(action==='cycle'&&p.focus<0)return;
  const next=action==='lock'&&p.focus>=0?-1:action==='cycle'?nextKite(p,p.lastFocus):
   kiteLive(p,p.lastFocus)?p.lastFocus:nearestKite(p);
  if(next<0&&p.focus<0)return;
  pilotFocus(next);return;
 }
 if(action==='charge'&&cockpit.field){
  const f=lab.pilot.combat;
  cockpit.chargeEnabled=f.chargeEnabled=!f.chargeEnabled;
  f.chargeTicks=0;f.readyAt=-10;f.release=null;pilotHUD();return;
 }
 if(action==='rate'&&cockpit.field){
  // A live A/B switch never resets the hit count or injects an extra shot.
  cockpit.rapid=lab.pilot.combat.rapid=!cockpit.rapid;
  pilotHUD();return;
 }
 if(action==='facing'&&cockpit.field){
  cockpit.facing=lab.pilot.facing={auto:'guard',guard:'fixed',fixed:'auto'}[cockpit.facing];
  pilotHUD();return;
 }
 if(action==='motion'&&cockpit.field){cockpit.motion=!cockpit.motion;pilotFrame()}
 if(action==='course'){switchCourse(!cockpit.field);return}
 if(action==='trail'){cockpit.trail=!cockpit.trail;syncTrail(lab.pilot);dirty=true}
 if(action==='pause')pilotPause();
 if(action==='reset'){if(lab.pilot.ace?.result)stopDemo();pilotReset()}
 if(action==='lab')exitPilot();
 if(action==='bay')exitPilot(true);
 if(action==='sound'){sound().then(()=>{if(cockpit.active)pilotHUD()});return}
 if(action==='view'){
  if(cockpit.field){lab.pilot.autoFocus=false;selectKite(lab.pilot,-1)}
  cockpit.view=(cockpit.view+1)%3;
  if(paused){cockpit.az=(cockpit.field?rangeViews:[-.39,-1.157,.30])[cockpit.view];cockpit.el=[-.036,.067,-.071][cockpit.view];pilotFrame()}
 }
 if(action==='ratio'){
  installFlightRig(lab.ratio===1?1.16:1);
  lab.pilot.scale=lab.rig.profile.scale;pilotFrame();
 }
 if(cockpit.active)pilotHUD();
}
function pilotKey(e){
 if(fitting.active)return fitKey(e);
 if(e.altKey||e.ctrlKey||e.metaKey||e.target?.tagName==='SELECT')return;
 if(e.code==='Comma'&&lab.pilot.front){e.preventDefault();if(!e.repeat)switchGrove();return}
 if(e.code==='Comma'&&lab.pilot.city){
  e.preventDefault();if(!e.repeat)toggleCityLight();return;
 }
 if(e.code==='Slash'&&lab.pilot.outdoors){
  e.preventDefault();if(!e.repeat)setSeaWeather();return;
 }
 if(e.code==='Period'&&lab.pilot.outdoors){
  e.preventDefault();if(!e.repeat)pilotChange('waterFx');return;
 }
 if(e.code==='Digit0'&&lab.pilot.mission?.wide){
  e.preventDefault();if(!e.repeat)pilotChange('apron');
  return;
 }
 if(missionMenu(lab.pilot)){
  if(e.repeat)return;
  if(e.target?.tagName==='BUTTON'&&['Enter','Space'].includes(e.code))return;
  const m=lab.pilot.mission;
  if(m?.brief&&m.flight){
   const scan=e.code==='KeyF'?'intel':m.scan?{Escape:'intel',ArrowLeft:'scanPrev',ArrowRight:'scanNext'}[e.code]:null;
   if(scan){e.preventDefault();identifyWing(scan);return}
  }
  const act={Enter:'deploy',Space:'deploy',KeyR:'deploy',KeyI:'missionDemo',KeyM:'sound',Escape:lab.pilot.mission.report?'brief':'lab',Digit8:'rival',Digit3:'fit',KeyP:'lab'}[e.code];
  if(act){e.preventDefault();pilotChange(act)}
  return;
 }
 const k=(cockpit.field?rangeBindings:pilotBindings)[e.code],action={Digit0:cockpit.field&&lab.pilot.ace&&cockpit.demo?'compare':null,Digit9:cockpit.field&&lab.pilot.ace?'impact':null,Digit8:cockpit.field?'rival':null,Digit6:cockpit.field?'dodge':null,Digit7:cockpit.field?'guard':null,Digit5:cockpit.field?'burn':null,Digit4:cockpit.field?'break':null,Digit3:cockpit.field?'fit':null,Digit1:cockpit.field?'action':null,Digit2:cockpit.field?'inertia':null,KeyK:cockpit.field?'pose':null,KeyO:cockpit.field?'aux':null,KeyH:cockpit.field?'air':null,KeyI:cockpit.field?'demo':null,KeyJ:cockpit.field?'charge':null,KeyU:cockpit.field?'rate':null,KeyN:cockpit.field?'facing':null,KeyT:cockpit.field?'lock':null,KeyY:cockpit.field?'cycle':null,Escape:'lab',KeyP:'lab',KeyQ:cockpit.field?null:'view',KeyF:'view',KeyB:'course',KeyG:'motion',KeyV:'trail',KeyR:'reset',KeyL:'ratio',KeyM:'sound',KeyC:'pause',Enter:'pause'}[e.code];
 if(!k&&!action)return;
 e.preventDefault();
 if(e.repeat)return;
 if(action){pilotChange(action);return}
 stopDemo();
 if(paused)pilotPause(false);
 if(cockpit.keys.has(e.code))return;
 cockpit.keys.add(e.code);
 if(cockpit.field){
  if(['ahead','aft','left','right'].includes(k)){
   const now=performance.now(),last=cockpit.taps[k];
   cockpit.taps={};
   if(last!==undefined&&now-last<=235)queueStep();
   else cockpit.taps[k]=now;
  }else if(k==='evade')queueStep();
  else if(k==='run')queueQuick();
 }
 if(k==='boost')queueBoost();
 if(k==='jump')cockpit.jump=true;
 pilotKeys();
}
function setupPilot(){
 setupFit();
 setupRange();
 setupMission();
 $('cockpit').addEventListener('pointerdown',e=>{
  if(!e.target.closest('#pilotCourse,[data-action="weather"],[data-action="waterFx"],[data-action="impact"],[data-action="tools"],[data-action="fit"],[data-action="aux"],[data-action="air"],[data-action="pose"],[data-action="reel"],[data-action="demo"],[data-action="sound"],[data-action="pause"],[data-action="motion"],[data-action="trail"]'))stopDemo();
 },true);
 $('pilotCourse').onchange=e=>{
  if(!cockpit.active)return;
  let key=e.target.value;e.target.blur();
  if(key==='streetTrees'){e.target.value=cockpit.courseBeforeWeather;switchGrove();return}
  if(key==='cityLight'){e.target.value=cockpit.courseBeforeWeather;toggleCityLight();return}
  if(key.startsWith('climate-')){
   e.target.value=cockpit.courseBeforeWeather;setSeaWeather(key.slice(8));return;
  }
  cockpit.breach=key==='breach';
  if(cockpit.breach)key='frontRide';
  if(['metro','metroFly','sky','land','water','cruise','fly'].includes(key))cockpit.front=false;
  if(key==='front'||key==='frontRide'){
   if(!cockpit.front)cockpit.climate.set(cockpit.streetWeather,0);
   cockpit.front=true;cockpit.city=cockpit.sky=cockpit.ocean=false;
   key=key==='front'?'skyway':'frontRide';
  }
  if(key==='metro'||key==='metroFly'){
   if(!cockpit.city)cockpit.climate.set('night',0);
   cockpit.city=true;
   key=key==='metro'?'sky':'fly';
  }else if(['sky','land','water','cruise','fly'].includes(key))cockpit.city=false;
  if(key==='water'||key==='land'||key==='sky'){
   cockpit.sky=key==='sky';
   cockpit.ocean=key==='water';
   key='skyway';
  }
  cockpit.cruise=key==='cruise'||key==='fly'||key==='frontRide';
  if(cockpit.cruise){
   stopDemo();cockpit.ocean=key==='cruise';cockpit.sky=key==='fly';cockpit.duel=cockpit.drill=false;cockpit.demoMode='action';
   switchCourse(true);return;
  }
  if(key==='eclipse'||key==='skyway'||key==='rush'||key==='mission'||key==='missionDemo'){
   if(key!=='missionDemo'){cockpit.eclipse=key==='eclipse';cockpit.wide=cockpit.eclipse||key==='skyway';cockpit.rush=cockpit.wide||key==='rush'}
   stopDemo();cockpit.demoMode='mission';cockpit.drill=cockpit.duel=true;
   cockpit.demo=key==='missionDemo';cockpit.demoTime=0;
   switchCourse(true);return;
  }
  cockpit.legacySize=key==='compact';
  if(cockpit.legacySize)key='rival';
  if(key==='compare'&&lab.pilot.ace&&!lab.pilot.mission){pilotChange('compare');return}
  stopDemo();
  if(key==='compare'){cockpit.tactical=false;pilotChange('rival');return}
  if(key==='classic'||key==='rival'){cockpit.tactical=key==='rival';key='rival'}
  if(key==='rivalDemo'){pilotChange('rival');return}
  if(key!=='rival'&&duelTape(key)){pilotChange(key);return}
  if(key==='replay'||key==='burn'){pilotChange(key==='burn'?'burn':'break');return}
  if(key!=='lane'){
   cockpit.duel=key==='duel'||key==='rival';cockpit.drill=key!=='training';
   if(cockpit.duel)cockpit.demoMode=key==='rival'?'rival':'dodge';
   else if(key==='field')cockpit.demoMode='break';
   else if(drillTape(cockpit.demoMode))cockpit.demoMode='action';
  }
  switchCourse(key!=='lane');
 };
 $('openPilot').onclick=enterPilot;
 for(const b of document.querySelectorAll('#cockpit [data-action]'))b.onclick=()=>{b.blur();pilotChange(b.dataset.action)};
 for(const b of document.querySelectorAll('#cockpit [data-key]')){
  b.onpointerdown=e=>{
   if(e.pointerType==='mouse'&&e.button!==0)return;
   e.preventDefault();
   if(paused)pilotPause(false);
   b.setPointerCapture(e.pointerId);
   const key=b.dataset.key;cockpit.touch.set(e.pointerId,key);
   if(key==='evade'&&cockpit.field)queueStep();
   if(key==='attack'&&cockpit.field)cockpit.fire=true;
   if(key==='boost')queueBoost();
   if(key==='run'&&cockpit.field)queueQuick();
   if(key==='jump')cockpit.jump=true;
   pilotKeys();
  };
  b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{
   if(e.type!=='pointerup'&&cockpit.touch.get(e.pointerId)==='attack'&&lab.pilot?.combat)clearCharge(lab.pilot.combat);
   cockpit.touch.delete(e.pointerId);pilotKeys();
  };
  b.oncontextmenu=e=>e.preventDefault();
 }
 addEventListener('keyup',e=>{if(cockpit.keys.delete(e.code))pilotKeys()});
 addEventListener('blur',()=>{pilotPad.blocked=true;pilotPause(true)});
 addEventListener('focus',()=>{pilotPad.blocked=false});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pilotPause(true)});
}
function pilotInfo(){
 if(!cockpit.active)return {active:false};
 const p=lab.pilot;
 return {active:true,street:p.front?{damage:p.district.active,breach:!!p.breach,falling:p.district.drops.filter(b=>b.h>0).length,demolished:p.district.drops.filter(b=>b.h===0).length,impacts:p.district.seq,props:p.district.bent.length,weatherFX:cockpit.yard.front?.weather(),level:p.air?'air':p.ground||'street',y:p.y,landings:p.streetLandings||0,blocked:p.coverCount||0,wallShots:p.wallShots||0,boom:p.boom??1,ceiling:streetLevel(p).ceiling,cover:p.focus>=0&&!!streetSight(p,dronePoint(p,p.focus))}:null,front:!!p.front,deepTrees:!!p.front&&cockpit.deepTrees,streetDetail:!!p.front&&cockpit.streetDetail,ocean:!!p.sea,sky:!!p.sky,city:!!p.city,cityLight:!!p.city&&cockpit.cityLight,altitude:p.sky?4200+p.y:null,flight:p.sky?{...cockpit.yard.stratos.stats}:null,weather:p.outdoors?cockpit.climate.preset.id:null,weatherMix:p.outdoors?cockpit.climate.mix.slice():null,water:p.sea&&cockpit.fluid?{...cockpit.yard.ocean.flow.stats}:null,cruise:!!p.cruise,mission:missionInfo(p),width:p.field?p.bound*2:0,depth:p.field?(p.depth??p.bound)*2:0,impact:impactInfo(p),rival:aceInfo(p),duel:duelInfo(p),arena:drillInfo(p),paused,t:p.time,z:p.z,velocity:p.v,height:p.pose.walk.jump?.height||0,
  fullMotion:p.fullMotion,reel:cockpit.demoMode||'action',actionPose:p.actionPose,cutStage:p.combat?.blade?.stage,heavyCut:p.combat?.blade?.heavy,dynamicPose:p.dynamicPose,fanHits:p.combat?.fanHits,echoHits:p.combat?.echoHits,
  equipped:!!p.kit,sculpt:cockpit.sculpt,skin:cockpit.skin,rig:lab.rig.profile.id,verticalPose:p.verticalPose,fit:fitting.active?fitting.index:null,fitZoom:fitting.active?fitting.zoom:null,field:!!p.field,fastAir:!!p.fastAir,support:!!p.combat?.support,auxShots:p.combat?.auxShots,auxHits:p.combat?.auxHits,auxFlying:p.combat?.wings.length,auxKind:activeWing(p.combat),attackKind:p.combat?.kind,near:p.field?bladeTarget(p):-1,
  stage:p.combat?.blade?.stage,heavy:!!p.combat?.blade?.heavy,swings:p.combat?.swings,
  cutHits:p.combat?.cutHits,chargedCuts:p.combat?.chargedCuts,cutTarget:p.combat?.cutTarget,cancels:p.combat?.cancels,demo:!!cockpit.demo,quickCount:p.quickCount,attackHeld:!!p.combat?.wasHeld,chargeEnabled:p.combat?.chargeEnabled,charge:p.combat?.chargeTicks/chargeLimit,beams:p.combat?.beams,beamHits:p.combat?.beamHits,beamTarget:p.combat?.beam?.target,beamDive:!!(p.field&&divingBeam(p)),beamSlide:!!(p.field&&isBraced(p.combat)&&p.combat.beam.slide),beamLevel:p.combat?.beam?beamLevel((p.combat.beam.tick-beamDelay)*rangeStep):0,power:p.combat?.power,rapid:p.combat?.rapid,shots:p.combat?.shots,chain:p.combat?.chain,streakShots:p.combat?.run,impactHold:!!p.field&&p.time-p.combat.accent<hitHold,hits:p.combat?.hits,rounds:p.combat?.rounds.length,hitId:p.combat?.lastId,focus:p.focus,assist:!!p.autoFocus,autoJet:!!p.autoJet,distance:p.focus>=0?kiteRange(p):null,sustained:!!p.sustain,gamepad:pilotPad.name,tilt:p.tiltCam,arc:p.arc,canFloat:p.stepOpen&&p.fuel>=hopCost,vx:p.vx,vz:p.vz,vy:p.vy,motion:cockpit.motion,x:p.x,yaw:p.yaw,bodyYaw:p.field?bodyYaw(p):p.yaw,facing:p.facing,energy:p.fuel,trail:uniforms.trailCount.value,
  state:p.field?rangeStatus(p):pilotStatus(p),ratio:lab.ratio,view:cockpit.view,steps:p.stepCount,landings:p.landings,low:[lab.frame.contacts[-1].low,lab.frame.contacts[1].low]};
}
function pilotTake(t,sequence){
 const tape=pilotTapes.get(sequence)||rangeTape;
 if(!cockpit.active)enterPilot();
 cockpit.record=true;
 const n=Math.round(t*120);
 if(!cockpit.tick||n<cockpit.tick||cockpit.tape!==sequence){pilotReset(sequence||'legacy');cockpit.tape=sequence}
 while(cockpit.tick<n){
  if(cockpit.field){rangeAdvance(lab.pilot,sequence==='mission'?missionInput(lab.pilot):tape(cockpit.tick),rangeStep);cockpit.tick++}
  else pilotAdvance(lab.pilot,pilotTape(cockpit.tick++),pilotStep);
 }
 pilotFrame();render(clock,true);
}
