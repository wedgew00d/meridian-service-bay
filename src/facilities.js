// Each rigid section has the same geometry before and after impact. Instance
// data packs the current heat, surface damage and separation into three floats.
function buildFacilities(parent,material){
 const group=new T.Group();group.name='SKYWAY / service lane';parent.add(group);
 const metal=material(dawnLight+`
 uniform float siteEye;
 varying vec3 state;
 varying vec3 stock;
 void main(){
  vec3 n=normalize(nrm),v=normalize(cameraPosition-pos);
  vec3 p=pos+vec3(yardOffset.x,0.,yardOffset.y);
  // No camera dolly. Per-fragment coverage fades only the strip between the
  // chase eye and the suit. Keep occluding scenery solid in the reflection.
  if(cameraPosition.y>0.){
   vec3 path=vec3(0.,siteEye,0.)-cameraPosition;
   float span=dot(pos-cameraPosition,path)/max(.01,dot(path,path));
   float offset=length(pos-cameraPosition-path*span);
   float veil=(1.-smoothstep(.77,1.03,span))*(1.-smoothstep(4.6,8.2,offset))*(1.-state.z);
   float clearance=smoothstep(1.5,5.4,length(pos-cameraPosition));
   float alpha=clearance*(1.-.95*veil);
   if(alpha<.999&&alpha<fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))))discard;
  }
  vec2 st=stock.xy+stock.z*vec2(.81,.45);
  float grit=cloud(st*.83),speck=hash(floor(st*18.));
  float rim=min(min(uvp.x,1.-uvp.x),min(uvp.y,1.-uvp.y));
  float scuff=(1.-smoothstep(.003,.043,rim))*(.4+.6*grit);
  float scrape=smoothstep(.42,.69,cloud(st*vec2(2.8,.09)))*.19;
  float sun=sat(dot(n,normalize(vec3(.38,.63,-.78))));
  float ao=mix(.38,1.,smoothstep(0.,3.2,pos.y));
  float fres=pow(1.-sat(dot(n,v)),3.);
  vec3 coat=mix(base,vec3(.24,.279,.32),scuff*.79+scrape);
  if(code>9.5){
   // Black diagonal paint cut through the orange impact plates.
   float stripe=fract((stock.x+.62*stock.y)*.84);
   float band=smoothstep(.03,.085,stripe)*(1.-smoothstep(.47,.53,stripe));
   coat=mix(coat,vec3(.015,.018,.023),band*.95);
  }
  vec3 c=coat*(vec3(.44,.59,.85)*(.71+.31*n.y)+vec3(1.36,.91,.55)*sun);
  c*=ao*(.75+.39*grit+.12*speck);
  c+=vec3(.21,.31,.4)*fres+vec3(1.62,1.02,.53)*pow(sat(dot(reflect(-v,n),dawnDir)),44.);
  c+=vec3(.19,.68,1.25)*pulseLight(pulseContact,pos,n,.064);
  c*=1.-state.y*.55*smoothstep(.28,.64,grit);
  if(code>2.5&&code<9.5){
   float pulse=code<6.?1.:.58+1.37*pow(.5+.5*sin(tm*8.+p.x*.12),6.);
   c=mix(base,vec3(1.,.165,.012),smoothstep(.27,.88,state.y))*pulse*3.25;
   c*=max(.027,1.-state.z);
  }
  c+=vec3(1.84,.31,.03)*state.x*(.09+scuff*.85+speck*.11);
  float fade=1.-exp(-max(0.,length(pos-cameraPosition)-29.)*.0038);
  c=mix(c,morningMist(-v),min(.88,fade));
  gl_FragColor=vec4(c,1.);
 }`);
 metal.vertexShader=('varying vec3 state; varying vec3 stock;\n'+vertex)
   .replaceAll('modelMatrix','(modelMatrix*instanceMatrix)')
   .replace('base=tint;','state=instanceColor;stock=position;base=tint;');
 uniforms.siteEye={value:6};
 const parts=[],tmp=new T.Group(),scratch=new T.Object3D(),bounds=new T.Matrix3(),tint=new T.Color();
 const count=serviceYard().blocks.length;
 function batch(g,m,capacity,name){
  const mesh=new T.InstancedMesh(g,m,capacity);
  mesh.setColorAt(0,new T.Color(0,0,0));mesh.name='SKYWAY / '+name;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled=false;mesh.count=0;mesh.visible=false;group.add(mesh);return mesh;
 }
 function make(name,tower,slots,draw){
  begin();draw();
  const source=finish(name,tmp,metal),geom=source.geometry;
  tmp.remove(source);
  geom.computeBoundingBox();
  const size=geom.boundingBox.getSize(V()).multiplyScalar(.5);
  parts.push({tower,slots,size,mesh:batch(geom,metal,count*slots.length,name)});
 }
 const safety=0xff6714,pearl=0xc9d2d2,navy=0x263845,stripe=0xffad29;
 const pair=[-1,1],faces=[0,1,2,3],ribs=[-1.5,-.5,.5,1.5];
 // Hydraulic catch fence. Four ribbed leaves detach between two anchor shoes.
 make('impact leaf',false,ribs.map(x=>[x*2.69,1.91,0,0]),()=>{
  shell(0,0,0,2.64,2.68,1.1,navy,1,.13);
  shell(0,.04,0,2.47,2.27,1.34,safety,0,.105);
  for(const s of pair){
   box(0,-.21,s*.695,2.38,1.1,.084,stripe,10);
   box(0,.73,s*.7,1.86,.26,.094,black);
   box(0,.73,s*.76,1.53,.082,.056,lamp,4);
   for(const u of pair){
    box(u*1.16,.03,s*.74,.086,2.09,.096,steel,2);
    box(u*.86,-.94,s*.69,.32,.073,.085,white);
   }
  }
 });
 make('clamp',false,pair.map(s=>[s*5.74,1.89,0,0]),()=>{
  shell(0,-1.46,0,1.08,.82,2.72,iron,1,.17);
  shell(0,-.03,0,.94,3.46,1.54,pearl,0,.11);
  box(0,.48,0,1.01,1.48,1.66,navy,1);
  for(const s of pair){
   beam([0,-1.62,s*1.2],[0,.4,s*.67],.66,.36,steel);
   box(0,.86,s*.848,.61,.69,.067,safety,0);
   box(0,.87,s*.896,.39,.37,.05,lamp,4);
  }
  box(0,1.79,0,.73,.24,1.12,lamp,7);
 });
 make('shuttle',false,pair.map(s=>[s*2.65,3.44,0,0]),()=>{
  box(0,0,0,5.28,.37,1.26,iron,1);
  box(0,.19,0,5.06,.096,.84,safety);
  for(const s of pair)box(0,.04,s*.648,4.65,.105,.04,pearl);
 });
 // Vertical heat exchangers with four vented faces, a split centre and cap.
 const radial=(r,y,phase=0)=>faces.map(i=>{
  const a=i*Math.PI*.5+phase;return [r*Math.sin(a),y,r*Math.cos(a),a];
 });
 make('heat sink',true,radial(4.77,6.1),()=>{
  shell(0,0,0,7.42,10.64,1.5,iron,1,.26);
  box(0,0,.76,6.08,6.8,.21,black,1);
  for(let j=-4;j<=4;j++){
   box(0,j*.68,.962,5.97,.31,.29,steel,1);
   if(j%2===0)box(0,j*.68+.212,.91,5.47,.075,.06,led,3);
  }
  for(const k of pair){
   shell(0,4.1*k,.3,7.44,1.68,1.27,pearl,0,.16);
   box(0,4.22*k,.96,5.6,.64,.08,0x166176);
   box(0,4.22*k,1.02,4.77,.13,.06,led,4);
   box(3.29*k,0,.82,.37,6.35,.31,white2);
  }
 });
 make('conduit',true,radial(6.43,6.1,Math.PI*.25),()=>{
  shell(0,-.28,0,2.31,11.64,1.87,navy,1,.28);
  tube(0,.08,.79,.47,10.18,steel,1,8);
  for(const y of [-4.27,-2.83,2.83,4.27]){
   tube(0,y,.79,.54,.42,y>0?pearl:iron,1,8);
  }
  for(const s of pair)box(.78*s,.11,.92,.2,6.92,.18,led,3);
  shell(0,4.74,0,2.48,1.77,2.13,pearl);
  box(0,5.7,.41,1.14,.19,.76,lamp,7);
 });
 make('coolant core',true,[[0,2.9,0,0],[0,8.81,0,0]],()=>{
  shell(0,0,0,8.38,5.95,8.38,iron,1,.36);
  for(const s of pair)box(0,1.94*s,0,8.53,.55,8.53,steel);
 });
 make('split cap',true,pair.map(s=>[2.77*s,11.93,0,s<0?Math.PI:0]),()=>{
  shell(0,0,0,5.52,.93,10.93,pearl,0,.13);
  box(-.15,.47,0,3.48,.04,7.25,navy);
  for(let j=-4;j<=4;j++)box(-.15,.51,j*.73,3.27,.12,.31,steel,1);
 });
 const footMat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`
   varying vec2 st;
   varying vec3 phase;
   void main(){
    st=position.xy;phase=instanceColor;
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
   }`,fragmentShader:`
   varying vec2 st;
   varying vec3 phase;
   void main(){
    float soot=sin(st.x*21.+phase.z)*sin(st.y*19.)*.05+sin(st.y*67.)*.028;
    vec2 q=abs(st);
    float edge=mix(max(q.x,q.y),length(q)+soot,phase.y);
    float f=1.-smoothstep(.44,1.,edge);
    float a=phase.x*exp(-5.*dot(st,st));
    gl_FragColor=vec4(vec3(.005,.009,.013)+vec3(4.2,.73,.05)*a*f,f*(.68+.18*phase.y));
   }`});
 const feet=batch(new T.PlaneGeometry(2,2),footMat,count,'grounding');
 feet.renderOrder=1;
 function stamp(mesh,glow,damage,out){
  scratch.updateMatrix();mesh.setMatrixAt(mesh.count,scratch.matrix);
  mesh.setColorAt(mesh.count++,tint.setRGB(glow,damage,out));
 }
 function flush(mesh){
  mesh.visible=mesh.count>0;
  if(mesh.visible)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
 }
 // Ballistic first hop, progressively shorter rebound and a heavy final skid.
 // The ground contact height follows the turning box, including raised corners.
 function detach(b,slot,age,sz){
  const f=b.fall,r=k=>wreckHash(f.seed+slot*71+k),large=b.tower;
  const dx=scratch.position.x-b.x,dz=scratch.position.z-b.z;
  const along=large?3.5:7+f.speed*(.35+.23*r(12)),side=large?1.34:3.71;
  const vx=dx*side+f.dx*along+13*(r(1)-.5),vz=dz*side+f.dz*along+13*(r(2)-.5);
  const up=large?5+9*r(3):6+12*r(3)+.069*f.speed,gravity=37,y=scratch.position.y;
  const fall=(up+Math.sqrt(up*up+2*gravity*Math.max(.0,y-.45)))/gravity;
  const dt=Math.max(0,age-fall),lag=Math.min(dt,.67);
  const travel=(1-Math.exp(-1.23*Math.min(age,fall)))/1.23+
    .35*(1-Math.exp(-lag*4.3))*.61;
  const angle=Math.min(age,fall)+lag*.31;
  const settle=gaitEase((age-.35*fall)/(.65*fall+.22));
  const pitch=(r(4)>.5?1:-1)*Math.PI*.5;
  scratch.rotation.y+=angle*(r(8)-.5)*9;
  scratch.rotation.x=pitch*settle+Math.sin(angle*(7+4*r(6)))*1.68*(1-settle);
  scratch.rotation.z=Math.sin(angle*(9+8*r(7)))*1.3*(1-settle);
  const e=bounds.setFromMatrix4(scratch.matrix.makeRotationFromQuaternion(scratch.quaternion)).elements;
  const height=sz.x*Math.abs(e[1])+sz.y*Math.abs(e[4])+sz.z*Math.abs(e[7]);
  const bounce=dt<.34?18.5*dt*(.34-dt):Math.max(0,18.5*(dt-.34)*(.51-dt));
  const ground=height*(large?.61:.83);
  const arc=y+age*(up-gravity*age*.5);
  scratch.position.x+=vx*travel;scratch.position.z+=vz*travel;
  scratch.position.y=age<fall?Math.max(ground,arc+(ground-.45)*(age/fall)**3):ground+bounce;
  // Loose plates no longer block motion. Let the larger sections buckle into
  // the wreck, keeping the original dark footprint visible for the sortie.
  if(large)scratch.position.y-=gaitEase((age-1.45)/1.63)*Math.max(.03,ground-.61);
 }
 return p=>{
  const s=p.site;
  group.visible=!!s;if(!s)return;
  uniforms.siteEye.value=p.y+6.34;
  feet.count=0;
  for(const a of parts)a.mesh.count=0;
  for(const b of s.blocks){
   const dist=(p.x-b.x)**2+(p.z-b.z)**2;
   if(dist>420**2)continue;
   const age=b.fall?p.time-b.fall.birth:-1;
   const hot=Math.exp(-Math.max(0,p.time-b.hit)*10);
   scratch.rotation.set(-Math.PI/2,0,0);
   scratch.position.set(b.x,.047,b.z);
   scratch.scale.set(1.56*b.w+(b.hp?0:2.1),1.56*b.d+(b.hp?0:2.1),1);
   stamp(feet,.39*hot,+!b.hp,b.id);scratch.scale.setScalar(1);
   if(!b.hp&&dist>167**2)continue;
   let index=0;
   for(const part of parts){
    if(part.tower!==b.tower)continue;
    for(const [x,y,z,a] of part.slots){
     scratch.position.set(b.x+(b.across?z:x),y,b.z+(b.across?-x:z));
     scratch.rotation.set(0,a+(b.across?Math.PI/2:0),0,'YXZ');
     if(b.fall)detach(b,index,age,part.size);
     stamp(part.mesh,hot,1-b.hp/b.max,b.fall?1:0);
     index++;
    }
   }
  }
  flush(feet);
  for(const a of parts)flush(a.mesh);
 };
}

