// Shared vertex buffers. Only the articulation, finish, scope and hit clocks
// are private. The opponent is parented to the moving world, not the player.
function buildRival(world){
 const u={...uniforms,...scarUniforms(),aceHeat:{value:new T.Vector2()},inRestPose:{value:new T.Matrix4()},guardA:{value:new T.Vector4()},
  guardB:{value:new T.Vector4()},guardPulse:{value:new T.Vector3()}};
 const mat=new T.ShaderMaterial({uniforms:u,defines:{CARMINE:1},vertexShader:metalFinish.vertexShader,
  fragmentShader:metalFinish.fragmentShader,side:T.DoubleSide});
 const root=new T.Group(),body=new T.Group(),head=new T.Group(),kit=makeLoadout(flightKit);
 root.name='AT-12 S / CARMINE';world.add(root);root.add(body,kit.root);body.add(head);
 const pose={},pieces=[],apply=bindAtlas(T,at12Profile(1.16,true));
 for(const ref of [...service.links,...slimSkin.pieces]){
  if(ref.parent===model.skins&&slimSkin.replace(ref.name))continue;
  if(ref.parent===model.root&&slimCoreLink(ref.name))continue;
  const m=new T.Mesh(ref.geometry,mat);m.name=ref.name;m.matrixAutoUpdate=false;
  m.frustumCulled=false;body.add(m);pieces.push(m);
 }
 for(const m of model.head.children)if(m.isMesh)head.add(new T.Mesh(m.geometry,mat));
 head.scale.set(.742,.818,.81);
 kit.root.traverse(m=>{if(m.isMesh)m.material=mat});
 // Local contact shadow follows the moving ankle pair even outside the
 // stationary hangar shadow frustum. No scene copy or shadow atlas per fighter.
 const contact=new T.Mesh(new T.PlaneGeometry(14,8),new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{density:{value:1}},vertexShader:
   'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying vec2 v;uniform float density;void main(){float k=dot(v,v);gl_FragColor=vec4(.002,.007,.016,density*exp(-k*4.5)*(1.-smoothstep(.56,1.,k)));}'
 }));
 contact.rotation.x=-Math.PI/2;contact.position.y=.062;root.add(contact);
 const scatter=makeRivalDebris(root,kit);
 // The briefing prewarms this rig too. It shares the live articulated
 // mesh, with a separate pose so approach effects never touch the AI.
 const guest=rangeState(1,-1,true);
 guest.rig=createBiped(T,at12Profile(1.16,true));guest.scale=guest.rig.profile.scale;
 attachKit(guest);
 function arrivalPose(h,t){
  const e=guest;
  Object.assign(e,{x:h.x,y:h.y,z:h.z,time:t,yaw:h.facing,air:true,arc:'coast',
   v:47*h.drive,vy:-34*h.drive+18*h.recoil,vent:.5+.5*h.drive,streak:h.drive,
   hullBank:h.bank,hullDrive:h.drive,braking:h.recoil,brace:.75*h.recoil,
   coastPose:h.drive,glide:h.drive});
  e.kit.fan=h.drive;
  e.pose=rangePose(e,0,0);
  // Pitch into the dive then show both soles on the reverse burn.
  const c=e.pose.commands;
  c.pitch+=22*h.drive-9*h.recoil;c.nod-=12*h.drive;
  c.lean+=18*h.bank;
  for(const s of [-1,1]){
   c['shoulder'+s]-=29*h.drive+10*h.recoil;
   const leg=e.pose.targets[s];
   leg.lift+=(s===1?.19:.06)*h.recoil;
   leg.step+=s*(.12*h.drive-.10*h.recoil);
  }
  return e;
 }
 function sync(p){
  const a=p.ace,t=p.time,h=p.mission?.approach;
  const e=a?a.unit:arrivalPose(h,t);
  const s=e.cpu?.plan;
  const age=s?.hot>=0?t-s.hot:-1;
  u.aceHeat.value.set(age>=0?gaitEase(age/.25)*(1+.11*Math.sin(age*11)):0,
   age>=0&&age<.68?-2+age*26:-15);
  const burst=!!a&&fullBurst(p)&&a.burst;
  const whole=!burst&&(a?.result!=='win'||t-a.finish<.56);
  body.visible=contact.visible=whole;
  if(!whole)kit.root.visible=false;
  const scattered=scatter(p,burst);
  root.visible=whole||scattered;
  if(!root.visible)return;
  if(!whole){root.position.set(burst.x,0,burst.z);return}
  root.position.set(e.x,0,e.z);
  const f=kitFrame(e);
  body.rotation.y=bodyYaw(e);apply(f,pose,service.axes,{head});
  head.position.add(V(0,.257,.148).applyQuaternion(head.quaternion));
  for(const m of pieces){m.matrix.copy(pose[m.name]);m.matrixWorldNeedsUpdate=true}
  kit.sync(e,f);
  u.inRestPose.value.makeRotationY(-body.rotation.y).multiply(new T.Matrix4().makeTranslation(p.x-e.x,0,p.z-e.z));
  contact.material.uniforms.density.value=.67/(1+e.y*.31);
  contact.scale.setScalar(1+e.y*.024);
  if(a)syncGuard(e,cockpit.motion,u);
  else{u.guardPulse.value.x=0;u.scarCount.value=0;u.breachAge.value=-1}
 }
 return {root,sync};
}
// Dual trails follow the actual path at 60 Hz. Their oldest points stay on
// the deck when the pilot turns or boosts sideways during the warning.
function drawApproach(p,add,fx,light){
 const h=p.mission?.approach;
 if(!h||p.time>h.at+1.24)return;
 const t=p.time-h.at,gain=fx?1:.26;
 const ruby=[5.5,.022,.068],rose=[5.,.28,.16],white=[5.,2.59,1.31];
 const current={x:h.x,y:h.y+8.2,z:h.z};
 const ignite=gaitEase((t+1.30)/.14)*(1-gaitEase((t-.53)/.31));
 const burn=(.54+.65*h.drive+1.55*Math.exp(-12*Math.abs(t)))*ignite*gain;
 const tip=(q,s)=>({x:q.x+s*q.cs*2.38+q.sn*1.6,y:q.y+s*q.bank*2.9,z:q.z-s*q.sn*2.38+q.cs*1.6});
 for(const s of [-1,1]){
  let prev;
  for(const q of h.trail){
   const age=p.time-q.time;
   if(age>.52)continue;
   const end=tip(q,s),power=(1-age/.52)**1.52*gain;
   if(prev){
    add(prev,end,1.72+1.44*age,-.5,ruby,power*.82);
    add(prev,end,.37,-.5,white,power*1.14);
   }
   if(fx){
    const w=3.4+age*10;
    end.out={x:end.x+q.cs*s*w,y:end.y+1.6+age*4,z:end.z-q.sn*s*w};
    if(prev)add(prev.out,end.out,.11,-.5,rose,power*.89);
   }
   prev=end;
  }
  if(prev){
   add(prev,prev,4.3,1,ruby,burn);
   add(prev,prev,1.52,1,white,burn);
  }
 }
 if(h.drive>.02){
  const flare=burn*h.drive;
  add(current,current,13,1,ruby,flare*.57);
  const dx=Math.cos(h.yaw)*15,dz=-Math.sin(h.yaw)*15;
  add({x:h.x-dx,y:current.y,z:h.z-dz},{x:h.x+dx,y:current.y,z:h.z+dz},.17,-.5,rose,flare*.89);
 }
 const c=h.touch;
 if(!c||t<0)return;
 const pulse=Math.exp(-t*6)*gain;
 if(light.w<6*pulse)light.set(c.x-p.x,3.1,c.z-p.z,6*pulse);
 const up={x:c.x,y:c.y+1,z:c.z};
 for(const d of [0,.125]){
  const a=t-d;
  if(a<0||a>.96)continue;
  const r=2+(d?25:39)*(1-Math.exp(-a*4.1));
  add(c,up,r,40+a,d?ruby:rose,1.46*(1-a/.96)**2*gain);
 }
 add(c,c,12+7*t,1,ruby,1.14*pulse);
 add(c,c,4+5*t,1,white,pulse);
 for(let i=0;i<(fx?72:14);i++){
  const seed=37*i+4.4,angle=i*2.39996;
  const age=t-wreckHash(seed)*.13;
  if(age<0||age>.85)continue;
  const v=19+46*wreckHash(seed+1),lift=3+14*wreckHash(seed+4);
  const x=Math.cos(angle),z=Math.sin(angle);
  const at=k=>{
   const r=1.7+v*(1-Math.exp(-2.25*k))/2.25;
   return {x:c.x+x*r,y:.25+k*(lift-20*k),z:c.z+z*r};
  };
  const q=at(age);
  if(q.y>0)add(at(Math.max(0,age-.06)),q,.096,0,i%3?rose:white,1.73*gain*(1-age/.85));
  if(i%3===0&&fx){
   const d=at(age*1.32);d.y=.45+age*2.6;
   add(d,d,2.4+5.4*age,21+angle+age,[.61,.33,.21],.54*(1-age/.85));
  }
 }
}
function drawRival(p,add,fx){
 const a=p.ace,e=a.unit,t=p.time,d=p.duel,w=d.warning,f=e.combat;
 const red=[4.2,.022,.068],amber=[4.6,.65,.08],hot=[5.4,1.13,.71],cool=[.35,.27,.59],gain=fx?1:.5;
 if(a.result==='win'&&t-a.finish>.55)return;
 const plan=e.cpu.plan,heat=plan?.hot>=0?gaitEase((t-plan.hot)/.25):0;
 const c=kitFrame(e),at=aceMuzzle(e),q=cockpitCenter(e);
 if(w){
  const u=gaitSat((t-w.birth)/w.duration),ray=w.kind==='ray',blade=w.kind==='slash';
  const point=blade?flyPoint(e,hiltMount(e,c).tip):at;
  const focus=w.aim||cockpitCenter(p),dx=focus.x-point.x,dz=focus.z-point.z,L=Math.hypot(dx,dz)||1;
  const col=w.cut?cool:blade||w.echo?amber:red;
  const intensity=(.52+.54*u)*(.95+.05*Math.sin(t*35));
  add(point,point,2+u*(ray?5:2),1,col,intensity);
  add(point,point,.6+u,1,hot,intensity*1.25);
  add(point,focus,3.24-u*2,40.4+u,col,.91*gain);
  if(ray||blade){
   // A thin aiming trace locks to the last observed point when a step succeeds.
   if(ray)add(point,focus,.12,-.5,col,.31+.27*u);
   for(let j=0;j<13;j++){
    const r=(t*1.83+j*.217)%1,h=t*4+j*2.4;
    const y=Math.sin(h)*(1-r)*5,x=Math.cos(h)*(1-r)*5;
    const o={x:point.x+x*dz/L,y:point.y+y,z:point.z-x*dx/L};
    add(o,point,.088,0,col,(1-r)*gain*.8);
    add(o,o,.48,1,col,(1-r)*gain);
   }
  }
 }
 const b=a.beam;
 if(b&&t-b.birth<.69){
  const time=t-b.birth,v=1-gaitEase((time-.42)/.27);
  add(b.origin,b.end,2.32*v,-1.8,red,.49*v);
  add(b.origin,b.end,.94*v,-.5,red,1.68*v);
  add(b.origin,b.end,.43*v,-.5,hot,2*v);
  add(b.origin,b.origin,5,1,red,v);
  for(const lag of [0,.16,.31]){
   const pulse=(time-lag)/.31;
   if(pulse>=0&&pulse<1)add(b.origin,b.end,1+7*pulse,40+pulse,amber,gain*(1-pulse)*1.1);
  }
 }
 // The angled blade follows the real world-space stroke even after
 // CARMINE has pivoted away. No connecting lines between separate swings.
 if(plan){
  for(let n=2;n<f.ribbon.length;n+=2){
   const h=f.ribbon[n],prev=f.ribbon[n-2],age=t-h.t;
   if(h.id!==prev.id||age>.18)continue;
   const k=(1-age/.18)**2*h.intensity*gain;
   add(prev.tip,h.tip,.19+age*2,-.5,heat?amber:red,1.6*k);
   add(h.base,h.tip,.28,-.5,red,.47*k);
  }
 }
 const sw=f.ribbon.at(-1);
 if(f.blade&&sw){
  add(sw.base,sw.tip,1.41,-.5,red,.94*sw.intensity);
  add(sw.base,sw.tip,.43,-.5,hot,2.6*sw.intensity);
  add(sw.tip,sw.tip,2.55,1,red,sw.intensity);
 }
 // Readable red thruster pairs, with independent fixed-tick afterimages.
 if(heat&&a.result!=='win'){
  const flare=Math.exp(-5*Math.max(0,t-plan.hot-.19));
  for(const side of [-1,1])for(const lane of [0,1,2]){
   const mount=wingMount(e,side,c,lane);
   const end=flyPoint(e,mount.tip),start=flyPoint(e,mount.pos);
   add(start,end,.129,-.5,amber,heat*(.65+flare*1.74));
   add(end,end,.92+1.1*flare,1,hot,heat*(.61+flare)*gain);
  }
  if(fx)for(let j=1;j<plan.wakes.length;j++){
   const h=plan.wakes[j],k=(1-(t-h.birth)/.245)**2*h.strength;
   for(let n=0;n<2;n++)add(plan.wakes[j-1].tips[n],h.tips[n],.28*k+.035,-.5,amber,1.2*k);
  }
 }
 const level=.06+e.vent*.7+e.streak*.56;
 for(const side of [-1,1]){
  const origin=flyPoint(e,V(side*1.59,9.8+e.rig.profile.dy,-1.79).applyMatrix4(c.transforms.waist));
  const exhaust={x:origin.x-e.vx*.117,y:origin.y-1.18-2*level-e.vy*.084,z:origin.z-e.vz*.117};
  if(heat){
   const tail={x:origin.x-e.vx*.192,y:origin.y-2-3*level-e.vy*.16,z:origin.z-e.vz*.192};
   add(origin,tail,.81,-.5,red,level*heat*gain);
   add(origin,exhaust,.31,-.5,hot,level*heat*2.3);
   add(origin,origin,1.98,1,amber,level*.78*heat);
  }
  add(origin,exhaust,.64,-.5,red,level*1.43);
  add(origin,origin,1.66,1,amber,level*1.31);
 }
 for(const h of e.history){
  const age=t-h.birth;
  if(age>.33)continue;
  const k=(1-age/.33)**2*gain;
  const x={x:h.x,y:h.h+.38,z:h.z},y={x:x.x,y:x.y+age*4,z:x.z};
  add(x,y,1.54+age*4,-.5,red,.36*k);
  add(x,x,1.84+age*5,1,amber,.29*k);
 }
 if(a.result==='win')add(q,q,2+11*(t-a.finish),1,amber,gain*(t-a.finish)*1.9);
}
const rivalStage={
 cross:'上昇旋回',pursuit:'急接近',peel:'離脱',dive:'急降下',cool:'EN回復',orbit:'旋回',evade:'ステップ',boost:'ブースト',float:'フワステ',coast:'慣性跳躍',
 close:'接近',withdraw:'後退',broken:'SH BREAK',recover:'反撃の隙',salvo:'連弾',
 slash:'斬撃準備',strike:'突進斬り',ray:'収束中',down:'停止',victory:'戦闘終了'
};
function syncRivalHUD(p,label){
 const a=p.ace,bar=$('aceHud'),end=$('aceEnd');
 $('cockpit').classList.toggle('ace',!!a||!!p.mission);
 bar.hidden=!a;end.hidden=!!p.mission||!a?.result||p.time-a.finish<rivalResultDelay(p);
 if(!a)return;
 const e=a.unit,d=e.duel;
 for(const [name,val,cap] of [['aceSH',d.shield,screenCap],['aceHP',d.hp,hullCap],['aceEN',e.fuel*100,100]]){
  const row=$(name),text=String(Math.ceil(val-1e-8)),v=row.lastElementChild;
  if(v.textContent!==text)v.textContent=text;
  row.style.setProperty('--level',String(val/cap));
 }
 const opening=rivalOpening(p);
 bar.classList.toggle('opening',opening);
 const plan=e.cpu.plan,hot=plan?.hot>=0;
 bar.classList.toggle('overdrive',hot);
 label('aceCall',hot?'CARMINE  II':plan?'CARMINE':'CARMINE  旧');
 const state=p.duel.warning?.echo?'第二波':a.beam&&p.time-a.beam.birth<.47?'照射':
  hot&&p.time-plan.hot<.69&&!p.duel.warning&&!opening&&!a.result?'限界駆動':rivalStage[a.stage];
 label('aceState',state);
 if(!end.hidden){
  const loss=a.result==='loss';
  label('aceAgain',pilotPad.name?'再戦　 ×':'再戦　 R');
  end.classList.toggle('loss',loss);
  label('aceVerdict',loss?'DEFEAT':'VICTORY');
  label('aceRecap',a.finish.toFixed(1)+' 秒　／　誘導切断 '+p.duel.cutCount+'　／　残り HP '+Math.ceil(p.duel.hp));
 }
}
