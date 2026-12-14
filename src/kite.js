// KITE telemetry craft. One indexed batch shared by all three hulls.
// No extra image loads. The hull participates in the same reflected view.
function buildKites(horizon,material){
 const paint=0xf45b16,flank=0xf1a348,hull=0x252e39;
 const mat=material(`
 uniform vec3 kiteSpots[3];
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
  float highlight=0.;
  for(int j=0;j<3;j++){
   vec3 spot=kiteSpots[j];
   if(spot.z>.5&&distance(pos.xz+yardOffset,spot.xy)<8.)highlight=1.;
  }
  if(highlight<.5)c=mix(c,vec3(.58,.71,.86)*dot(c,vec3(.32,.55,.13)),.68)*.79;
  if(pulseContact.w>.001)c+=vec3(1.46,.40,.05)*pulseLight(pulseContact,pos,n,.105)*(.5+1.55*rim);
  float fog=1.-exp(-.004*max(0.,length(cameraPosition-pos)-27.));
  gl_FragColor=vec4(mix(c,vec3(.095,.16,.23),fog),1.);
 }`);
 begin();
 // Suspended optical drum with a recessed luminous iris.
 shell(0,0,0,4.46,1.88,3.15,hull,1,.33);
 shell(0,.15,.02,3.44,2.53,2.61,iron,1,.25);
 shell(0,1.18,-.1,2.33,.49,2.32,silver,0,.18);
 shell(0,1.48,.09,.96,.18,1.91,paint);
 for(const [z,r,d,c,k] of [[1.44,1.19,.34,steel,1],[1.69,1.08,.26,ink,1],[1.84,.93,.12,lamp,4],[1.94,.79,.15,black,1],[2.04,.59,.12,red,4],[2.12,.36,.14,0xffdf92,5]])
  bar([0,0,z-d/2],[0,0,z+d/2],r,c,k,24);
 for(const s of [-1,1])local(0,0,0,0,0,0,()=>{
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
  // Split wing with raised outer vanes and a titanium spar.
  beam([1.45,.11,0],[4.62,1.21,-.67],.71,1.29,hull,1);
  beam([2.1,.41,.6],[4.94,1.54,-.24],.42,.62,paint);
  beam([2.35,.18,.77],[4.22,.93,.34],.08,.1,lamp,4);
  loft([paint,flank,paint,paint,hull,paint,paint,paint],[
   [1.02,1.47,2.53,-.94,4.43],[1.49,1.43,2.25,-1,4.55],[2.58,.53,1.53,-1.24,5.11],[2.83,.21,.81,-1.44,5.24]]);
  shell(4.98,2.48,-.45,.26,.19,.17,lamp,4);
  beam([1.48,-.26,-.21],[3.45,-1.65,-1.14],.56,1.4,steel,1);
  beam([2.15,-.45,.35],[3.91,-1.79,-.27],.38,.87,paint);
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
  for(let j=0;j<4;j++)box(1.64,.66-j*.32,-1.54,.81,.13,.14,steel,1);
  beam([1.04,.58,-1.46],[1.45,2.19,-2.15],.21,.51,iron,1);
  box(1.46,2.24,-2.15,.19,.17,.22,lamp,4);
 },s);
 const first=finish('KITE 01',horizon,mat);
 return kiteNames.map((name,id)=>{
  const mesh=id?first.clone():first;
  if(id)horizon.add(mesh);
  mesh.name=name;
  return mesh;
 });
}
function flyKites(p){
 const deck=cockpit.yard;
 for(const [id,hull] of deck.kites.entries()){
  const a=dronePoint(p,id),dx=p.x-a.x,dz=p.z-a.z;
  const t=kiteClock(p,id,p.time),dt=t-p.combat.stops[id];
  const punch=(.39+.84*Math.sin(dt*32))*Math.exp(-dt*13);
  const tap=p.time-p.combat.flash[id],ring=dt===0?0:Math.sin(tap*50)*Math.exp(-tap*29);
  hull.position.set(a.x,a.y,a.z);
  hull.rotation.set(.08*Math.cos(t+id)-punch*.22-ring*.085,Math.atan2(dx,dz),
   a.bank+punch*.22*p.combat.kicks[id]+ring*.05,'YXZ');
  deck.beacons[id].set(a.x,a.z,id===p.focus?1:0);
 }
}
// Use the rendered hull, including the clearance manoeuvre of unselected
// drones. Picking is in CSS pixels regardless of the WebGL render scale.
function projectKites(p){
 cam.updateMatrixWorld();
 const focal=innerHeight*.5*cam.projectionMatrix.elements[5];
 cockpit.spots=cockpit.yard.kites.map((hull,id)=>{
  const a=hull.position,q=V(a.x-p.x,a.y,a.z-p.z).applyMatrix4(cam.matrixWorldInverse);
  const depth=-q.z,dir=q.x<0?-1:1;
  q.applyMatrix4(cam.projectionMatrix);
  const x=depth>0?(1+q.x)*innerWidth/2:innerWidth*(.5+.52*dir);
  const y=depth>0?(1-q.y)*innerHeight/2:innerHeight*.44;
  const scale=focal/Math.max(1,depth);
  const w=Math.min(innerWidth*.22,4.75*scale+15),h=Math.min(innerHeight*.22,2.6*scale+16);
  const visible=depth>1&&x>=0&&x<innerWidth&&y>=0&&y<innerHeight;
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
 for(const a of cockpit.spots){
  const marker=$('pick'+a.id);
  const hover=target===a.id;
  marker.hidden=!a.visible||a.id===p.focus||a.y<58||a.y>innerHeight-25;
  if(marker.hidden)continue;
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
 if(!pad)label($('courseHint'),active?'右クリックで指定・送り　右長押しで解除':'右クリックで指定・最寄り　右ドラッグで視点移動');
 cycle.disabled=!active;
 for(let i=0;i<3;i++){
  const a=kiteAt(i,p.time),marker=$('blip'+i);
  marker.style.left=(50+a.x/fieldLimit*41)+'%';marker.style.top=(50+a.z/fieldLimit*41)+'%';
  marker.classList.toggle('chosen',i===p.focus);
 }
 projectKites(p);kiteHover(p);
 scope.hidden=!active;
 if(!active)return;
 const {depth,dir,x:left,y:top,scale}=cockpit.spots[p.focus];
 const size=Math.max(56,Math.min(innerHeight*.48,innerWidth*.42,scale*14.2));
 const edge=depth<=0||left<size*.45||left>innerWidth-size*.45||top<38||top>innerHeight-40;
 scope.classList.toggle('edge',edge);
 scope.style.setProperty('--bearing',dir<0?'180deg':'0deg');
 scope.style.left=Math.max(36,Math.min(innerWidth-36,left))+'px';
 scope.style.top=Math.max(68,Math.min(innerHeight-62,top))+'px';
 scope.style.width=size+'px';
 label($('kiteName'),kiteNames[p.focus]);
 label($('kiteMeters'),kiteRange(p).toFixed(1)+' m');
}
