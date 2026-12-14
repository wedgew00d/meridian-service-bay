// Reversible takeover of the viewer. Keep the camera, inspection switches and time
// of the interactive bay untouched when the projection closes.
const projection={active:false,t:0,idx:0,rate:1,lock:false,rack:true,repeat:true};
const screenKeys=['manualFocus','shotFocus','focusGain','diagnostic','cinema','rig','atmo',
 'airModel','volumeOn','steamPower','jetPower','ops','toolsOn','servo','arcGain','purgeGain','useLevel'];
let returnPoint=null,sleepTimer,draggingFilm=false,filmManualHide=false;
function reelState(){
 const {active,t,idx,rate,lock,rack,repeat}=projection;
 return {active,t,idx,rate,lock,rack,repeat,paused,mode,focus:uniforms.shotFocus.value,field:cam.fov};
}
function showControls(){
 clearTimeout(sleepTimer);filmManualHide=false;$('theatre').classList.remove('sleeping');
 if(!paused&&!draggingFilm&&!test)sleepTimer=setTimeout(()=>{
  if(projection.active&&!paused&&!draggingFilm)$('theatre').classList.add('sleeping')
 },2300);
}
function hideControls(){
 clearTimeout(sleepTimer);filmManualHide=true;
 $('theatre').classList.add('sleeping');document.activeElement?.blur()
}
function filmLabels(){
 const p=projection,cut=baySequence[p.idx];
 $('cutName').textContent=cut.name;$('cutNo').textContent=String(p.idx+1).padStart(2,'0');
 $('cutCode').textContent=cut.code;
 Array.from($('reelMarks').children).forEach((b,i)=>b.setAttribute('aria-current',String(i===p.idx)));
 $('reelGlyph').setAttribute('d',paused?'M6 4 19 12 6 20Z':'M8 5v14m8-14v14');
 $('reelPlay').setAttribute('aria-label',paused?'再生':'一時停止');
 $('reelSpeed').textContent=p.rate===1?'1×':p.rate===.5?'½×':'¼×';
 $('reelCamera').textContent=p.lock?'固定撮影':'移動撮影';
 $('reelFocus').textContent=p.rack?'ピント送り':'全焦点';
 $('reelLook').textContent=['PBR','HYBRID','CEL'][mode];
 press('reelLoop',p.repeat);press('reelCamera',!p.lock);press('reelFocus',p.rack);
 const audible=$('sound').getAttribute('aria-pressed')==='true';
 press('reelAudio',audible);$('waveGlyph').setAttribute('d',audible?'M16 8q4 4 0 8M19 5q7 7 0 14':'M16 9l6 6m0-6-6 6');
}
function stageReel(seconds){
 if(!projection.active||!Number.isFinite(seconds))return;
 const p=projection,s=placeReel(seconds,p.lock,p.rack);
 const changed=p.idx!==s.i;
 p.idx=s.i;p.t=s.t;clock=reelIn+s.t;
 if(changed)filmLabels();
 $('reelTime').value=s.t;
 $('reelTime').style.setProperty('--seek',100*s.t/reelLength+'%');
 $('timeRead').value=s.t.toFixed(2).padStart(5,'0')+' / 18';
}
function enterReel(){
 if(projection.active||comp)return;
 resetInput();
 returnPoint={pos:cam.position.clone(),yaw,pitch,fov,view,fly,clock,paused,tour,travel,mode,revision,
    mask:works.mask,finishMode,mileage,autoScale,picking,hidden:$('hud').classList.contains('hidden'),
    restore:$('restore').hidden,help:$('help').hidden,focus:document.activeElement,
    values:screenKeys.map(k=>uniforms[k].value)};
 setPick(false);tour=false;paused=false;fly=false;
 projection.active=true;
 document.body.classList.add('projecting');
 $('hud').hidden=true;$('help').hidden=true;$('restore').hidden=true;$('theatre').hidden=false;
 clearTimeout(logTimer);$('toast').style.opacity=0;
 if(revision!=='full')setVariant('full');
 if(finishMode==='legacy')treatment('used',mileage);
 if(!(works.mask&4))works.apply(works.mask|4);
 for(const k of screenKeys)uniforms[k].value=['manualFocus','diagnostic'].includes(k)?0:uniforms[k].value||1;
 uniforms.useLevel.value=finishMode==='clean'?0:mileage/100;
 lastShadow=-1000;projection.t=0;layout();stageReel(0);filmLabels();showControls();
 document.activeElement?.blur();prev=performance.now();
}
function leaveReel(){
 if(!projection.active)return;
 const s=returnPoint;
 clearTimeout(sleepTimer);draggingFilm=false;projection.active=false;returnPoint=null;
 $('theatre').hidden=true;document.body.classList.remove('projecting');$('hud').hidden=false;
 $('hud').classList.toggle('hidden',s.hidden);$('restore').hidden=s.restore;$('help').hidden=s.help;
 resetInput();setVariant(s.revision);
 if(s.mask!==works.mask)works.apply(s.mask);
 if(finishMode!==s.finishMode)treatment(s.finishMode,s.mileage);
 screenKeys.forEach((k,i)=>{uniforms[k].value=s.values[i]});
 uniforms.reelFade.value=uniforms.reelIris.value=1;
 ({yaw,pitch,fov,view,fly,clock,paused,tour,travel,mode,autoScale}=s);
 uniforms.look.value=mode;
 cam.position.copy(s.pos);cam.rotation.set(pitch,yaw,0,'YXZ');
 picking=s.picking;canvas.style.cursor=picking?'crosshair':'';
 $('channel').value=String(uniforms.diagnostic.value);
 $('channelKey').hidden=uniforms.diagnostic.value!==3;
 lastShadow=-1000;layout();focusUI();ui();prev=performance.now();
 if(s.focus?.matches('button:focus-visible'))s.focus.focus({preventScroll:true})
}
function stepReel(dt){
 const p=projection;
 let t=p.t+dt*p.rate;
 if(t>=reelLength){
  if(p.repeat)t%=reelLength;
  else{t=reelLength;paused=true;filmLabels();showControls()}
 }
 stageReel(t)
}
function jumpReel(t,hold=true){
 if(!projection.active||!Number.isFinite(t))return;
 if(hold)paused=true;
 lastShadow=-1000;stageReel(t);filmLabels();showControls()
}
function cue(i){
 const c=baySequence[(i+baySequence.length)%baySequence.length];
 if(c)jumpReel(c.at+(c.at===0&&paused?.55:0),false)
}
function reelAction(action){
 const p=projection;
 if(!p.active)return;
 if(action==='leaveReel'){leaveReel();return}
 if(action==='reelHide'){hideControls();return}
 if(action==='prevCut')cue(p.idx-1);
 if(action==='nextCut')cue(p.idx+1);
 if(action==='reelPlay'){
  if(p.t>=reelLength){stageReel(0);paused=false}else paused=!paused;
 }
 if(action==='reelLoop')p.repeat=!p.repeat;
 if(action==='reelSpeed')p.rate=p.rate===1?.5:p.rate===.5?.25:1;
 if(action==='reelLook')style((mode+1)%3);
 if(action==='reelFocus')p.rack=!p.rack;
 if(action==='reelCamera')p.lock=!p.lock;
 if(action==='reelAudio')sound().then(filmLabels);
 if(action==='restart'){p.t=0;paused=false}
 stageReel(p.t);filmLabels();showControls()
}
function reelKey(e){
 if(e.ctrlKey||e.altKey||e.metaKey)return;
 if(e.code==='Tab'){showControls();return}
 if(e.code==='Enter'&&e.target.closest('button'))return;
 const a={Escape:'leaveReel',Space:'reelPlay',KeyA:'reelCamera',KeyF:'reelFocus',KeyH:'reelHide',
  KeyM:'reelAudio',KeyL:'reelLoop',KeyR:'restart',KeyS:'reelSpeed',BracketLeft:'prevCut',BracketRight:'nextCut'}[e.code];
 e.preventDefault();
 if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
  jumpReel(projection.t+(e.code==='ArrowLeft'?-1:1)*(e.shiftKey?.5:1/24));return
 }
 if(e.repeat)return;
 if(e.code==='KeyT'&&e.shiftKey){leaveReel();return}
 if(e.code==='KeyH'&&$('theatre').classList.contains('sleeping')){showControls();return}
 if(/^Digit[123]$/.test(e.code)){style(+e.code.slice(-1)-1);filmLabels();showControls();return}
 if(a)reelAction(a)
}
function setupProjection(){
 $('playReel').onclick=enterReel;
 const area=$('theatre');
 area.querySelectorAll('button').forEach(b=>b.onclick=()=>reelAction(b.id));
 baySequence.forEach((c,i)=>{
  const b=document.createElement('button'),duration=(baySequence[i+1]?.at??reelLength)-c.at;
  b.textContent=String(i+1).padStart(2,'0');
  const label=document.createElement('span');label.textContent='　'+c.code;b.append(label);
  b.title=c.name+'　'+c.at.toFixed(2)+'s';b.setAttribute('aria-label',c.name);
  b.onclick=()=>cue(i);b.style.flexGrow=duration;$('reelMarks').append(b)
 });
 area.onpointerdown=e=>{
  if(e.target.closest('button,input'))return;
  if(area.classList.contains('sleeping'))showControls();else hideControls()
 };
 area.onpointermove=e=>{if(!filmManualHide&&e.pointerType==='mouse')showControls()};
 area.onfocusin=showControls;
 $('reelTime').onpointerdown=()=>{draggingFilm=true;showControls()};
 $('reelTime').oninput=e=>jumpReel(+e.target.value);
 for(const ev of ['pointerup','pointercancel','lostpointercapture'])$('reelTime').addEventListener(ev,()=>{draggingFilm=false;showControls()});
}
