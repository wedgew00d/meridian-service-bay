// At most two fronts, from the last pair of contacts. Never draw across empty space.
// xyz is the fixed local origin of the pulse and w is its age on the flight clock.
function syncGuard(p,fx,u=uniforms){
 const d=p.duel,t=p.time,state=u.guardPulse.value;
 state.x=0;
 if(u.scarField)syncScars(p,u,fx);
 if(!d)return;
 const a=u.guardA.value,b=u.guardB.value;
 a.w=b.w=10;
 for(let i=d.events.length-1;i>=0;i--){
  const e=d.events[i],age=t-e.birth;
  if(age>.62)break;
  if(e.kind!=='guard')continue;
  const hit=a.w===10?a:b;
  hit.set(...e.anchor,age);
  if(hit===b)break;
 }
 const fill=t-d.lastFull;
 if(a.w===10&&fill>.56)return;
 state.set(fx?1:.58,+(t-d.lastOff<.62),a.w===10?fill:10);
}
function drawDuel(p,add,fx){
 const d=p.duel,t=p.time,red=[5.6,.045,.16],hot=[4.1,.11,.35],coral=[3.2,.19,.12];
 const ice=[.056,2.05,3.45],mint=[.05,2.35,1.65],gold=[4.6,1.43,.32],dim=[.63,.43,.72];
 const amount=fx?1:.58;
 for(let i=0;i<d.pilots.length;i++){
  const r=d.pilots[i],points=r.tail;
  if(p.arena.units[i].dead)continue;
  for(let j=2;j<points.length;j+=2){
   const f=1-(t-points[j].t)/.34;
   const swift=p.arena.units[i].role===1;
   add(points[j-2],points[j],(swift?.55:.41)*f,-.5,swift?hot:gold,(swift?.76:.43)*f*amount);
   if(swift&&r.pass)add(points[j-2],points[j],.17*f,0,coral,f*amount);
  }
 }
 const w=d.warning;
 if(p.titan)orreryFX(p,add,fx);
 if(p.mission?.flight&&!p.ace)drawWingFX(p,add,amount);
 if(p.ace)drawRival(p,add,fx);
 else if(w&&!w.role&&!p.titan){
  const q=dronePoint(p,w.id),u=gaitSat((t-w.birth)/cueSeconds),pulse=.82+.18*Math.sin(t*32);
  const a=w.aim||cockpitCenter(p),dx=a.x-q.x,dz=a.z-q.z,L=Math.hypot(dx,dz)||1;
  const col=w.cut?dim:red;
  // Converging light at the two edges of the KITE. Broken guidance keeps its old bearing.
  for(const side of [-1,1]){
   const at={x:q.x+2.3*side*dz/L+dx/L,y:q.y+.25,z:q.z-2.3*side*dx/L+dz/L};
   add(at,at,1.85+u*2,1,col,(.47+u*.74)*pulse);
   add(at,at,2.4-1.55*u,2+u*7,col,.69*amount);
   for(let i=0;i<8;i++){
    const r=(t*1.82+i*.125)%1,ang=t*6+i*2.4,radius=(1-r)*2.57;
    const o=radius*Math.sin(ang);
    add({x:at.x+o*dz/L,y:at.y+radius*Math.cos(ang),z:at.z-o*dx/L},at,.071,0,col,(1-r)*.55*amount);
   }
  }
 }
 for(const b of d.bolts){
  const live=b.guided||b.cut<0,tail=live?hot:dim;
  const head=live?b.heavy?gold:red:gold;
  const path=b.path;
  for(let i=1;i<path.length;i++){
   const o=path[i],fade=1-(t-o.t)/.24;
   add(path[i-1],o,.29*fade+.022,-.5,tail,.95*fade);
   add(path[i-1],o,.66*fade,-.5,tail,.21*fade*amount);
  }
  if(b.end)continue;
  add(b,b,2.43,1,head,.79);
  add(b,b,.72,1,gold,1.1);
  add(b,b,.94,3+17*t,head,.64*amount);
  const age=t-b.cut;
  if(age<.29)add(b,b,1+age*6,3+age*11,ice,.48*(1-age/.29));
 }
 for(const e of d.events){
  if(e.kind==='guard')continue; // handled in the opaque finish
  const age=t-e.birth,hull=e.kind==='hull';
  const cast=e.kind==='cast',slip=e.kind==='slip',sever=e.kind==='sever';
  const duration=cast?.32:slip?.38:.67;
  if(age>=duration)continue;
  const f=1-age/duration,color=hull?gold:slip||sever?mint:cast?red:coral;
  if(slip){
   add(e,{...e,y:e.y+1},4+age*19,40+age*3,mint,.53*f*f*amount);
   continue;
  }
  add(e,e,cast?3.5:hull?5:2.5,1,color,.96*f*f*amount);
  add(e,e,.5+age*11,2+9*age,color,.72*f*f*amount);
  const count=hull?37:sever?10:6;
  for(let j=0;j<count;j++){
   const phi=j*2.399+e.id,vel=5+15*wreckHash(j+e.id*41),rise=vel*(.76-wreckHash(j+73)*1.25);
   const at=s=>({x:e.x+Math.sin(phi)*vel*s,y:e.y+rise*s-s*s*14,z:e.z+Math.cos(phi)*vel*s});
   const tip=at(age);
   if(tip.y>.05)add(at(Math.max(0,age-.046)),tip,.068+.052*f,0,color,1.23*f*f*amount);
  }
 }
}

