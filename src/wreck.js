// Track the last intact attitude through the first frame of separation.
function wreckAngles(d,t){
 const r=t-d.birth;
 return new T.Euler(-r*1.44,d.yaw+.86*r,d.bank+r*2.46,'YXZ');
}
const wreckHash=n=>{const x=Math.sin(73.483*n+17.81)*4612.293;return x-Math.floor(x)};
// Cut at authored primitive boundaries. Each piece uses the same hull buffers,
// its own pivot, and the world transform of the final tumbling frame.
function makeWrecks(parent,frames,material){
 const plate=material(`
 void main(){
  vec3 n=normalize(nrm),v=normalize(cameraPosition-pos);
  vec3 c=base*(.28+.84*max(0.,dot(n,normalize(vec3(-.46,.87,-.38)))));
  c+=vec3(.15,.24,.35)*pow(1.-abs(dot(v,n)),2.);
  if(code>2.5)c=code>5.5?vec3(0.):vec3(.22,.055,.017);
  if(code>5.5)discard;
  c+=vec3(1.,.19,.02)*pulseLight(pulseContact,pos,n,.082);
  gl_FragColor=vec4(c,1.);
 }`);
 // One instanced draw for each cut, irrespective of the number of hulls.
 // World-space transforms share the original vertex and index buffers.
 plate.vertexShader=plate.vertexShader.replaceAll('modelMatrix','(modelMatrix*instanceMatrix)');
 const trays=[],rig=Array.from({length:skyFlights.flat().length},()=>[]);
 const templates=frames.map(({source,cuts,parts},role)=>{
 const slots=[];
 for(let i=0;i<cuts.length-1;i++){
  const start=cuts[i],end=cuts[i+1],g=new T.BufferGeometry();
  for(const [key,attr] of Object.entries(source.attributes))g.setAttribute(key,attr);
  g.setIndex(source.index);g.setDrawRange(start,end-start);
  const bounds=new T.Box3(),v=V();
  for(let j=start;j<end;j++)bounds.expandByPoint(v.fromBufferAttribute(source.attributes.position,source.index.getX(j)));
  const center=bounds.getCenter(V()),size=bounds.getSize(V());
  const tray=new T.InstancedMesh(g,plate,rig.length);
  tray.frustumCulled=false;tray.name=wingRoles[role]+' / detached '+i;
  tray.instanceMatrix.setUsage(T.DynamicDrawUsage);
  tray.count=0;tray.visible=false;trays.push(tray);parent.add(tray);
  slots.push({center,size,tray,code:parts[i]||0});
 }
 return slots;
 });
 // Reserve the parts for each slot once, including contact-heavy waves.
 for(const row of rig)for(let j=0;j<Math.max(...templates.map(x=>x.length));j++)row.push({obj:new T.Object3D()});
 const smoke=makePlumeBatch(parent),chips=makeKiteChips(parent),spall=makeSpall(parent);
 function scatter(d,parts,long,front){
  const q=throwPoint(d,d.blast),rot=new T.Quaternion().setFromEuler(wreckAngles(d,d.blast));
  const cells=templates[d.role||0];
  parts.active=cells.length;
  for(let i=0;i<cells.length;i++){
   const h=parts[i],piece=cells[i],rnd=n=>wreckHash(d.seed+i*27+n);
   const r=piece.center.clone();h.center=piece.center;h.tray=piece.tray;h.size=piece.size;
   h.rot=rot;
   if(piece.code){
    wingPose(h.obj,piece.code,d.open,d.birth*1.83);
    r.applyQuaternion(h.obj.quaternion).add(h.obj.position);
    h.rot=rot.clone().multiply(h.obj.quaternion);
   }
   r.applyQuaternion(rot);
   h.axis=V(.5-rnd(6),.5-rnd(3),.5-rnd(4)).normalize();
   h.spin=(rnd(1)-.5)*24;h.at=V(q.x+r.x,Math.max(.52,q.y+r.y),q.z+r.z);
   h.vel=V(r.x*3.85+11*(rnd(13)-.5)+d.dx*5,4+10*rnd(11)+.6*r.y,r.z*3.85+12*(rnd(9)-.5)+d.dz*5);
   h.bounce=(h.vel.y+Math.sqrt(h.vel.y**2+43*2*Math.max(0,h.at.y-.36)))/43;
   h.floor=0;h.support=-1;
   if(front)Object.assign(h,streetScrap(h.at,h.vel,h.bounce,front));
   h.span=.22+.21*rnd(14);
   h.life=long?18.8+1.2*rnd(15):3.48+.9*rnd(15);
  }
  parts.parent=d;
 }
 const v=V(),m=new T.Matrix3();
 return p=>{
  const a=p.arena;
  for(const tray of trays)tray.count=0;
  const rows=a?.scrap??a?.units;
  for(let id=0;id<(rows?.length||0);id++){
   const parts=rig[id],current=a.scrap?rows[id]:rows[id].dead;
   const last=a?.debris,remaining=last?1-gaitEase((p.time-last.at)/.39):0;
   const reuse=remaining>0&&!current?.burst;
   const d=reuse?last.parts[id]:current,age=d?p.time-d.blast:-1;
   if(age<0||age>(a.scrap?20:4.6)){
    if(parts.parent){for(const h of parts)h.obj.visible=false;parts.parent=null}
    continue;
   }
   if(parts.parent!==d){
    scatter(d,parts,!!a.scrap,p.front?p.district:null);
    if(p.sea&&p.splashPart&&p.time-d.blast<.5){
     // Select two actual pieces and register their first contact with water.
     // Reuses the existing drag law, independently of the camera and FPS.
     for(const index of [0,Math.floor(parts.active*.59)]){
      if(index>=parts.active)continue;
      const h=parts[index],drift=(1-Math.exp(-1.36*h.bounce))/1.36;
      p.splashPart(h.at.x+h.vel.x*drift,h.at.z+h.vel.z*drift,d.blast+h.bounce,
       Math.min(.93,.32+h.size.length()*.086));
     }
    }
   }
   for(let i=0;i<parts.active;i++){
    const h=parts[i];
    const o=h.obj,lag=age-h.bounce,s=h.span;
    o.visible=age<h.life;
    if(!o.visible)continue;
    const drift=(1-Math.exp(-1.36*(h.floor?Math.min(age,h.bounce):age)))/1.36;
    o.quaternion.setFromAxisAngle(h.axis,h.spin*(p.sky?age:Math.min(age,h.bounce+s))).multiply(h.rot);
    o.position.copy(h.at).addScaledVector(h.vel,drift);
    // Use the rotated support height to keep tilted vanes out of the deck.
    const e=m.setFromMatrix4(o.matrix.makeRotationFromQuaternion(o.quaternion)).elements,sz=h.size;
    const base=.44*(Math.abs(e[1])*sz.x+Math.abs(e[4])*sz.y+Math.abs(e[7])*sz.z);
    const y=h.at.y+h.vel.y*age-21.5*age*age;
    // A wreck can outlive its roof. Keep the original ballistic arc until
    // it meets the new support, including a roof actively being crushed.
    const floor=p.front&&h.support>=0?p.district.facades[h.support].h:h.floor;
    const contact=floor+base+Math.max(0,21.5*lag*(s-lag));
    o.position.y=p.sky?y:lag<0?Math.max(floor+base,y+(base-.36)*(age/h.bounce)**4):
     floor<h.floor?Math.max(contact,y+base-.36):contact;
    if(p.sea){
     // Damp the dry rebound and submerge each fragment on its own clock.
     if(lag>0){
      const dip=gaitEase(lag/.43),sink=gaitEase((lag-.7-s*2.)/1.63);
      if(sink>=1){o.visible=false;continue}
      o.position.y+=dip*(-.48-.84*base+.17*Math.sin(age*3.74+i*4.27))-sink*(base*2.5+1.43);
     }
    }else if(!p.sky)o.position.y-=gaitEase((age-h.life+.52)/.52)*(base*2.5+.35);
    // Keep close-range wreckage out of the sight line while the pilot
    // dashes through it. Shrink around the part's own rotating centre.
    const distance=Math.hypot(o.position.x-p.x-cam.position.x,o.position.y-cam.position.y,o.position.z-p.z-cam.position.z);
    const scale=p.mission?.rush?gaitEase((distance-5)/10):1;
    const size=scale*(reuse?remaining:1)*(p.sky?gaitEase((y+102)/63):1);
    o.scale.setScalar(size);o.visible=size>.01;
    if(!o.visible)continue;
    o.position.sub(v.copy(h.center).multiplyScalar(size).applyQuaternion(o.quaternion));
    o.updateMatrix();
    const tray=h.tray;tray.setMatrixAt(tray.count++,o.matrix);
   }
  }
  for(const tray of trays){
   tray.visible=tray.count>0;
   if(tray.visible)tray.instanceMatrix.needsUpdate=true;
  }
  smoke(p);chips(p);spall(p);
 };
}
// A wrapping noise field shared across the instanced fire/smoke volumes.
// Coordinates branch into two scroll rates for rolling, torn outer edges.
function thermalNoise(){
 const n=128,bytes=new Uint8Array(n*n*4);
 const mix=(a,b,t)=>a+(b-a)*t,smooth=t=>t*t*(3-2*t);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  let f=0;
  for(let j=4,w=.50;j<=128;j*=2,w*=.53){
   const a=x*j/n,b=y*j/n,i=a|0,k=b|0,u=smooth(a-i),v=smooth(b-k);
   const h=(l,m)=>wreckHash((l%j)+j*(m%j)+j*71);
   f+=w*mix(mix(h(i,k),h(i+1,k),u),mix(h(i,k+1),h(i+1,k+1),u),v);
  }
  const o=(x+n*y)*4;bytes[o]=Math.min(255,250*f);
  bytes[o+1]=Math.floor(wreckHash(x+n*y)*255);bytes[o+3]=255;
 }
 const tex=new T.DataTexture(bytes,n,n);tex.wrapS=tex.wrapT=T.RepeatWrapping;
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
 return tex;
}
function makePlumeBatch(parent){
 const tex=thermalNoise();
 const g=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(2,2);
 g.setIndex(quad.index);g.setAttribute('position',quad.attributes.position);
 const attrs=['cloud','life'].map(key=>{
  const a=new T.InstancedBufferAttribute(new Float32Array(96*4),4).setUsage(T.DynamicDrawUsage);g.setAttribute(key,a);return a;
 });
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{flow:{value:tex}},
  vertexShader:`
  attribute vec4 cloud,life;
  varying vec2 uv0;
  varying vec4 data;
  void main(){
   uv0=position.xy;data=life;
   vec4 q=modelViewMatrix*vec4(cloud.xyz,1.);
   q.xy+=position.xy*cloud.w;
   data.w*=smoothstep(1.,5.,-q.z);
   gl_Position=projectionMatrix*q;
  }`,
  fragmentShader:`
  uniform sampler2D flow;
  varying vec2 uv0;
  varying vec4 data;
  void main(){
   vec2 p=uv0;
   float t=data.x,hot=data.y,key=data.z;
   float r=dot(p,p);
   if(r>1.)discard;
   float a=key+t*(.35+.16*sin(key));
   mat2 m=mat2(cos(a),sin(a),-sin(a),cos(a));
   vec2 q=m*p*.31+vec2(key,-.27*t);
   vec2 curl=vec2(texture2D(flow,q).r,texture2D(flow,q.yx+.33).r)-.5;
   vec2 st=q+curl*.47;
   float n=texture2D(flow,st*1.44+vec2(.23,-.14)*t).r;
   float detail=texture2D(flow,st*3.7+vec2(.44,.32)*t).r;
   float billow=.72*n+.28*detail;
   float fog=1.-r+1.44*(billow-.58);
   float mask=smoothstep(.0,.32,fog)*(1.-smoothstep(.36,1.,r));
   float light=smoothstep(.14,.84,billow+.14*p.y-.07*p.x);
   float flame=hot*(.072+1.46*billow+.24*(1.-r));
   vec3 ash=mix(vec3(.012,.014,.021),vec3(.226,.25,.28),light*light);
   ash+=vec3(.152,.052,.011)*hot;
   vec3 color=mix(ash,vec3(.89,.065,.006),smoothstep(.27,.60,flame));
   color=mix(color,vec3(3.3,.63,.035),smoothstep(.59,.95,flame));
   color+=vec3(2.41,1.84,.92)*smoothstep(1.12,1.56,flame);
   if(key<0.){
    // Thick fire pockets in the ORRERY breakup. Mix by optical density
    // before tonemapping so a bright centre can be occluded by rolling ash.
    float cell=billow+.21*(detail-.48)+.08*curl.x;
    float fill=1.-r+1.49*(cell-.53);
    mask=smoothstep(.02,.28,fill)*(1.-smoothstep(.52,1.,r));
    float fuel=hot*(.25+cell*1.67-.23*p.y-.19*r);
    float fringe=pow(max(.0,1.-abs(fill-.25)),4.);
    vec3 soot=mix(vec3(.013,.012,.017),vec3(.21,.24,.29),light*light);
    soot+=vec3(.46,.098,.013)*hot*(.24+fringe*.63);
    color=mix(soot,vec3(1.14,.073,.003),smoothstep(.40,.77,fuel));
    color=mix(color,vec3(4.55,.97,.037),smoothstep(.76,1.18,fuel));
    color+=vec3(3.61,2.06,.82)*smoothstep(1.12,1.73,fuel);
   }
   gl_FragColor=vec4(color,mask*data.w);
  }`});
 const mesh=new T.Mesh(g,mat);mesh.name='KITE / thermal wake';mesh.frustumCulled=false;mesh.renderOrder=3;parent.add(mesh);
 return p=>{
  let count=0;
  const fx=cockpit.motion?1:.44;
  function put(x,y,z,r,t,heat,seed,fade){
   if(count>=96||fade<=.002)return;
   attrs[0].setXYZW(count,x,y,z,r);attrs[1].setXYZW(count,t,heat,seed%41,fade*fx);count++;
  }
  if(p.site)ventFacilities(p,put);
  const wide=p.mission?.wide,rows=p.arena?.scrap??p.arena?.units;
  if(orreryCut(p.titan))orreryClouds(p.titan,p.time-p.titan.finish,put,cockpit.motion,cockpit.trail,p.sea,p.sky);
  else if(p.titan)for(const h of p.arena.events)if(h.size)plume(h,p.time-h.birth,h.seed,4.25,.94,Math.sqrt(h.size/4.4));
  if(rows)for(let k=0;k<rows.length&&count<96;k++){
   const d=wide?rows[rows.length-1-k]:rows[k].dead;
   if(!d)continue;
   const a=p.time-d.blast;
   if(a>4.85)continue;
   const steps=wide?3:p.mission?.rush?6:10;
   if(cockpit.trail&&a<1.5)for(let i=0;i<steps;i++){
    const at=d.birth+(d.blast-d.birth)*i/steps,t=p.time-at;
    if(t<0||t>1.46)continue;
    const q=throwPoint(d,at);
    put(q.x+.42*t,q.y+1.8*t,q.z,1.15+1.92*t,t,Math.exp(-t*7)*.82,i+d.seed,.65*(1-t/1.46));
   }
   plume(throwPoint(d,d.blast),a,d.seed,d.role===3?7.4:p.mission?.rush?3.84:4.85);
  }
  // Spend the remaining billboards on outgoing smoke only after all live
  // impacts. Reconstruct from the same seeds so no plume jumps at hand-off.
  if(p.arena?.debris){
   const {at,parts}=p.arena.debris,weight=1-gaitEase((p.time-at)/1.08);
   for(const d of parts)if(d)plume(throwPoint(d,d.blast),p.time-d.blast,d.seed,3.84,weight);
  }
  if(p.impact?.enabled){
   const cloud=fullBurst(p)&&p.ace.burst;
   if(cloud)rivalClouds(cloud,p.time-cloud.birth,put,cockpit.motion,cockpit.trail);
   else if(!wide)for(const h of p.arena.events)if(h.kind==='blast')plume(h,p.time-h.birth,h.seed,1.82);
   if(cockpit.trail)for(const rig of [p,p.ace.unit])for(const h of rig.impact.events){
    const t=p.time-h.birth;
    if(!h.hull||!h.major||t<0||t>.87)continue;
    const size=h.fall?1.8:h.sword?1.14:.78;
    for(let j=0;j<4;j++){
     const key=h.id*13+j*8.3,s=t-.04*j;
     if(s<0)continue;
     put(h.x+Math.sin(key)*s*4,h.y+s*(1.8+4*wreckHash(key)),h.z+Math.cos(key)*s*4,
      size*(.58+2.9*s),s,Math.exp(-s*8)*.93,key,.44*(1-gaitEase(t/.87)));
    }
   }
  }
  function plume(c,a,seed,span,weight=1,scale=1){
   if(a<0||a>span)return;
   for(let i=0;i<(wide?8:14);i++){
    const key=seed+i*83,j=wreckHash(key),theta=i*2.4+seed;
    const t=a-(i<5?.008*i:.06+.19*j);
    if(t<0)continue;
    const life=cockpit.trail?Math.min(span,2.1+j*2.54):.91;
    if(t>=life)continue;
    const rise=t*(2.6+1.93*j),expand=1-Math.exp(-t*7);
    const dist=expand*(i<5?1.52:4.02)*(.6+.82*j);
    const r=scale*(.92+expand*(2.35+1.38*j)+1.04*t);
    const heat=(i<5?1.19:.49+.56*j)*(1-gaitEase((t-.03)/(.44+.53*j)));
    const fade=gaitEase(t/.06)*(.96-.19*gaitEase(t/.7))*(1-gaitEase(t/life));
    put(c.x+Math.sin(theta)*dist+.8*t,c.y+rise+Math.max(-1,Math.cos(i*3.1)*dist*.76),
     c.z+Math.cos(theta)*dist,r,t,heat,key,fade*weight);
   }
  }
  mesh.visible=count>0;g.instanceCount=count;
  if(count)for(const a of attrs)a.needsUpdate=true;
 };
}
// Reuse the weapon ribbons' HDR pass. One frame of light propagates to
// the chassis, the floor and the reflection; debris and ash have longer lives.
function wreckSparks(p,add,fx,impact){
 const gold=[5.75,1.23,.075],white=[4.9,3.54,1.41],spark=[2.46,.22,.012],blue=[.35,2.7,4.3];
 const gain=fx?1:.31;
 const giant=p.ace&&fullBurst(p)&&p.ace.burst;
 if(orreryCut(p.titan)){orreryFlash(p,add,fx,impact);return}
 if(giant)rivalFlash(giant,p.time-giant.birth,add,fx,impact,p);
 for(const h of p.arena.events){
  const t=p.time-h.birth,blast=h.kind==='blast',deck=h.kind==='deck',stagger=h.kind==='break',back=h.kind==='return';
  if(t<0||t>(blast?1.85:.75))continue;
  const big=blast&&giant&&fx,leader=blast&&h.role===3;
  if(leader){
   const f=gaitSat(t/.94),fade=(1-f)**2;
   if(f<1){
    add(h,{...h,y:h.y+1},6+32*(1-(1-f)**2),40+f,gold,1.55*fade*gain);
    add(h,h,16+7*f,1,white,fade*.63*gain);
    for(let k=0;k<6;k++){
     const age=t-.054*k;
     if(age<0||age>.32)continue;
     const a={x:h.x+Math.cos(k*2.4)*6,y:h.y+Math.sin(k*4)*3,z:h.z+Math.sin(k*2.4)*5};
     add(a,a,4+age*18,2+age*8,k%2?blue:gold,.93*(1-age/.32)*gain);
    }
   }
  }
  const normal={x:h.x,y:h.y+1,z:h.z};
  if(back){add(h,normal,2+5*t,40+t,blue,.76*(1-t/.75));continue}
  const color=stagger?blue:gold;
  const fade=Math.exp(-t*(blast?5:9))*gain;
  const power=fade*(blast?6.4:1.34);
  if(power>impact.w)impact.set(h.x-p.x,h.y,h.z-p.z,power);
  if((blast&&!big)||deck||stagger){
   const v=t/(blast?.68:.44);
   if(v<1){
    add(h,normal,2+(blast?15:9)*(1-(1-v)**2),40+v,color,1.58*(1-v)**2*gain);
    add(h,h,2+v*8,3+v,white,.61*(1-v)**2*gain);
   }
  }
  if(!big)add(h,h,(blast?12:5)+t*6,1,color,fade*(blast?.74:.71));
  if(!big)add(h,h,blast?5:2.8,1,white,fade*1.55);
  if(blast&&!big&&t<.19){
   const delta=.5+30*t;
   add({x:h.x-delta,y:h.y,z:h.z},{x:h.x+delta,y:h.y,z:h.z},.14,-.5,white,1.6*fade);
  }
  const n=big?324:leader?144:blast?(p.mission?.wide?44:p.mission?.rush?70:108):deck?50:stagger?26:16;
  for(let i=0;i<(fx?n:Math.floor(.4*n));i++){
   const j=h.seed+i*35.33,k=wreckHash(j),a=j*2.4;
   const age=t-(big&&i>120?.345:blast?.15:.038)*wreckHash(j+7),span=(big?1.83:blast?1.58:deck?.74:.44)*(.32+.68*k);
   if(age<0||age>=span)continue;
   const speed=(big?79:blast?45:21)*(.43+.72*wreckHash(j+9));
   const x=Math.sin(a)*speed,z=Math.cos(a)*speed;
   const y=(deck?.15:blast?-.22:-.64)*speed+speed*wreckHash(j-2)*(deck?.45:blast?1.1:1.58);
   const at=s=>{const d=(1-Math.exp(-s*2.4))/2.4;return {x:h.x+x*d,y:h.y+y*d-7.8*s*s,z:h.z+z*d}};
   const u=at(age);if(!p.sky&&u.y<.04)continue;
   const v=at(Math.max(0,age-(big?.108:blast?.066:.037)*(.38+.8*k)));
   const energy=(1-age/span)**1.4*gain;
   add(v,u,(big?.173:blast?.135:.068)*(.28+k),0,i%5?color:white,1.64*energy);
   if(i%3===0)add(u,u,blast?.82:.46,1,stagger?blue:spark,1.34*energy);
  }
 }
 // Short asymmetric spray on repeated hits, smoke on critically hot armour.
 for(const [id,u] of p.arena.units.entries()){
  if(u.dead)continue;
  const age=p.time-u.hit;
  if(age>.36&&u.hp>19)continue;
  const q=dronePoint(p,id);
  if(age<.36&&u.contact==='beam')add(q,q,4.3,1,gold,gain*(1-age/.36));
  if(u.hp<20||p.time<u.until){
   for(let i=0;i<6;i++){
    const t=(p.time*.92+i*.135)%.81;
    const b={x:q.x+(i%2===0?-1:1)*(1.63+t*2),y:q.y+1.8*t-5*t*t,z:q.z+Math.sin(i*3.8)};
    add(b,b,.23+t*.25,1,i%2?gold:white,.94*(1-t/.81)*gain);
   }
  }
 }
}
// Small metal flecks share one draw, independent of the large hull sections.
// Reconstruct from impact time so pausing, seeking and VFX toggles stay exact.
function makeKiteChips(parent){
 const g=new T.BoxGeometry(1,1,1),m=new T.ShaderMaterial({
  vertexShader:`
   varying float lit;
   void main(){
    vec3 n=normalize(mat3(instanceMatrix)*normal);
    lit=.19+.81*max(0.,dot(n,vec3(-.46,.8,-.38)));
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
   }`,
  fragmentShader:`varying float lit;
   void main(){gl_FragColor=vec4(mix(vec3(.022,.034,.046),vec3(1.3,.72,.32),lit*lit),1.);}`
 });
 const pieces=new T.InstancedMesh(g,m,96),temp=new T.Object3D();
 pieces.frustumCulled=false;pieces.name='KITE / spall';parent.add(pieces);
 return p=>{
  let n=0;
  if(p.arena&&cockpit.motion)for(const h of p.combat.bursts){
   if(h.target<0||h.aux&&!h.fan&&h.id%2)continue;
   const age=p.time-h.birth;
   if(age>=.44)continue;
   const cut=h.slash||h.hard;
   for(let i=0;i<(cut?7:2)&&n<96;i++){
    const j=h.id*11+i,angle=j*2.4,speed=5+12*wreckHash(j);
    const u=(1-Math.exp(-3*age))/3;
    const r=(cut?.46:.31)*(.54+.88*wreckHash(j+73))*(1-gaitEase((age-.25)/.18));
    if(r<.02)continue;
    temp.position.set(h.x+(Math.sin(angle)*speed-h.dx*6)*u,
     h.y+(16*wreckHash(j+44)-4)*u-age*age*12,h.z+(Math.cos(angle)*speed-h.dz*6)*u);
    if(temp.position.y<0)continue;
    temp.scale.set(r,.26*r,r*.66);temp.rotation.set(angle+age*28,i*1.7+age*17,angle*.42);
    temp.updateMatrix();pieces.setMatrixAt(n++,temp.matrix);
   }
  }
  pieces.visible=n>0;pieces.count=n;
  if(n)pieces.instanceMatrix.needsUpdate=true;
 };
}
