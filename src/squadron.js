// Three airframes share the deck's lighting and reflection pass. The live
// and detached geometry views below all refer to the same vertex buffers.
function wingSection(source,start,end){
 const g=new T.BufferGeometry();
 for(const [key,attr] of Object.entries(source.attributes))g.setAttribute(key,attr);
 g.setIndex(source.index);g.setDrawRange(start,end-start);
 g.boundingSphere=source.boundingSphere.clone();return g;
}
function wingFrames(source,cuts,material){
 const bank=[{source,cuts,live:source,parts:[]}];
 for(const [i,draw] of [swiftFrame,irisFrame,wardenFrame].entries()){
  const stops=[0],parts=[];
  function split(act=0){
   stops.push(geo.i.length);parts.push(act);
  }
  begin();draw(split);
  const mesh=finish(wingRoles[i+1],new T.Group(),material);
  const g=mesh.geometry,first=parts.findIndex(Boolean);
  const live=first<0?g:wingSection(g,0,stops[first]);
  const links=parts.flatMap((part,j)=>part?[{part,g:wingSection(g,stops[j],stops[j+1])}]:[]);
  bank.push({source:g,cuts:stops,live,parts,links});
 }
 return bank;
}
// A crimson, knife-edged profile and a low transverse slit. The dark underside
// and pale leading edges remain visible while the craft rolls into a pass.
function swiftFrame(split){
 const wine=0x981333,scarlet=0xff2139,hot=0xff3961;
 loft([wine,iron,steel,ink,ink,iron,wine,red],[[-1.3,.56,1.8,.65],[-.48,4.23,4.8,.52],[.49,3.45,4.32,.44],[1.15,1.25,2.7,-.25]]);
 shell(0,-.05,2.63,2.14,.64,.51,ink,1);
 box(0,.01,2.92,1.95,.21,.12,hot,5);
 box(0,.01,2.99,.59,.12,.11,white,5);
 split();
 both(()=>{
  beam([.66,.08,1.4],[5.83,1.34,-2.5],.47,.96,iron);
  loft([scarlet,white2,wine,iron,black,iron,wine,wine],[
   [-.68,1.26,2.13,1.6,1.47],[.01,3.17,4.31,.17,2.37],[1.18,2.15,2.87,-2.11,5.15],[1.53,.16,1.43,-3.8,6.43]]);
  beam([1.83,-.28,2.04],[6.25,1.44,-3.08],.14,.24,hot,4);
  beam([3.5,.73,-.56],[6.3,1.56,-2.58],.22,.31,white);
  beam([1.74,-.3,.52],[4.08,-1.73,-1.92],.35,.73,scarlet);
  for(let j=0;j<3;j++)box(2.12+j*.27,.34+j*.115,1.66-j*.24,.17,.1,.18,white,3);
  split();
  bar([1.86,0,1.42],[1.86,0,-1.94],.77,black,1,10,.94);
  bar([1.86,0,-1.88],[1.86,0,-2.24],.83,steel,2);
  bar([1.86,0,-2.24],[1.86,0,-2.41],.68,hot,4);
  bar([1.86,0,-2.4],[1.86,0,-4.65],.4,hot,6,8,.02);
  beam([1.7,.4,.1],[2.31,1.67,-2.31],.22,.65,scarlet);
  split();
 });
}
function irisFrame(split){
 const violet=0x673ebe,lilac=0xc3a3ff,uv=0xb348ff;
 shell(0,0,-.15,3.55,3.67,2.18,iron,1,.35);
 for(const [z,r,c,k] of [[.82,1.88,white2,0],[1.07,1.68,black,1],[1.26,1.43,uv,4],[1.44,1.22,ink,1],[1.62,.73,lilac,4],[1.82,.38,white,5]])
  bar([0,0,z-.33],[0,0,z],r,c,k,16);
 for(let j=0;j<12;j++)local(0,0,0,0,0,j*tau/12,()=>box(0,1.91,1.05,.66,.21,.4,j%3===0?lilac:violet,j%3===0?3:0));
 split();
 both(()=>{
  beam([.83,.48,-.24],[3.56,.26,-.64],.33,.81,steel);
  loft([violet,ink,white,white2,iron,iron,ink,violet],[
   [-.7,.85,1.67,0,2.51],[.91,1.76,3.17,-.22,2.58],[2.56,1.3,2.34,-.39,2.9],[6.19,.24,.66,-1.82,3.81]]);
  beam([2.14,.14,1.38],[3.65,5.99,-1.37],.18,.13,uv,4);
  beam([2.62,1.9,-.06],[1.54,4.15,-1.04],.28,.59,white);
  for(let j=0;j<3;j++)box(2.86,.17+j*.42,1.43-j*.11,.42,.115,.16,lilac,4);
  split();
  loft([white2,iron,violet,black,iron,black,steel,ink],[
   [-5.23,.19,.66,-.53,1.18],[-2.21,.99,2.2,.01,2.01],[-.85,1.48,2.39,.01,2.44]]);
  beam([2.57,-.94,1.26],[1.21,-5.13,-.02],.14,.19,uv,4);
  tube(2.02,-2.37,0,.41,1.01,uv,4,8,.27);
  split();
 });
}
// Broad command carrier. Articulated shoulder shrouds open around a counter-
// rotating impeller. Two rows of radiators and bright runners frame the core.
function wardenFrame(split){
 const bone=0xf5edd8,pearl=0xb9c7d1,amber=0xffa117,signal=0xff5e0f,dark=0x1b2534;
 loft([iron,dark,steel,ink,black,ink,dark,steel],[
  [-3.62,3.29,2.38,-.84],[-2.4,6.18,5.2,-.41],[-.24,8.74,5.69,0],
  [2.17,7.5,5.06,-.27],[3.16,4.46,3.13,-.47]]);
 shell(0,2.9,.65,4.58,.94,3.86,bone,0,.26);
 shell(0,3.44,.39,2.86,.44,2.54,iron,1,.1);
 box(0,3.47,1.73,1.86,.22,.24,amber,4);
 split();
 for(const [z,r,c,k] of [[2.54,2.99,black,1],[2.88,2.83,steel,2],[3.04,2.57,ink,1],[3.26,1.99,ochre,1],[3.47,1.78,signal,4],[3.62,1.55,black,1],[3.81,1.14,amber,4],[3.93,.76,white,5]])
  bar([0,0,z-.55],[0,0,z],r,c,k,32);
 split();
 both(()=>{
  shell(4.23,.04,-.45,4.14,3.17,4.8,dark,1,.28);
  beam([1.44,2.35,.92],[7.36,.48,.56],.73,1.81,pearl,0);
  for(const y of [-.88,.55]){
   bar([2.96,y,1.43],[7,y+.6,1.45],.34,steel,2,10);
   bar([5.16,y+.33,1.45],[7.12,y+.62,1.41],.42,ink,1,10);
  }
  split();
  // Trussed upper aerial and counterweight.
  beam([2.25,2.55,-.76],[5.56,4.18,-3.11],.82,1.53,iron);
  beam([4.25,3.22,-2.13],[7.6,5.36,-4.86],.56,1.22,bone,0);
  beam([4.67,3.89,-1.79],[7.81,5.39,-4.67],.11,.21,amber,3);
  beam([3.07,2.1,-.21],[3.69,5.23,-1.42],.26,.55,dark);
  box(3.67,5.12,-1.41,.26,.45,.26,signal,4);
  split();
  local(4.61,-1.16,-.6,.16,.0,.18,()=>{
   for(const [y,rad,size,c,k] of [[0,1.56,2.7,iron,1],[-.64,1.67,.56,bone,0],[-1.24,1.41,.61,black,1],[-1.54,1.29,.27,ochre,2],[-1.87,1.17,.39,steel,1],[-2.11,1.02,.1,amber,4]])
    tube(0,y,0,rad,size,c,k,16);
   tube(0,-2.49,0,.72,.67,amber,5,12,.85);
   tube(0,-3.58,0,.12,1.81,signal,6,12,.57);
  });
  beam([1.23,-1.73,1.8],[2.76,-3.97,1.23],.8,1.3,bone,0);
  split();
 });
 // Rotor is its own rigid section, including the eight index lights.
 for(let k=0;k<16;k++)local(0,0,0,0,0,k*tau/16,()=>{
  local(0,2.37,3.19,0,0,.29,()=>{
   shell(0,0,0,.66,.73,.43,k%4===0?bone:iron,1,.12);
   box(0,.01,.234,.33,.53,.08,k%2?gold:amber,k%2?0:4);
  });
 });
 split(7);
 both(sign=>{
  loft([bone,pearl,bone,steel,ink,dark,iron,white2],[
   [-.95,3.8,4.43,.96,5.87],[.18,5.91,5.13,.62,6.44],[2.48,4.48,4.67,.12,6.28],[3.92,2.14,3.19,-.67,5.43]]);
  shell(6.31,.65,3.06,4.55,1.88,.74,iron,1,.19);
  shell(6.38,.62,3.51,4.19,1.45,.29,black,1);
  for(let j=0;j<6;j++){
   const x=4.8+j*.625;
   beam([x,.15,3.7],[x+.21,1.12,3.7],.32,.12,steel,1);
   beam([x,.28,3.79],[x+.18,.98,3.79],.106,.12,j===5?white:amber,4);
  }
  beam([4.46,2.5,2.51],[7.64,1.78,2.82],.36,.31,ochre,0);
  for(let j=0;j<3;j++)box(7.07-j*.34,2.32+j*.082,2.37,.16,.59,.17,dark);
  shell(8.65,.62,.18,.89,2.66,3.57,ink,1,.18);
  box(9.12,.62,.56,.16,.25,2.6,amber,3);
  split(sign);
  loft([pearl,iron,bone,white,ink,dark,steel,white],[
   [-4.58,.71,1.4,1.82,6.62],[-2.26,2.39,3.35,1.6,6.26],[-1.13,3.65,3.36,1.34,6.05],[-.99,3.85,3.68,1.12,6.21]]);
  beam([5.02,-1.28,3.25],[6.58,-4.46,2.52],.24,.21,amber,4);
  beam([7.55,-1.46,2.58],[8.45,-3.26,.25],.53,.99,iron);
  split(2*sign);
  // Inner shutters leave the glowing slit visible when closed.
  loft([dark,steel,pearl,ink,iron,iron,bone,bone],[
   [-2.71,.71,1.03,3.49,1.73],[-1.8,1.69,1.68,3.58,1.91],
   [.4,2.1,1.74,3.43,1.71],[1.96,1.56,1.44,3.48,2.03],[2.71,.81,1.14,3.16,1.72]]);
  beam([1.28,-1.98,4.39],[1.01,1.73,4.35],.17,.21,amber,4);
  for(let j=-1;j<=1;j++)box(2.11,j*.38,4.35,.64,.11,.12,ink,1);
  split(3*sign);
 });
}
function wingPose(obj,code,open,spin){
 const axis=Math.abs(code),s=Math.sign(code);
 obj.rotation.set(0,0,axis===7?spin:s*open*(axis===1?.16:axis===2?-.19:.28));
 obj.position.set(s*open*(axis===1?1.89:axis===2?2.41:2.15),
  axis===7?0:open*(axis===1?-.48:axis===2?.45:-.5),axis===7?0:-.36*open);
 if(axis===7)obj.position.setScalar(0);
 return obj;
}
function fitWing(hull,frames,p,id,u){
 const role=u?.role||0,frame=frames[role];
 if(hull.geometry!==frame.live){
  hull.geometry=frame.live;
  for(const part of hull.children)part.visible=role===3;
  if(role===3&&!hull.children.length)for(const link of frame.links){
   const part=new T.Mesh(link.g,hull.material);part.userData.code=link.part;hull.add(part);
  }
 }
 if(role===3){
  const t=u.dead?.birth??p.time,open=u.dead?.open??wardOpen(p,id);
  for(const part of hull.children)wingPose(part,part.userData.code,open,t*1.83);
 }
}