function syncDuelHUD(p,label){
 const d=p.duel,box=$('guardHud'),cue=$('cueBand'),scope=$('kiteScope');
 const tint=$('hitTint'),status=$('guardState'),down=$('offlineHull');
 const w=d?.warning,shot=d?.bolts.find(b=>b.guided&&!b.end),warn=w&&!w.cut;
 const id=warn?w.id:shot?shot.owner:-1;
 box.hidden=!d;
 $('pilotStepButton').classList.toggle('alert',id>=0);
 scope.classList.toggle('warning',id>=0&&id===p.focus);
 if(cockpit.threat!==id){
  if(cockpit.threat>=0)$('blip'+cockpit.threat).classList.remove('threat');
  if(id>=0)$('blip'+id).classList.add('threat');
  cockpit.threat=id;
 }
 down.hidden=!!p.mission||!!p.ace||!d||d.down<0;
 tint.hidden=!d||p.time-d.lastHit>.44;
 if(!d)return;
 const t=p.time;
 if(!down.hidden)label('sortie','再出撃まで '+Math.max(0,2.25-t+d.down).toFixed(1)+' 秒');
 if(!tint.hidden){
  tint.style.setProperty('--hit',d.lastHit===d.lastHull?'#ce2616':'#00cfff');
  tint.style.opacity=(d.lastHit===d.lastHull?(cockpit.motion?.52:.22):(cockpit.motion?.12:.05))*(1-gaitEase((t-d.lastHit)/.44));
 }
 label('shieldValue',String(Math.ceil(d.shield)));
 label('hullValue',String(Math.ceil(d.hp)));
 $('shieldFill').style.transform='scaleX('+d.shield/screenCap+')';
 $('hullFill').style.transform='scaleX('+d.hp/hullCap+')';
 box.classList.toggle('low',d.hp<=hullCap*.3);
 box.classList.toggle('offline',d.shield<=0);
 box.classList.toggle('recharging',d.regen);
 const ready=t-d.lastFull<.75,wait=Math.max(0,screenDelay-(t-d.lastHit));
 status.hidden=d.down>=0||(!ready&&d.shield===screenCap);
 if(!status.hidden)label('guardState',ready?'シールド全快':d.regen?'シールド回復中':(d.shield<=0?'シールド消失　':'回復まで　')+wait.toFixed(1)+' s');
 const cut=t-d.lastCut,stop=t-d.lastStop;
 const surge=p.titan?.waves.find(v=>!v.hit);
 const floor=!!p.titan&&!p.mission.result&&(!!surge||w?.kind==='quake');
 cue.classList.toggle('floorAlert',floor);
 if(floor){
  cue.hidden=false;cue.classList.remove('safe');
  const left=surge?Math.ceil(surge.last):0;
  label('cueText',surge?'衝撃波 '+left+'m':'地表衝撃波');
  label('cueTip',pilotPad.name?'× 跳躍':matchMedia('(pointer:coarse)').matches?'跳躍':'Space 跳躍');
  cue.style.setProperty('--progress',String(surge?gaitSat(1-left/120):gaitSat((t-w.birth)/w.duration)));
  return;
 }
 cue.hidden=!!p.ace?.result||d.down>=0||(id<0&&cut>1.06&&stop>.8);
 if(cue.hidden)return;
 cue.classList.toggle('safe',id<0);
 if(id>=0){
  // A new warning can overlap the previous pair travelling behind us.
  // The text, bearing and progress must all refer to the same danger.
  const a=warn?dronePoint(p,id):shot;
  const bearing=arcDelta(Math.atan2(a.x-p.x,a.z-p.z)-p.camYaw);
  const side=Math.abs(bearing)<.56?'':Math.abs(bearing)>2.27?'背後 ':bearing>0?'左 ':'右 ';
  const ratio=warn?(t-w.birth)/(w.duration||cueSeconds):(t-shot.birth)/shot.duration;
  label('cueText',side+(warn?(w.role?['','低空突入','狙撃警戒','一斉射'][w.role]:w.kind==='flare'?'斉射警戒':w.kind==='ray'?'照射警戒':w.kind==='slash'?'斬撃警戒':w.echo?'第二波':'捕捉中'):'誘導中'));
  label('cueTip',pilotPad.name?'L1 ステップ':matchMedia('(pointer:coarse)').matches?'ステップ':'Z ステップ');
  cue.style.setProperty('--progress',String(warn?gaitSat(ratio):1-gaitSat(ratio)));
 }else{
  label('cueText',cut<stop?'誘導切断':'攻撃阻止');
  label('cueTip',cut<stop?'STEP':'BREAK');
  cue.style.setProperty('--progress',String(1-gaitSat(Math.min(cut/1.06,stop/.8))));
 }
}
