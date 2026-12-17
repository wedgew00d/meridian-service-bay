// KITE telemetry craft. One indexed batch shared by all live hulls.
// No extra image loads. The hull participates in the same reflected view.
function buildKites(horizon,material){
 const paint=0xf45b16,flank=0xf1a348,hull=0x252e39;
 const heat=kiteSlots.map(()=>new T.Vector4());
 uniforms.kiteHeat={value:heat.slice(0,kiteLights)};
 const bodyPaint=alpha=>`
 uniform vec3 kiteSpots[${kiteLights}];
 uniform vec4 kiteHeat[${kiteLights}];
 void main(){
  vec3 n=normalize(nrm),v=normalize(cameraPosition-pos);
  vec3 key=normalize(vec3(-.46,.87,-.38));
  float rim=pow(1.-abs(dot(n,v)),3.);
  float spec=pow(sat(dot(n,normalize(key+v))),44.);
  vec3 env=mix(vec3(.08,.15,.22),vec3(.71,.83,1.),smoothstep(-.22,.33,reflect(-v,n).y));
  vec3 c=base*(vec3(.48,.58,.72)+max(0.,dot(n,key))*vec3(1.78,1.55,1.25)+.29*max(0.,n.y));
  c+=env*(.07+.24*rim+step(.5,code)*.19)+spec*1.52;
  if(code>2.5)c=base*(code<4.?1.85:code<5.?4.5:8.);
  if(code>5.5)c=base*(1.6+.13*sin(tm*19.))*(.7+.3*abs(dot(v,n)));
  float highlight=0.,heat=0.;
  for(int j=0;j<${kiteLights};j++){
   vec3 spot=kiteSpots[j];
   vec4 fire=kiteHeat[j];
   vec3 ds=pos-fire.xyz;
   heat=max(heat,fire.w*(1.-smoothstep(1.25,5.9,length(ds))));
   if(spot.z>.5&&distance(pos.xz+yardOffset,spot.xy)<8.)highlight=1.;
  }
  // The briefing camera can resolve panel joins and recessed fasteners.
  if(kiteSpots[0].z>1.5){
   highlight=1.;
   if(code<2.5){
    vec2 uv=uvp.xy;
    vec2 d=min(uv,1.-uv)*uvp.zw;
    float edge=min(d.x,d.y);
    float aa=max(.008,fwidth(edge));
    float fine=fract(sin(dot(floor(uv*uvp.zw*33.),vec2(17.8,51.63)))*753.13);
    c=max(vec3(.008),(c-.038)*vec3(.85,.94,1.02));
    c+=.39*base*pow(max(0.,dot(n,normalize(vec3(.54,.4,-.8)))),2.);
    c+=.41*rim*vec3(.86,.91,1.);
    if(min(uvp.z,uvp.w)>.17){
     c*=.55+.45*smoothstep(.006,.046+aa,edge);
     c+=vec3(.54,.58,.62)*(1.-smoothstep(.006,.017+aa,abs(edge-.057)))*(.38+fine*.48);
     float stud=length(d-.133);
     c=mix(c,vec3(.07,.097,.13),1.-smoothstep(.021,.046+aa,stud));
     c+=.23*(1.-smoothstep(.0,.009+aa,abs(stud-.05)));
     float cut=abs(abs(uv.x-.5)*uvp.z-.34*uvp.z);
     if(uvp.z>1.6&&uvp.w>1.)c*=.68+.32*smoothstep(.002,.012+aa,cut);
     c*=.91+.12*fine;
    }
   }
  }
  if(highlight<.5)c=mix(c,vec3(.58,.71,.86)*dot(c,vec3(.32,.55,.13)),.68)*.79;
  if(code<2.5)c=offshoreMetal(c,base,n,v);
  if(heat>.01){
   float vent=smoothstep(.22,.9,heat)*(.62+rim*.79);
   c+=vec3(1.5,.18,.013)*heat*(vent+.59*step(2.5,code));
   c+=vec3(.89,.31,.047)*max(0.,heat-1.)*(.6+rim);
  }
  if(pulseContact.w>.001)c+=vec3(1.46,.40,.05)*pulseLight(pulseContact,pos,n,.105)*(.5+1.55*rim);
  float fog=1.-exp(-.004*max(0.,length(cameraPosition-pos)-27.));
  gl_FragColor=vec4(mix(c,offshoreFog(vec3(.095,.16,.23)),fog),${alpha});
 }`;
 const mat=material(bodyPaint('1.'));
 const cuts=[],split=()=>cuts.push(geo.i.length);
 begin();split();
 // Suspended optical drum with a recessed luminous iris.
 shell(0,0,0,4.46,1.88,3.15,hull,1,.33);
 shell(0,.15,.02,3.44,2.53,2.61,iron,1,.25);
 split();
 shell(0,1.18,-.1,2.33,.49,2.32,silver,0,.18);
 shell(0,1.48,.09,.96,.18,1.91,paint);
 split();
 for(const [z,r,d,c,k] of [[1.44,1.19,.34,steel,1],[1.69,1.08,.26,ink,1],[1.84,.93,.12,lamp,4],[1.94,.79,.15,black,1],[2.04,.59,.12,red,4],[2.12,.36,.14,0xffdf92,5]])
  bar([0,0,z-d/2],[0,0,z+d/2],r,c,k,24);
 for(const s of [-1,1])local(0,0,0,0,0,0,()=>{
  split();
  // Radiator gills, segmented brow and outrigger trim.
  beam([.54,1.05,1.65],[1.42,.87,1.72],.19,.27,silver,2);
  for(let j=0;j<4;j++){
   box(1.06,-1.06+j*.12,1.68,.52,.045,.15,steel,1);
   box(2.08,.81-j*.11,1.56,.32,.046,.12,ink,1);
  }
  bar([2.2,-.34,.19],[3.02,.38,.19],.12,silver,2);
  beam([3.68,1.44,-.13],[4.64,1.73,-.34],.08,.13,cool,3);
  shell(1.84,.14,.32,1.03,2.23,2.62,paint,0,.21);
  shell(1.82,.16,1.67,.73,.94,.22,black,1);
  for(let j=-1;j<=1;j++)box(1.82,.16+j*.26,1.8,.43,.09,.06,j?flank:cool,4);
  split();
  // Split wing with raised outer vanes and a titanium spar.
  beam([1.45,.11,0],[4.62,1.21,-.67],.71,1.29,hull,1);
  beam([2.1,.41,.6],[4.94,1.54,-.24],.42,.62,paint);
  beam([2.35,.18,.77],[4.22,.93,.34],.08,.1,lamp,4);
  split();
  loft([paint,flank,paint,paint,hull,paint,paint,paint],[
   [1.02,1.47,2.53,-.94,4.43],[1.49,1.43,2.25,-1,4.55],[2.58,.53,1.53,-1.24,5.11],[2.83,.21,.81,-1.44,5.24]]);
  shell(4.98,2.48,-.45,.26,.19,.17,lamp,4);
  split();
  beam([1.48,-.26,-.21],[3.45,-1.65,-1.14],.56,1.4,steel,1);
  beam([2.15,-.45,.35],[3.91,-1.79,-.27],.38,.87,paint);
  split();
  local(3.28,-.2,-.3,.12,0,.13,()=>{
   tube(0,0,0,.84,1.41,hull,1,12,.97);
   tube(0,.65,0,1.04,.26,silver,2,12);
   tube(0,.83,0,.91,.13,black,1,12);
   tube(0,-.32,0,.935,.55,paint,0,12);
   tube(0,-.72,0,.78,.31,steel,1,12,.87);
   tube(0,-.94,0,.72,.19,ink,1,12);
   tube(0,-1.1,0,.57,.13,cool,5,12);
   tube(0,-1.64,0,.076,.98,0x47bcff,6,12,.46);
   bar([0,.07,.83],[0,.07,.97],.33,black,1,12);
   bar([0,.07,.97],[0,.07,1.02],.19,cool,5,12);
  });
  split();
  for(let j=0;j<4;j++)box(1.64,.66-j*.32,-1.54,.81,.13,.14,steel,1);
  beam([1.04,.58,-1.46],[1.45,2.19,-2.15],.21,.51,iron,1);
  box(1.46,2.24,-2.15,.19,.17,.22,lamp,4);
 },s);
 split();
 const first=finish('KITE 01',horizon,mat);
 const kites=kiteSlots.map((name,id)=>{
  const mesh=id?first.clone():first;
  if(id)horizon.add(mesh);
  mesh.name=name;
  return mesh;
 });
 for(const mesh of kites){
  // Only a hull crossing the chase camera needs a transparent pass.
  // Keep the shared opaque material for every other view.
  const ghost=material('uniform float sight;\n'+bodyPaint('sight'));
  ghost.uniforms={...uniforms,sight:{value:1}};
  ghost.transparent=true;ghost.depthWrite=false;ghost.side=T.FrontSide;
  mesh.userData.sight={opaque:mat,ghost};
 }
 kites.heat=heat;
 kites.frames=wingFrames(first.geometry,cuts,mat);
 kites.wrecks=makeWrecks(horizon,kites.frames,material);
 return kites;
}
function flyKites(p){
 const deck=cockpit.yard;
 deck.orrery?.sync(p);
 if(p.titan){
  if(deck.rival)deck.rival.root.visible=false;
  for(const [i,hull] of deck.kites.entries()){
   hull.visible=false;
   if(i>=kiteLights)continue;
   const q=p.duel.pilots[i];
   if(q)hull.position.set(q.x,q.y,q.z);
   deck.beacons[i].set(q?.x||0,q?.z||0,kiteLive(p,i)?1:-1);
   deck.kites.heat[i].set(0,0,0,0);
   uniforms.kiteSpots.value[i]=deck.beacons[i];uniforms.kiteHeat.value[i]=deck.kites.heat[i];
  }
  deck.kites.wrecks(p);return;
 }
 if(p.ace||p.mission?.phase==='alarm'&&p.mission.approach){
  deck.rival??=buildRival(deck.horizon);
  deck.rival.sync(p);
 }else if(deck.rival)deck.rival.root.visible=false;
 for(const [id,hull] of deck.kites.entries()){
  const u=p.arena?.units[id],dead=u?.dead;
  if(p.ace){
   const q=cockpitCenter(p.ace.unit);
   hull.position.set(q.x,q.y,q.z);hull.visible=false;
   deck.beacons[id].set(q.x,q.z,id===0&&!p.ace.result?1:-1);
   deck.kites.heat[id].set(0,0,0,0);continue;
  }
  if(id>=contactCount(p)){
   hull.visible=false;deck.beacons[id].set(0,0,-1);
   deck.kites.heat[id].set(0,0,0,0);continue;
  }
  hull.visible=!dead?.burst;
  fitWing(hull,deck.kites.frames,p,id,u);
  const a=dronePoint(p,id),dx=p.x-a.x,dz=p.z-a.z;
  const t=kiteClock(p,id,p.time),dt=t-p.combat.stops[id];
  const punch=(.39+.84*Math.sin(dt*32))*Math.exp(-dt*13);
  const tap=p.time-p.combat.flash[id],ring=dt===0?0:Math.sin(tap*50)*Math.exp(-tap*29);
  hull.position.set(a.x,a.y,a.z);
  hull.rotation.set(.08*Math.cos(t+id)-punch*.22-ring*.085,Math.atan2(dx,dz),
   a.bank+punch*.22*p.combat.kicks[id]+ring*.05,'YXZ');
  if(u){
   const age=p.time-u.hit,contact=u.recoil*Math.sin(20*age)*Math.exp(-age*7.9);
   if(dead){
    hull.rotation.copy(wreckAngles(dead,p.time));
   }else{
    hull.rotation.z+=u.roll*contact*2.36;
    hull.rotation.x+=u.nod*contact*1.65;
    hull.rotation.y+=u.roll*contact*.74;
   }
  }
  deck.kites.heat[id].set(a.x-p.x,a.y,a.z-p.z,!u?0:dead?
   Math.max(0,1.18+2.64*gaitEase((p.time-dead.blast+.185)/.185)-9*Math.max(0,p.time-dead.blast)):
   u.heat+(p.time<u.until?.33+.11*Math.cos(p.time*19):0));
  deck.beacons[id].set(a.x,a.z,dead?-1:id===p.focus?1:0);
 }
 // Budget six nearby contact shadows and heat sources, including the target.
 // All other hulls retain the same mesh, aim and hit testing.
 const lights=p.mission?.wide&&!p.ace?p.arena.units.map((u,i)=>{
  const q=deck.kites.heat[i];
  return {i,d:i===p.focus?-1e6:u.dead&&q.w<.01?1e6:q.x*q.x+q.z*q.z-q.w*2900};
 }).sort((a,b)=>a.d-b.d):null;
 for(let j=0;j<kiteLights;j++){
  const id=lights?lights[j].i:j;
  uniforms.kiteSpots.value[j]=deck.beacons[id];
  uniforms.kiteHeat.value[j]=deck.kites.heat[id];
 }
 deck.kites.wrecks(p);
}
// Use the rendered hull, including the clearance manoeuvre of unselected
// drones. Picking is in CSS pixels regardless of the WebGL render scale.
function projectKites(p){
 cam.updateMatrixWorld();
 const focal=innerHeight*.5*cam.projectionMatrix.elements[5];
 cockpit.spots=cockpit.yard.kites.map((hull,id)=>{
  if(id>=contactCount(p))return {id,visible:false};
  const a=hull.position,q=V(a.x-p.x,a.y,a.z-p.z).applyMatrix4(cam.matrixWorldInverse);
  const depth=-q.z,dir=q.x<0?-1:1;
  const {opaque,ghost}=hull.userData.sight;
  const fade=p.duel&&p.focus!==id?gaitEase((q.length()-11)/6):1;
  ghost.uniforms.sight.value=fade;
  hull.material=fade<.999?ghost:opaque;
  for(const part of hull.children)part.material=hull.material;
  hull.visible=!p.titan&&!p.ace&&id<contactCount(p)&&fade>.001&&!p.arena?.units[id]?.dead?.burst;
  q.applyMatrix4(cam.projectionMatrix);
  const x=depth>0?(1+q.x)*innerWidth/2:innerWidth*(.5+.52*dir);
  const y=depth>0?(1-q.y)*innerHeight/2:innerHeight*.44;
  const scale=focal/Math.max(1,depth);
  const role=p.arena?.units[id]?.role||0;
  const w=Math.min(innerWidth*.24,(p.titan?9:[4.75,5.68,3.6,9.6][role])*scale+15),h=Math.min(innerHeight*.24,(p.ace?6.4:p.titan?8.8:[2.6,2.1,5.8,5.2][role])*scale+16);
  const visible=!p.ace?.result&&fade>.55&&kiteLive(p,id)&&depth>1&&x>=0&&x<innerWidth&&y>=0&&y<innerHeight;
  return {id,x,y,depth,dir,scale,w,h,visible};
 });
}
function pickKite(x,y,touch=false){
 let best=-1,score=Infinity;
 for(const a of cockpit.spots||[]){
  if(!a.visible)continue;
  // Include the chevron and a fingertip margin. Do not inflate mouse picks.
  const dx=a.x-x,dy=a.y-y;
  const d=touch?Math.min(Math.hypot(dx/Math.max(36,a.w+10),dy/Math.max(34,a.h+12)),
   Math.hypot(dx/27,(dy-a.h)/25)):Math.hypot(dx/a.w,dy/a.h);
  if(d<=1.05&&d<score){score=d;best=a.id}
 }
 return best;
}
function kiteHover(p){
 const m=cockpit.hover;
 const target=m&&!cockpit.pan&&!paused?pickKite(m.x,m.y):-1;
 $('cockpit').classList.toggle('pointing',target>=0);
 const near=p.mission?.wide?new Set(cockpit.spots.filter(q=>q.visible&&q.id!==p.focus)
   .sort((a,b)=>a.depth-b.depth+((p.arena.units[b.id].role||0)-(p.arena.units[a.id].role||0))*20).slice(0,6).map(q=>q.id)):null;
 for(const a of cockpit.spots){
  const marker=$('pick'+a.id);
  const hover=target===a.id;
  const hide=!a.visible||a.id===p.focus||a.y<58||a.y>innerHeight-25||!!near&&!hover&&!near.has(a.id);
  if(marker.hidden!==hide)marker.hidden=hide;
  if(hide)continue;
  const kind=String(p.arena?.units[a.id]?.role||0);
  if(marker.dataset.kind!==kind)marker.dataset.kind=kind;
  const tag=marker.querySelector('b'),name=p.ace?rivalName:contactName(p,a.id);
  if(tag.textContent!==name)tag.textContent=name;
  marker.classList.toggle('lit',hover);
  marker.style.left=a.x+'px';
  marker.style.top=(a.y-a.h+6)+'px';
 }
}
function syncKiteHUD(p){
 const active=p.focus>=0,pad=!!pilotPad.name;
 const scope=$('kiteScope'),toggle=$('kiteLock'),cycle=$('kiteCycle');
 const label=(el,text)=>{if(el.textContent!==text)el.textContent=text};
 toggle.setAttribute('aria-pressed',String(active));
 label(toggle.querySelector('span'),active?'解除':p.autoFocus?'探索中':'ロック');
 label(toggle.querySelector('kbd'),pad?'R3':'T');
 label(cycle.querySelector('kbd'),pad?'L3':'Y');
 if(p.front&&p.cruise&&!pad)
  label($('courseHint'),p.breach?(p.district.crashes?'ブーストで跡地へ　／　リセットで復元':'射撃長押し　満充電で離して外壁を破壊'):matchMedia('(pointer:coarse)').matches?'左パッドで移動　ドラッグで旋回':'WASD で移動　X でブースト　右ドラッグで旋回');
 else if(!pad&&p.mission?.wide&&matchMedia('(pointer:coarse)').matches)
  label($('courseHint'),p.mission.nav?'金色の光柱へ　左パッドを上へ':'敵をタップでロック　／　ドラッグで視点移動');
 else if(!pad)label($('courseHint'),p.ace?(active?'Z で誘導を切る　右長押しで解除':'右クリックでロック　右ドラッグで視点移動'):active?'右クリックで指定・送り　右長押しで解除':'右クリックで指定・最寄り　右ドラッグで視点移動');
 cycle.disabled=!active||!!p.ace;
 for(let i=0;i<kiteSlots.length;i++){
  const marker=$('blip'+i);
  const hide=!kiteLive(p,i);if(marker.hidden!==hide)marker.hidden=hide;
  if(marker.hidden)continue;
  const kind=String(p.arena?.units[i]?.role||0);
  if(marker.dataset.kind!==kind)marker.dataset.kind=kind;
  const a=kiteGuide(p,i);
  const wide=p.mission?.wide,x=wide?a.x-p.x:a.x,z=wide?a.z-p.z:a.z;
  const radius=wide?Math.max(137,Math.abs(x),Math.abs(z)):p.bound;
  marker.style.left=(50+x/radius*41)+'%';marker.style.top=(50+z/radius*41)+'%';
  marker.classList.toggle('chosen',i===p.focus);
 }
 projectKites(p);kiteHover(p);syncDrillHUD(p);
 scope.hidden=!active||!!p.ace?.result;
 if(!active)return;
 const {depth,dir,x:left,y:top,scale}=cockpit.spots[p.focus];
 const u=p.arena?.units[p.focus],role=u?.role||0;
 if(scope.dataset.kind!==String(role))scope.dataset.kind=String(role);
 const size=Math.max(56,Math.min(innerHeight*.48,innerWidth*.42,scale*(p.ace?18.5:p.titan?20.1:role===3?24:role===2?16:14.2)));
 const edge=depth<=0||left<size*.45||left>innerWidth-size*.45||top<38||top>innerHeight-40;
 scope.classList.toggle('edge',edge);
 scope.classList.toggle('tight',!!p.ace&&(top-size*.5<136||innerHeight<420));
 scope.style.setProperty('--bearing',dir<0?'180deg':'0deg');
 scope.style.left=Math.max(36,Math.min(innerWidth-36,left))+'px';
 const y=Math.max(68,Math.min(innerHeight-(p.arena?82:62),top));
 scope.style.top=y+'px';
 if(p.ace)scope.style.setProperty('--scope-foot',(y+size*.5)+'px');
 scope.style.width=size+'px';
 if(p.mission&&!p.ace){const u=p.arena.units[p.focus];scope.style.setProperty('--mob-health',100*u.hp/u.cap+'%')}
 const exposed=!p.ace&&role===3&&wardOpen(p,p.focus)>.72;
 scope.classList.toggle('coreOpen',exposed);
 label($('kiteName'),p.ace?rivalName:exposed?'CORE ×2':contactName(p,p.focus));
 const q=(p.site||p.front)&&dronePoint(p,p.focus);
 const cover=p.front?streetSight(p,q):q&&siteTrace(p.site,p.x,p.y+7.6,p.z,q.x,q.y,q.z,.12);
 scope.classList.toggle('obscured',!!cover);
 const wall=cover&&(p.front?cover.box:cover.b);
 let distance=kiteRange(p).toFixed(1)+' m';
 if(wall){
  if(p.front&&(!p.district?.active||!wall.max||wall.hp===wall.max))distance='遮蔽　'+kiteRange(p).toFixed(0)+' m';
  else distance=wall.fall?'崩落中':'遮蔽 '+Math.ceil(wall.hp/wall.max*100)+'%';
 }
 label($('kiteMeters'),distance);
}
function syncDrillHUD(p){
 const a=p.arena,u=a&&p.focus>=0?a.units[p.focus]:null;
 const scope=$('kiteScope'),note=$('killNote'),dt=a?p.time-a.lastKill:99;
 const broken=u&&p.time<u.until;
 const write=(name,s)=>{const el=$(name);if(el.textContent!==s)el.textContent=s};
 syncRivalHUD(p,write);
 if(p.titan){
  $('integrity').hidden=note.hidden=true;scope.classList.remove('broken');
  write('drillScore','ORRERY');return;
 }
 if(p.ace){
  $('integrity').hidden=note.hidden=true;
  scope.classList.toggle('broken',p.ace.breakUntil>p.time);
  write('drillScore','DUEL / 01');return;
 }
 $('integrity').hidden=!u;
 scope.classList.toggle('broken',!!broken);
 write('drillScore',a?'撃破 / '+String(a.kills).padStart(2,'0'):p.sky?'ALT / 4200 M':p.cruise?(p.front?'1200×1200 M':'640×960 M'):'FD / 208 M');
 note.hidden=dt>1.14;
 if(!note.hidden){
  const m=p.mission,rush=m?.rush,b=p.combat.beam;
  const relay=relayTarget(p)>=0;
  const pierce=rush&&b?.contacts?.length>1&&p.time-b.birth<.75;
  const caption=m?.flight&&p.time-m.flight.shock<.89?'連鎖誘爆':pierce?'貫通 ×'+b.contacts.length:relay?'再入力で追撃':m?.chain>1?'連続撃破':'撃破';
  note.classList.toggle('ready',relay);
  write('victim',rush?String(m.chain).padStart(2,'0')+' CHAIN':contactName(p,a.victim));
  write('killType',rush?caption:'撃破');
  note.style.opacity=(rush&&m.chain>1?1:gaitEase(dt/.07))*gaitEase((1.14-dt)/.32);
 }
 if(!u)return;
 const stability=broken?(u.until-p.time)/breakWindow:u.strain/kiteLimit;
 $('integrityHP').style.setProperty('--fill',100*u.hp/(u.cap||kiteHP)+'%');
 $('strain').style.setProperty('--fill',100*stability+'%');
 write('hpValue',String(u.hp));
 write('strainValue',broken?(u.until-p.time).toFixed(1)+'s':Math.floor(100*stability)+'%');
 if(broken){
  $('pulseHit').hidden=false;write('pulseHit','BREAK');
 }
}