// Keep the existing smoke and additive batches. The mechanical fracture and
// subsequent venting are independent of the active weapon, pose or lock.
function ventFacilities(p,put){
 for(const h of p.site.events){
  const t=p.time-h.birth,tall=h.tower;
  if(!h.broken||t<0||t>5)continue;
  const b=p.site.blocks[h.id],life=cockpit.trail?(tall?5:3.14):1.04;
  if(t>=life)continue;
  const ram=h.kind==='ram';
  for(let j=0;j<(tall?12:6);j++){
   const age=t-j*(tall?.038:.012);
   if(age<=0)continue;
   const key=h.seed+j*11,c=Math.cos(key),s=Math.sin(key),u=wreckHash(key);
   const heat=(tall?.92:.64)*(1-gaitEase((age-.015)/(tall?.56:.34)));
   const d=(tall?6:4.6)*(1-Math.exp(-age*6))*(.61+u);
   const drift=(ram?h.speed*.14:1.7)*(1-Math.exp(-age*2.02));
   const x=tall?b.x:h.x,z=tall?b.z:h.z;
   const height=(tall?2.6+j%3*2.4:.43)+age*((tall?5.4:1.55)+u*2.41);
   const fade=(1-gaitEase(age/life))*(tall?.85:.58);
   put(x+c*d+age*1.61+h.dx*drift,height,z+s*d+h.dz*drift,
    (tall?1.8:.94)+(1-Math.exp(-age*5))*(tall?4.1:2.6)+age*.9,age,heat,key,fade);
  }
 }
}
function facilitySparks(p,add,fx,impact){
 const white=[5.4,3.74,1.02],ember=[4.26,.79,.035],ice=[.25,2.27,4.62];
 for(const e of p.site.events){
  const t=p.time-e.birth,tall=e.tower,big=e.broken;
  if(t<0||t>(big?1.32:.38))continue;
  const f=fx?1:.32;
  const age=t/(big?.52:.21),hot=(big?7:1.4)*Math.exp(-t*(big?8:17))*f;
  if(hot>impact.w)impact.set(e.x-p.x,e.y,e.z-p.z,hot);
  if(age<1){
   const fade=(1-age)**2*f;
   add(e,e,(big?7.1:2.4)+age*3.2,1,tall?ice:ember,fade*1.35);
   add(e,e,big?2.38:1.02,1,white,fade*1.53);
   if(big){
    const a={x:e.x,y:.29,z:e.z};
    add(a,{...a,y:1.29},(tall?20:15)*(1-(1-age)**2)+1,40+age,tall?ice:ember,fade*1.74);
   }
  }
  // Two lateral fans with a forward component taken from impact velocity.
  const n=big?(tall?80:55):12;
  for(let j=0;j<(fx?n:n/3);j++){
   const key=e.seed+91*j,r=i=>wreckHash(key+i);
   const dt=t-(j<10?0:r(1)*(big?.093:.04)),span=(.28+.77*r(3))*(big?1:.39);
   if(dt<0||dt>span)continue;
   const side=(j%2?1:-1)*(big?10+36*r(2):2+16*r(2));
   const speed=e.speed*(.38+.54*r(5))+(big?36:18)*(r(7)-.5);
   const vx=e.dx*speed-e.dz*side,vz=e.dz*speed+e.dx*side;
   const vy=(big?24:14)*r(9)-2;
   const pos=s=>{
    const drag=(1-Math.exp(-2.22*s))*.45;
    return {x:e.x+vx*drag,z:e.z+vz*drag,y:.12+Math.abs(e.y-.12+vy*s-19*s*s)*.85};
   };
   const a=pos(Math.max(0,dt-.036-.034*r(4))),b=pos(dt);
   const gain=(1-dt/span)*f;
   add(a,b,(.039+r(10)*.097)*(.74+gain),0,tall&&j%3?ice:ember,1.55*gain);
   if(j%4===0)add(b,b,.18+.25*r(8),1,white,gain);
  }
 }
}
