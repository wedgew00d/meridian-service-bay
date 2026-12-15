// Shared vertex buffers. Only the articulation, finish, scope and hit clocks
// are private. The opponent is parented to the moving world, not the player.
function buildRival(world){
 const u={...uniforms,...scarUniforms(),inRestPose:{value:new T.Matrix4()},guardA:{value:new T.Vector4()},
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
 function sync(p){
  const a=p.ace,e=a.unit,t=p.time;
  const burst=fullBurst(p)&&a.burst;
  const whole=!burst&&(a.result!=='win'||t-a.finish<.56);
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
  syncGuard(e,cockpit.motion,u);
 }
 return {root,sync};
}
function drawRival(p,add,fx){
 const a=p.ace,e=a.unit,t=p.time,d=p.duel,w=d.warning,f=e.combat;
 const red=[4.2,.022,.068],amber=[4.6,.65,.08],hot=[5.4,1.13,.71],cool=[.35,.27,.59],gain=fx?1:.5;
 if(a.result==='win'&&t-a.finish>.55)return;
 const c=kitFrame(e),at=aceMuzzle(e),q=cockpitCenter(e);
 if(w){
  const u=gaitSat((t-w.birth)/w.duration),ray=w.kind==='ray',blade=w.kind==='slash';
  const point=blade?flyPoint(e,hiltMount(e,c).tip):at;
  const focus=w.aim||cockpitCenter(p),dx=focus.x-point.x,dz=focus.z-point.z,L=Math.hypot(dx,dz)||1;
  const col=w.cut?cool:blade?amber:red;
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
 const sw=f.ribbon.at(-1);
 if(f.blade&&sw){
  add(sw.base,sw.tip,1.41,-.5,red,.94*sw.intensity);
  add(sw.base,sw.tip,.43,-.5,hot,2.6*sw.intensity);
  add(sw.tip,sw.tip,2.55,1,red,sw.intensity);
 }
 // Readable red thruster pairs, with independent fixed-tick afterimages.
 const level=.06+e.vent*.7+e.streak*.56;
 for(const side of [-1,1]){
  const origin=flyPoint(e,V(side*1.59,9.8+e.rig.profile.dy,-1.79).applyMatrix4(c.transforms.waist));
  const exhaust={x:origin.x-e.vx*.117,y:origin.y-1.18-2*level-e.vy*.084,z:origin.z-e.vz*.117};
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
 orbit:'旋回',evade:'ステップ',boost:'ブースト',float:'フワステ',coast:'慣性跳躍',
 close:'接近',withdraw:'後退',broken:'SH BREAK',recover:'反撃の隙',salvo:'連弾',
 slash:'斬撃準備',strike:'突進斬り',ray:'収束中',down:'停止',victory:'戦闘終了'
};
function syncRivalHUD(p,label){
 const a=p.ace,bar=$('aceHud'),end=$('aceEnd');
 $('cockpit').classList.toggle('ace',!!a);
 bar.hidden=!a;end.hidden=!a?.result||p.time-a.finish<rivalResultDelay(p);
 if(!a)return;
 const e=a.unit,d=e.duel;
 for(const [name,val,cap] of [['aceSH',d.shield,screenCap],['aceHP',d.hp,hullCap],['aceEN',e.fuel*100,100]]){
  const row=$(name),text=String(Math.ceil(val-1e-8)),v=row.lastElementChild;
  if(v.textContent!==text)v.textContent=text;
  row.style.setProperty('--level',String(val/cap));
 }
 const opening=rivalOpening(p);
 bar.classList.toggle('opening',opening);
 const state=a.beam&&p.time-a.beam.birth<.47?'照射':rivalStage[a.stage];
 label('aceState',state);
 if(!end.hidden){
  const loss=a.result==='loss';
  label('aceAgain',pilotPad.name?'再戦　 ×':'再戦　 R');
  end.classList.toggle('loss',loss);
  label('aceVerdict',loss?'DEFEAT':'VICTORY');
  label('aceRecap',a.finish.toFixed(1)+' 秒　／　誘導切断 '+p.duel.cutCount+'　／　残り HP '+Math.ceil(p.duel.hp));
 }
}