// The links sit in the same depth-tested HDR pass as the player's shots.
// Their collapsed segments travel in world space after the command hull breaks.
function drawWingFX(p,add,amount){
 const f=p.mission.flight,t=p.time,w=p.duel.warning,units=p.arena.units;
 const hot=[4.7,.06,.25],violet=[2.35,.42,4.9],warm=[4.54,1.68,.19],cold=[.18,2.14,3.88];
 const blend=(a,b,k)=>({x:a.x+(b.x-a.x)*k,y:a.y+(b.y-a.y)*k,z:a.z+(b.z-a.z)*k});
 for(let i=0;i<units.length;i++){
  const u=units[i];
  if(u.dead)continue;
  if(u.link>=0){
   const id=u.link;
   if(p.focus!==id&&p.focus!==i&&w?.id!==id)continue;
   const a=dronePoint(p,id),b=dronePoint(p,i),v=(t*.72+i*.23)%1;
   const at=k=>{const c=blend(a,b,k);c.y+=2.5*Math.sin(Math.PI*k);return c};
   let last=a;
   for(let j=1;j<=6;j++){
    const q=at(j/6);add(last,q,.052,-.5,warm,.48*amount);last=q;
   }
   add(at(v),at(Math.max(0,v-.095)),.13,0,warm,.61*amount);
  }
  if(u.role===3&&p.focus===i){
   const open=wardOpen(p,i);
   if(open>0){
    const a=dronePoint(p,i),s=3.98/Math.max(1,Math.hypot(a.x-p.x,a.z-p.z));
    const q={x:a.x+(p.x-a.x)*s,z:a.z+(p.z-a.z)*s,y:a.y};
    add(q,q,3.77+Math.cos(t*14)*.52,1,warm,open*.59*amount);
    add(q,q,3.16,2+t*2,warm,open*.52*amount);
   }
  }
 }
 for(const e of f.packets){
  const v=gaitSat((t-e.birth)/e.travel),fade=e.end?1-gaitSat((t-e.end)/.37):1;
  const at=k=>{const c=blend(e.from,e.to,k);c.y+=5.4*Math.sin(Math.PI*k);return c};
  for(let j=1;j<=10;j++){
   const a=at(v*(j-1)/10),b=at(v*j/10);
   add(a,b,.16+.14*j/10,-.5,warm,1.03*fade);
   add(a,b,.91,-.5,warm,.19*fade*amount);
  }
  const a=at(v);
  add(a,a,3.64,1,warm,fade);
  add(a,a,1.38,1,cold,fade);
 }
 if(w?.role){
  const q=dronePoint(p,w.id),v=gaitSat((t-w.birth)/w.duration),a=w.aim||cockpitCenter(p);
  const dx=a.x-q.x,dz=a.z-q.z,len=Math.hypot(dx,dz)||1;
  const col=w.cut?cold:w.role===1?hot:w.role===2?violet:warm;
  if(w.role===3){
   for(const side of [-1,1,-.5,.5]){
    const unit={x:q.x+dz/len*side*7.6+dx/len*3.2,y:q.y+(Math.abs(side)===1?1.1:-1.5),z:q.z-dx/len*side*7.6+dz/len*3.2};
    add(unit,unit,3+2*v,1,col,.83*v*amount);
    add(unit,unit,1.58-v,3+v*9,col,.8*amount);
   }
  }else{
   const span=3.64*(1-v)**2;
   let end=a;
   if(w.role===2&&p.site){
    const cover=siteTrace(p.site,q.x,q.y,q.z,a.x,a.y,a.z,.35);
    if(cover)end=cover;
   }
   for(const s of [-1,1]){
    const offset=s*span;
    const o={x:q.x+dz/len*offset,y:q.y+offset,z:q.z-dx/len*offset};
    if(w.role===2){
     add(o,end,.069+.039*v,-.5,col,(.39+.34*v)*amount);
     const n=(t*1.54)%1;
     add(blend(o,end,n*.94),blend(o,end,n*.94+.048),.172,0,col,.7*amount);
    }else{
     const b=blend(o,end,.65);
     add(o,b,.082,-.5,col,.52*amount);
    }
   }
   add(q,q,2.75+v*3.7,1,col,.78*amount);
   add(q,q,5.96-3.52*v,3+v*10,col,.78*amount);
  }
 }
 for(const r of f.rays){
  const u=gaitSat((t-r.birth)/.37),fade=(1-u)**2;
  add(r.from,r.to,.65*fade+.06,-.5,violet,1.48*fade);
  add(r.from,r.to,2.04*fade,-.5,violet,.38*fade*amount);
  add(r.to,r.to,3.61+6*u,2+8*u,violet,fade);
 }
}

