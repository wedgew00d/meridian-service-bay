// Sample in the animation loop, including while paused so OPTIONS can resume.
// Never overwrite the keyboard or touch sources with a neutral stick.
const pilotPad={index:null,name:'',prev:0,side:0,forward:0,turn:0,holds:new Set(),blocked:false};
function clearPadMotion(){
 const pad=pilotPad;
 pad.side=pad.forward=pad.turn=0;pad.holds.clear();
 pad.flick=null;pad.pressedDir=false;pad.switchHeld=false;
 if(cockpit.stickId==null){
  $('rangeKnob').style.transform='';
  $('rangeStick').classList.remove('fast');
 }
}
function padLegend(name){
 const root=$('cockpit'),hint=$('courseHint');
 root.classList.toggle('hasPad',!!name);
 const symbols={go:'L →',back:'L ←',run:'L2',attack:'□',evade:'L1',jump:'× / R1',boost:'○ / R2'};
 for(const key of root.querySelectorAll('[data-key] kbd')){
  key.dataset.pc??=key.textContent;
  key.textContent=name?symbols[key.parentElement.dataset.key]:key.dataset.pc;
 }
 hint.dataset.pc??=hint.textContent;
 hint.textContent=name?name+'　R3 ロック／解除　L3 送り　右スティック左右で切替':hint.dataset.pc;
 $('pilotPause').title='再生・停止　'+(name?'OPTIONS':'C');
 $('pilotView').title='視点切替　'+(name?'△':cockpit.field?'F':'Q');
}
function readPilotPad(){
 let pads;
 try{pads=navigator.getGamepads?.()}catch{return null} // embedded browsers may deny gamepad access
 if(!pads)return null;
 let selected=null;
 for(const g of pads){
  if(!g||g.connected===false||g.buttons.length<10||g.axes.length<4)continue;
  const sony=/054c|dualshock\s*4|wireless controller/i.test(g.id);
  if(!sony&&g.mapping!=='standard')continue;
  if(g.index===pilotPad.index)return g;
  if(!selected||sony)selected=g;
 }
 return selected;
}
function padAxes(x,y,dead){
 const length=Math.hypot(x,y);
 if(!(length>dead))return [0,0];
 const k=Math.min(1,(length-dead)/(.97-dead))/length;
 return [x*k,y*k];
}
// Two deliberate deflections, separated by a return toward centre.
// Track direction as a vector so crossing a diagonal boundary is harmless.
function padDoubleTap(pad,x,y,source,now){
 const m=Math.hypot(x,y);
 if(m<.22){pad.pressedDir=false;return false}
 if(pad.pressedDir||m<.56)return false;
 pad.pressedDir=true;
 const prev=pad.flick;
 if(prev&&prev.source===source&&now>=prev.time&&now-prev.time<=235&&
    (prev.x*x+prev.y*y)/m>.8){
  pad.flick=null;
  return true;
 }
 pad.flick={time:now,x:x/m,y:y/m,source};
 return false;
}
function pollPilotPad(dt,now=performance.now()){
 const pad=pilotPad;
 if(pad.blocked||document.hidden)return;
 const g=readPilotPad();
 if(!g||g.index!==pad.index){
  const lost=pad.index!==null;
  pad.prev=0;pad.index=null;pad.name='';
  if(lost){clearPadMotion();padLegend('');pilotPause(true)}
  if(!g)return;
  pad.index=g.index;
  pad.name=/054c|dualshock\s*4|wireless controller/i.test(g.id)?'DS4':'PAD';
  padLegend(pad.name);
 }
 const axes=g.axes,raw=g.mapping!=='standard'&&axes.length>=6;
 const down=i=>!!g.buttons[i]?.pressed||g.buttons[i]?.value>.48;
 // Standard Web Gamepad order is × ○ □ △. Raw Sony HID reports □ × ○ △.
 const trigger=(i,a,bit)=>down(i)||(raw&&axes[a]>(pad.prev&bit?.06:.15));
 const jump=down(raw?1:0)||down(5),boost=down(raw?2:1)||trigger(7,4,2);
 const attack=down(raw?0:2),step=down(4),fast=trigger(6,3,64);
 const l3=down(10),r3=down(11);
 const bits=+jump|boost<<1|step<<2|down(3)<<3|down(9)<<4|r3<<5|fast<<6|l3<<7|attack<<8;
 const onset=bits&~pad.prev;pad.prev=bits;
 if(missionMenu(lab.pilot)){
  if(lab.pilot.mission?.brief&&lab.pilot.mission.flight){
   if(onset&256){identifyWing('intel');return}
   if(lab.pilot.mission.scan&&(onset&4||onset&1&&down(5))){identifyWing(onset&4?'scanPrev':'scanNext');return}
  }
  if(onset&17)launchMission(false);
  else if(onset&8)launchMission(true);
  return;
 }
 const bout=lab.pilot?.ace;
 if(bout?.result&&lab.pilot.time-bout.finish>=rivalResultDelay(lab.pilot)&&(onset&17)){pilotChange('reset');return}
 if(onset&16){pilotPause();return}
 if(paused)return;
 const lockPressed=onset&32,nextPressed=onset&128;
 if(cockpit.field){
  if(lockPressed)pilotChange('lock');
  else if(nextPressed&&lab.pilot.focus>=0)pilotChange('cycle');
 }
 let [x,y]=padAxes(axes[0],axes[1],.16);
 let dx=0,dy=0;
 if(raw&&axes.length>9){
  // Windows raw HID reports the hat as eight evenly spaced values.
  const hat=(axes[9]+1)*3.5,n=Math.round(hat);
  if(n>=0&&n<8&&Math.abs(hat-n)<.1){
   dx=Math.round(Math.sin(n*Math.PI/4));dy=-Math.round(Math.cos(n*Math.PI/4));
  }
 }else if(!raw||g.buttons.length>=16){
  dx=+down(15)-down(14);dy=+down(13)-down(12);
 }
 const dpad=!!(dx||dy);
 if(dpad)[x,y]=radialClamp(dx,dy);
 pad.holds.clear();
 if(attack&&cockpit.field)pad.holds.add('attack');
 if(jump)pad.holds.add('jump');
 if(fast)pad.holds.add('run');
 if(boost)pad.holds.add('boost');
 if(onset&8)pilotChange('view');
 if(cockpit.field){
  pad.side=x;pad.forward=-y;
  const [rx,ry]=padAxes(axes[2],axes[raw?5:3],.18);
  const p=lab.pilot;
  // A horizontal throw selects once. The stick must return towards centre
  // to re-arm. Do not interpret vertical camera adjustment as a switch.
  if(Math.abs(rx)<.27)pad.switchHeld=false;
  if(!pad.switchHeld&&Math.abs(rx)>.62&&Math.abs(rx)>Math.abs(ry)*1.22){
   pad.switchHeld=true;
   if(p.focus>=0&&!r3&&!nextPressed&&!(onset&8))pilotFocus(kiteDirection(p,Math.sign(rx)));
  }
  pad.turn=p.focus<0?rx*(.52+.48*Math.abs(rx)):0;
  p.tiltCam=nextPressed&&p.focus<0?0:Math.max(-.399,Math.min(.49,p.tiltCam+ry*dt*1.26));
  if(cockpit.stickId==null){
   $('rangeKnob').style.transform='translate('+x*101+'%,'+y*101+'%)';
   $('rangeStick').classList.toggle('fast',fast);
  }
  if(onset&256)cockpit.fire=true;
  if(onset&64)queueQuick();
  if(step)pad.holds.add('evade');
  const double=padDoubleTap(pad,x,y,dpad?'dpad':'stick',now);
  if(onset&4||double){pad.flick=null;queueStep()}
 }else{
  const axis=Math.abs(x)>Math.abs(y)?x:-y;
  if(Math.abs(axis)>.08)pad.holds.add(axis>0?'go':'back');
 }
 if(onset&1)cockpit.jump=true;
 if(onset&2)queueBoost();
}