// Briefing-only identification pass. It shares the flight meshes and lighting.
// No combatant, timer, player input or random seed advances while inspecting.
const identification=[
 ['汎用機','橙の翼で編隊を組む主力機。','連動射撃でまとめて数を減らそう。','ペア射撃','69'],
 ['高速強襲機','赤い後退翼が目印。低空から一気に横切る。','突入する直前に横ステップでかわそう。','低空突入','16'],
 ['高空狙撃機','縦長のフィンを展開し、紫の光を一点に絞る。','ステップで照準を外すか、塔を盾にしよう。','精密照射','07'],
 ['中型指揮機','白い装甲が開いたら攻撃のチャンス。','コア開放中はダメージ２倍。撃破で護衛が最大４機まで誘爆する。','四連斉射','04']
];
const scanOrder=[3,1,2,0];
function identifyWing(action){
 const p=lab.pilot,m=p?.mission;
 if(!m?.brief||!m.flight)return;
 if(action==='intel'&&m.scan)m.scan=null;
 else{
  const old=m.scan?.page||0;
  const page=action==='intel'?0:action==='scanNext'?(old+1)%4:action==='scanPrev'?(old+3)%4:Number(action.slice(-1));
  m.scan={page,t:0,angle:-.46};
 }
 pilotFrame();dirty=true;
}
function drawIdentification(p,dt=0){
 const deck=cockpit.yard,v=p.mission?.scan;
 if(!v||!p.mission.brief){
  if(deck.study)deck.study.visible=false;
  return;
 }
 const role=scanOrder[v.page],base=deck.kites[0],shot=deck.study??=new T.Mesh(deck.kites.frames[0].live,base.userData.sight.opaque);
 if(!shot.parent){shot.name='Flight recognition';deck.horizon.add(shot)}
 v.t+=dt;
 const t=v.t,reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const yaw=v.angle-.245+(v.manual||reduced?0:.57*Math.sin(t*.67));
 const open=reduced?1:gaitEase((Math.cos(1.27*t-2.13)+.13)*1.7);
 const spin=t*1.54+.55*open;
 fitWing(shot,deck.kites.frames,p,0,{role,dead:{open,birth:spin/1.83}});
 const height=[6.7,5.8,10.5,8.72][role];
 const center=V(-134,height+(reduced?0:.28*Math.sin(t*1.84)),225);
 shot.position.copy(center);shot.visible=true;
 shot.rotation.set(role===1?-.14:.025,yaw,role===1?.16:role===2?-.041:-.025,'YXZ');
 const lights=deck.studyLights??=Array.from({length:kiteLights},()=>V());
 for(let j=0;j<kiteLights;j++){
  lights[j].set(center.x,center.z,j===0?2:-1);
  uniforms.kiteSpots.value[j]=lights[j];
 }
 center.x-=p.x;center.z-=p.z;
 const tall=cam.aspect<1.02,span=[11.8,13,9.6,22.7][role];
 const width=Math.max(span/(tall?.78:.465),cam.aspect*[10.8,10.3,18.6,20.6][role]/(tall?.43:.87));
 cam.fov=29;
 const distance=width/(2*cam.aspect*Math.tan(cam.fov*Math.PI/360));
 const angle=[.12,.3,-.065,.095][role];
 cam.position.copy(center).add(V(0,Math.sin(angle)*distance,Math.cos(angle)*distance).applyAxisAngle(V(0,1,0),-.245));
 cam.lookAt(center);cam.translateX(tall?0:-width*.19);
 if(tall)cam.translateY(-width/cam.aspect*.181);
 cam.updateProjectionMatrix();cam.updateMatrixWorld();
 dirty=true;
}
function initWingTurn(){
 const area=$('intelTurn');
 area.onpointerdown=e=>{
  const v=lab.pilot?.mission?.scan;if(!v)return;
  if(!v.manual&&!matchMedia('(prefers-reduced-motion: reduce)').matches)v.angle+=.57*Math.sin(v.t*.67);
  v.manual=true;v.drag=e.pointerId;v.x=e.clientX;area.setPointerCapture(e.pointerId);
 };
 area.onpointermove=e=>{
  const v=lab.pilot?.mission?.scan;
  if(v?.drag!==e.pointerId)return;
  v.angle+=(e.clientX-v.x)*6.28/area.clientWidth;v.x=e.clientX;
  drawIdentification(lab.pilot);
 };
 area.onlostpointercapture=()=>{const v=lab.pilot?.mission?.scan;if(v)v.drag=null};
}
