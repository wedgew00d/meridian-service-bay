// CITY FRONT / damage pass. One hierarchy remains batched for the whole
// district. Only a changed lot or a thrown fixture touches its instance rows.
function buildFracture(parent,architecture,plan,light,tops){
 const {parcels,hardware}=architecture;
 const lights=Array.from({length:3},()=>new T.Vector4());
 const raw=new Float32Array(plan.lots.length*24);
 const marks=new T.DataTexture(raw,6,plan.lots.length,T.RGBAFormat,T.FloatType);
 marks.needsUpdate=true;
 uniforms.cityMarks={value:marks};uniforms.streetFire={value:lights};
 const high=tops.image.data.slice(),stamp=tops.image.data;
 const fx=streetFragments(parent,light,lights);
 const A=new T.Matrix4(),B=new T.Matrix4(),C=new T.Matrix4(),result=new T.Matrix4();
 const axis=V(),q=new T.Quaternion();
 function transform(rows,matrix){
  for(const {batch,slot} of rows){
   const obj=batch.mesh;
   obj.setMatrixAt(slot,matrix?result.multiplyMatrices(matrix,batch.m[slot]):batch.m[slot]);
   obj.instanceMatrix.needsUpdate=true;
  }
 }
 function throwObject(h,t){
  const age=t-h.birth,car=h.fixture==='car',rail=h.fixture==='rail';
  const duration=car?1.2:rail?.87:.81;
  const v=gaitSat(age/duration),f=1-(1-v)**2;
  const bounce=gaitSat((age-duration)/.38);
  const roll=(car?Math.PI:rail?1.54:1.535)*(gaitEase(v)+.063*Math.sin(6.28*bounce)*(1-bounce));
  const distance=(car?9.6:rail?7.6:2.85)*h.force*f;
  const y=car?.85:rail?.7:.19;
  const arc=Math.sin(v*Math.PI)*(car?4.7:rail?2.9:1.12)*h.force+Math.sin(bounce*Math.PI)*.46;
  const px=h.x+h.dx*distance,pz=h.z+h.dz*distance;
  axis.set(h.dz,0,-h.dx);
  // Rotate around a lamp's foot or a car's own mass centre.
  if(rail||car)axis.set(0,0,h.dx<0?1:-1);
  q.setFromAxisAngle(axis,roll);
  B.makeRotationFromQuaternion(q);
  if(car||rail)B.premultiply(C.makeRotationY((h.seed*.023-.98)*f));
  const py=arc+y+(car?.07:rail?-.54:0)*f;
  A.makeTranslation(px,py,pz).multiply(B).multiply(C.makeTranslation(-h.x,-y,-h.z));
  transform(hardware.get(h.id),A);
 }
 function silhouette(b){
  const r=plan.lots[b.lot];
  for(let j=Math.max(0,Math.floor((r.z-r.d*.5)/3+256));j<Math.min(512,(r.z+r.d*.5)/3+256);j++)
   for(let i=Math.max(0,Math.floor((r.x-r.w*.5)/3+256));i<Math.min(512,(r.x+r.w*.5)/3+256);i++)
    stamp[i+j*512]=Math.round(b.h*255/320);
  tops.needsUpdate=true;
 }
 const altered=new Set(),pieces=new Set(),done=new Set();
 let lastRendered=-1,last=null,revision=-1,propCount=0,nextBake=Infinity;
 function reset(){
  for(const i of altered)transform(parcels[i],null);
  for(const i of pieces)transform(hardware.get(i),null);
  altered.clear();pieces.clear();done.clear();
  raw.fill(0);marks.needsUpdate=true;stamp.set(high);tops.needsUpdate=true;
  nextBake=Infinity;propCount=0;revision=-1;
 }
 return p=>{
  const t=p.time,d=streetDistrict(p);
  let shade=false;
  if(d!==last){
   shade=!!(altered.size||pieces.size);
   reset();last=d;
  }
  const fresh=revision!==d.revision;revision=d.revision;
  let refresh=fresh;
  if(fresh)for(const b of d.facades){
   if(!b||!b.marks.length)continue;
   const u=b.lot*24;
   raw[u]=1-b.hp/b.max;
   for(const [i,h] of b.marks.entries())raw.set([h.x,h.y,h.z,h.r],u+4*(i+1));
  }
  for(const b of d.drops){
   const k=b.lot;
   if(done.has(k))continue;
   const age=t-b.fall.birth,r=gaitSat(age/b.fall.duration);
   const fall=b.top-b.h;
   const u=k*24;
   raw[u+1]=r;raw[u+2]=fall;raw[u+3]=gaitSat(1.44-r);
   refresh=true;
   const tremor=Math.sin(Math.PI*r)*Math.min(.72,b.top*.011);
   A.makeTranslation(tremor*Math.sin(age*23),-fall,tremor*Math.sin(age*18));
   if(!b.h)A.makeTranslation(0,-b.top-48,0);
   // The podium buckles first. Leave the roof level and synced with
   // streetLevel, including when a player rides the roof to the ground.
   altered.add(k);
   if(!b.h)transform(parcels[k],A);
   else{
    const crush=gaitEase((r-.06)/.43);
    for(const {batch,slot} of parcels[k]){
     const original=batch.m[slot],e=original.elements;
     const m=result.multiplyMatrices(A,original);
     if(e[13]<12.34){
      const split=.62+.38*Math.sin(slot*76.12);
      m.elements[12]+=(e[12]-b.x)*.15*crush*split;
      m.elements[14]+=(e[14]-b.z)*.15*crush*split;
      m.elements[13]-=e[13]*crush*split*.64;
      m.elements[1]+=e[0]*crush*(split-.58)*.24;
      m.elements[9]+=e[10]*crush*(split-.42)*.18;
     }
     batch.mesh.setMatrixAt(slot,m);batch.mesh.instanceMatrix.needsUpdate=true;
    }
   }
   if(!b.h){done.add(k);silhouette(b);shade=true}
  }
  for(const h of d.bent){
   if(t-h.birth>1.65&&pieces.has(h.id)&&h.birth<lastRendered-1.63)continue;
   throwObject(h,t);pieces.add(h.id);
  }
  if(d.bent.length!==propCount){propCount=d.bent.length;nextBake=t+1.14}
  if(t>=nextBake){shade=true;nextBake=Infinity}
  lastRendered=t;
  if(refresh)marks.needsUpdate=true;
  fx(p,d);
  return shade;
 };
}

// Billowing concrete dust, hot rolling cores and long, wind-sheared soot.
function demolitionClouds(parent,light){
 const count=light?124:236;
 const g=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(2,2);
 g.setIndex(quad.index);g.setAttribute('position',quad.attributes.position);
 const attrs=['origin','state','tone'].map(name=>{
  const a=new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage);
  g.setAttribute(name,a);return a;
 });
 const mat=new T.ShaderMaterial({uniforms:{flow:{value:thermalNoise()},seaWeather:uniforms.seaWeather},depthWrite:false,transparent:true,
  vertexShader:`
   attribute vec4 origin,state,tone;
   varying vec4 v,w;
   varying vec2 st;
   void main(){
    vec4 q=modelViewMatrix*vec4(origin.xyz,1.);
    v=state;w=tone;
    v.w*=smoothstep(2.1,10.,-q.z)*(1.-smoothstep(240.,430.,-q.z));
    q.xy+=position.xy*origin.w*vec2(w.x,w.y);
    st=position.xy;
    gl_Position=projectionMatrix*q;
   }`,
  fragmentShader:`
   varying vec4 v,w;
   varying vec2 st;
   uniform sampler2D flow;
   uniform vec4 seaWeather;
   void main(){
    float r=dot(st,st);
    if(r>1.||v.w<.003)discard;
    float t=v.x,seed=v.y,type=v.z;
    float a=seed+t*(.33+sin(seed)*.29);
    vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*st*.32+vec2(seed,-t*.15);
    vec2 c=vec2(texture2D(flow,q).r,texture2D(flow,q.yx+.31).r)-.46;
    vec2 uv=q+c*.43;
    float n=texture2D(flow,uv*1.47+vec2(.03,.06)*t).r;
    float detail=texture2D(flow,uv*4.9+vec2(-.14,.29)*t).r;
    float billow=mix(n,detail,.26);
    float edge=1.-r+(billow-.54)*1.67;
    float fill=smoothstep(-.05,.39,edge)*(1.-smoothstep(.48,1.,r));
    float lit=smoothstep(.14,.85,billow+.14*st.y-.13*st.x+.16*detail);
    vec3 col;
    if(type<.5){
     col=mix(vec3(.078,.071,.066),vec3(.67,.59,.47),lit);
     col+=vec3(.19,.214,.23)*max(0.,st.y);
     col*=vec3(seaWeather.x)+vec3(.982,.462,.263)*seaWeather.y+vec3(.128,.237,.417)*seaWeather.z+vec3(.46,.69,.79)*seaWeather.w;
     col+=vec3(.576,.19,.039)*w.z;
    }else if(type<1.5){
     col=mix(vec3(.008,.009,.013),vec3(.172,.165,.166),lit*lit);
     col+=vec3(.51,.115,.021)*w.z*max(.02,1.-r);
    }else{
     float fuel=(billow*1.49+.35-.48*r-.25*st.y)*w.z;
     col=mix(vec3(.08,.021,.008),vec3(1.63,.128,.004),smoothstep(.22,.65,fuel));
     col=mix(col,vec3(5.52,1.25,.044),smoothstep(.64,.98,fuel));
     col+=vec3(3.26,3.28,.82)*smoothstep(1.,1.46,fuel);
     fill*=smoothstep(.12,.53,fuel);
    }
    gl_FragColor=vec4(col,fill*v.w);
   }`});
 const mesh=new T.Mesh(g,mat);mesh.frustumCulled=false;mesh.renderOrder=3;
 mesh.name='City / flame fronts and dust';parent.add(mesh);
 // Sort once across all sources to keep columns behind the fire when viewed
 // from the opposite sidewalk. The camera origin is local to the AT-12.
 let used=0;
 const list=Array.from({length:count},()=>new Float32Array(13));
 function puff(x,y,z,r,age,seed,kind,fade,sx=1,sy=1,hot=0){
  if(used>=count||fade<.006||r<.1)return;
  const a=list[used++];
  a[0]=x;a[1]=y;a[2]=z;a[3]=r;
  a[4]=age;a[5]=seed;a[6]=kind;a[7]=Math.min(fade,1);
  a[8]=sx;a[9]=sy;a[10]=hot;a[11]=0;
 }
 return {puff,flush(p){
  const dirty=list.slice(0,used);
  for(const a of dirty)a[12]=(a[0]-p.x-cam.position.x)**2+(a[1]-cam.position.y)**2+(a[2]-p.z-cam.position.z)**2;
  dirty.sort((a,b)=>b[12]-a[12]);
  for(let i=0;i<used;i++)for(let k=0;k<3;k++){
   const row=dirty[i],j=k*4;attrs[k].setXYZW(i,row[j],row[j+1],row[j+2],row[j+3]);
  }
  mesh.visible=used>0;g.instanceCount=used;
  if(used)for(const a of attrs)a.needsUpdate=true;
  used=0;
 }};
}

function streetFragments(parent,light,lights){
 const clouds=demolitionClouds(parent,light),puff=clouds.puff;
 const shader=new T.ShaderMaterial({uniforms,vertexShader:`
   attribute vec4 materialKey;
   varying vec4 alloy;
   varying vec3 n,P;
   void main(){
    vec4 v=modelMatrix*instanceMatrix*vec4(position,1.);
    alloy=materialKey;
    n=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
    P=v.xyz;
    gl_Position=projectionMatrix*viewMatrix*v;
   }`,fragmentShader:harborDay+streetShader+`
   uniform vec2 yardOffset;
   varying vec3 n,P;
   varying vec4 alloy;
   void main(){
    vec3 W=P+vec3(yardOffset.x,0.,yardOffset.y);
    vec3 N=normalize(n),V=normalize(cameraPosition-P);
    float range=length(cameraPosition-P);
    float sun=streetSun(W,N),NoL=max(0.,dot(N,sunSea));
    float grit=texture2D(noiseMap,vec2(W.x+W.y,W.z+W.y)*.477).r;
    float occlusion=mix(.42,1.,smoothstep(.03,2.4,W.y));
    vec3 lighting=vec3(.41,.47,.57)*(.68+.42*N.y)*occlusion*civicFill()+sun*vec3(2.14,1.87,1.56)*NoL*civicBeam();
    vec3 color=alloy.rgb*lighting*(.58+.91*grit);
    color+=fireBounce(W)*(.24+.52*NoL)*(.7+.4*grit);
    if(alloy.w>.5&&alloy.w<1.5){
      float F=pow(1.-max(.0,dot(N,V)),3.);
      vec3 R=reflect(-V,N);
      color+=vec3(.37,.71,.95)*(.16+F*.67)*(.68+.52*R.y);
      color+=vec3(4.8,5.2,6.5)*pow(max(0.,dot(R,sunSea)),27.)*sun*civicBeam();
    }
    if(alloy.w>1.5)color=alloy.rgb;
    gl_FragColor=vec4(harborHaze(color,-V,range),1.);
   }`});
 const tmp=new T.Object3D(),ink=new T.Color();
 function pile(geo,limit){
  const count=light?Math.ceil(limit*.61):limit;
  const data=new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('materialKey',data);
  const mesh=new T.InstancedMesh(geo,shader,count);
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;
  mesh.name='City / rubble and splinters';parent.add(mesh);
  let j=0;
  return {put(x,y,z,w,h,d,rx,ry,rz,color,type=0){
   if(j>=count||y< -1||w<=0)return;
   tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(rx,ry,rz,'YXZ');
   tmp.updateMatrix();mesh.setMatrixAt(j,tmp.matrix);
   ink.setHex(color);
   const k=type>1?4.7:1;
   data.setXYZW(j,ink.r*k,ink.g*k,ink.b*k,type);j++;
  },flush(){
   mesh.count=j;mesh.visible=j>0;
   if(j){data.needsUpdate=true;mesh.instanceMatrix.needsUpdate=true}j=0;
  }};
 }
 const concrete=pile(new T.BoxGeometry(),1480);
 const rubble=pile(new T.DodecahedronGeometry(.61,0),1060);
 const shard=pile(new T.TetrahedronGeometry(.77,0),1280);
 const stone=[0x777574,0x56565a,0x8b8982,0x65605c,0x968b7a,0x35343a];
 const rand=i=>{
  let a=Math.imul(i^0x4261fb,0x9e3779b1);a=Math.imul(a^(a>>>13),0x85ebca6b);
  return ((a^(a>>>15))>>>0)/4294967296;
 };
 // A physical impulse is evaluated by age; stopping or skipping a frame
 // doesn't reset the fragments. The same seed also fixes the resting pose.
 // Scale only airborne glass and masonry. The impulse also drives travel,
 // dust and light, so leave force and the seeded motion untouched.
 const fragmentScale=.75;
 function eject(x,y,z,nx,nz,age,seed,num,force){
  if(age<0)return;
  for(let j=0;j<num;j++){
   const i=seed+j*23;
   const glint=j%8===0,glass=j%4!==1&&!glint;
   const a=rand(i)*6.283;
   const power=(glint?14:5)+force*rand(i+1)*15;
   const dx=(nx*.63+Math.cos(a)*.88)*power,dz=(nz*.63+Math.sin(a)*.88)*power;
   const up=(rand(i+2)*16-1)*force;
   const floor=.14+rand(i+9)*.21;
   const land=(up+Math.sqrt(up*up+82*Math.max(.01,y-floor)))/41;
   const lag=age-land,dt=Math.min(age,land),drag=(1-Math.exp(-dt*1.4))/1.4;
   const b=Math.min(.36,Math.max(0,lag));
   const px=x+dx*(drag+b*.17),pz=z+dz*(drag+b*.17);
   const py=lag<0?y+up*age-20.5*age*age:floor+20.5*b*(.36-b);
   const r=(.19+rand(i+3)*.73)*force*fragmentScale;
   const tumble=rand(i+4)*4.7+(dt+b)*(rand(i+5)*12-5);
   if(glint){
    if(age<.66)shard.put(px,py,pz,.11,.089,.48+rand(i+7)*1.23,Math.atan2(41*dt-up,power),Math.atan2(dx,dz),0,0xff9c2c,2);
   }else if(glass){
    if(lag<1.1)shard.put(px,py,pz,r*.94,r*(lag<0?.63:.082),r*.21,tumble*(1-b/.36),a,tumble*1.1*(1-b/.36),0x4283a1,1);
   }else{
    rubble.put(px,py,pz,r*1.6,r*.7,r*1.1,tumble*.62,a,tumble*.46,stone[j%stone.length]);
   }
  }
 }
 function column(x,y,z,t,seed,scale,strength){
  if(t<0||strength<.01)return;
  const amount=light?6:9;
  for(let j=0;j<amount;j++){
   const u=4.05/amount,life=t-j*u;
   if(life<0)continue;
   const l=life%4.05,w=seed+Math.floor(life/4.05)*17+j;
   const x0=x+scale*(l*l*.87+Math.cos(w*3.37)*1.79);
   const z0=z+scale*(l*l*.43+Math.sin(w*2.65)*1.59);
   const fade=gaitSat(1.6*l)*(1-gaitEase((l-2)/2.05));
   puff(x0,y+scale*(2.5+8.9*l),z0,scale*(3.8+2.77*l),l,w,1,.88*fade*strength,1.03,1.24,Math.exp(-l*2));
  }
  for(let j=0;j<(light?4:7);j++){
   const l=(t*1.36+j*.31)%1;
   const a=j*4.31+seed;
   const r=scale*(1.65+1.5*rand(seed+j));
   puff(x+Math.cos(a)*scale*2.9,y+(.66+4.55*l)*scale,z+Math.sin(a)*scale*2.55,r,
    t*1.76,a,2,Math.sin(l*Math.PI)*strength,1,1.61,1.05-l*.49);
  }
  for(let j=0;j<(light?8:18);j++){
   const age=(t+j*.187)%2.42;
   const n=seed+j*54;
   shard.put(x+scale*(rand(n)*9-4+age*age),y+scale*(.4+(rand(n+2)*8+4)*age),z+scale*(rand(n+1)*8-4+age),
    .081,.22,.057,-.32,.4,-.29,0xff7e21,2);
  }
 }
 function ruin(b,t,seed){
  const u=gaitEase((t-.47)/.53);
  if(u<=0)return;
  // A low, continuous foundation and scorched piles frame a traversable
  // centre. The rubble is cosmetic and can't arrest a boost.
  const width=b.w*.86,depth=b.d*.87;
  const v=light?98:175;
  for(let i=0;i<v;i++){
   const k=i*71+seed;
   const rx=rand(k)*2-1,rz=rand(k+1)*2-1;
   const x=b.x+rx*(b.w+6),z=b.z+rz*(b.d+6);
   const edge=(Math.abs(rx)*.7+Math.abs(rz))*.59;
   const r=(.8+rand(k+2)*3.5)*(.6+.8*edge);
   const h=(.19+rand(k+3)*1.94)*u*Math.min(1,Math.abs(rz)*1.5+.1);
   const a=rand(k+4)*6.283;
   const color=stone[Math.floor(rand(k+6)*6)];
   if(i%3)rubble.put(x,h*.22,z,r*1.65,h,r,.19*rand(k+8),a,.15,color);
   else concrete.put(x,h*.4,z,r*1.2,h*.53,r*1.8,(rand(k+8)-.5)*.42,a,.1,color);
  }
  for(let i=0;i<16;i++){
   const k=seed+i*29,x=b.x+(2*rand(k)-1)*width,z=b.z+(i%2?1:-1)*depth*(.61+.47*rand(k+1));
   const h=u*(1.4+rand(k+2)*6),a=rand(k+3)-.5;
   concrete.put(x,.39*h,z,1.42,h,1.34,a,0,.33*a,0x6b6461);
   for(let j=0;j<3;j++)concrete.put(x+j*.33-.24-.13*h*a,.91*h,z+.48*h*a,.086,2.7*u,.086,a,j*.28,-a*.25-j*.13,0x3a2821);
   concrete.put(x,h*.34,z+1,8+rand(k+5)*5,.28,.44,.2,a*2.8,a,0x463a35);
  }
 }
 function fall(b,age,seed){
  const f=b.fall,t=gaitSat(age/f.duration),lag=age-f.duration;
  ruin(b,t,seed);
  // A wave of panes and slab fragments driven from the actual perimeter.
  const total=light?12:21;
  if(lag<4.2)for(let i=0;i<total;i++){
   const k=i*17+seed,side=i%4,sign=side>1?-1:1;
   const nx=side%2?sign:0,nz=side%2?0:sign;
   const x=b.x+(nx||rand(k)*2-1)*b.w,z=b.z+(nz||rand(k+1)*2-1)*b.d;
   const a=age-rand(k+2)*f.duration*.77;
   if(a<0)continue;
   const h=1.6+rand(k+3)*Math.min(f.story*.7,47);
   if(a<3.6)eject(x,h,z,nx,nz,a,k,light?9:17,1.44);
   if(a<3.8)puff(x+nx*a*3.7,h+a*2.94,z+nz*a*3.7,2.63+5.7*a,a,k,0,(1-gaitEase((a-.28)/3.45))*.87,1.35,.98,.61*Math.exp(-a*3.6));
  }
  const shock=lag+.26;
  if(shock>0&&shock<4.35)for(let i=0;i<total;i++){
   const k=seed+13*i;
   const angle=i/total*Math.PI*2;
   const u=Math.cos(angle),v=Math.sin(angle);
   const a=shock-.22*rand(k);
   if(a<0)continue;
   const scale=Math.min(b.w/Math.max(.001,Math.abs(u)),b.d/Math.max(.001,Math.abs(v)))+17*(1-Math.exp(-a*2.06));
   const x=b.x+u*scale,z=b.z+v*scale,r=3+10*(1-Math.exp(-1.94*a));
   puff(x,1.2+2.63*a,z,r,a,k,0,.89*(1-gaitEase((a-.46)/3.48)),1.18,.45+.28*rand(k+3),.63*Math.exp(-a*3));
   if(a<1.3)puff(x-3*u,2+a*2,z-3*v,7.4,a*1.8,7+k,2,.88*(1-gaitEase(a/1.28)),1,1.3,1.14-.54*a);
  }
  if(lag>-.31){
   const strength=1-gaitEase((lag-17)/13);
   for(let j=0;j<3;j++){
    const x=b.x+b.w*[.75,-.58,.29][j],z=b.z+b.d*[.53,.11,-.77][j];
    column(x,1.4,z,lag+.31,seed+j*127,j===0?1.36:.99,strength);
   }
  }
 }
 return (p,d)=>{
  for(const l of lights)l.set(0,0,0,0);
  let n=0;
  function lamp(x,y,z,power){
   if(n>=3||power<=.01)return;
   lights[n++].set(x,y,z,power*(.85+.15*Math.cos(p.time*29+n*4)));
  }
  for(let j=d.drops.length-1;j>=0;j--){
   const b=d.drops[j],h=b.fall,t=p.time-h.birth;
   if(Math.hypot(p.x-b.x,p.z-b.z)>374)continue;
   fall(b,t,63+b.lot*125);
   if(t<h.duration+.28)lamp(h.x,h.y,h.z,1.4);
   else lamp(b.x+b.w*.75,3,b.z+b.d*.53,1.43*(1-gaitEase((t-16)/15)));
  }
  for(let j=d.impacts.length-1;j>=0;j--){
   const h=d.impacts[j],t=p.time-h.birth;
   if(t<0||t>3.5||h.kind==='slab'||(h.kind==='prop'&&!cockpit.streetDetail)||Math.hypot(h.x-p.x,h.z-p.z)>246)continue;
   const hard=h.power>5,prop=h.kind==='prop',scale=hard?2.25:prop?.98:.73;
   eject(h.x,h.y,h.z,h.dx,h.dz,t,h.seed,hard?54:prop?13:light?7:13,scale);
   const age=t/scale;
   if(age<2.3)puff(h.x+h.dx*t*4,h.y+3*t,h.z+h.dz*t*4,(1.22+3.35*age)*scale,age,h.seed,0,.74*(1-gaitEase(age/2.3)),1,1,.93*Math.exp(-age*6));
   if(age<.39){
    puff(h.x+h.dx,h.y,h.z+h.dz,scale*(1.1+age*5),age,h.seed,2,.89*(1-age/.39),1,1,1.35-age);
    lamp(h.x+h.dx,h.y,h.z+h.dz,scale*.59*(1-age/.39));
   }
  }
  if(cockpit.streetDetail)for(const h of d.bent){
   if(h.fixture!=='car')continue;
   const t=p.time-h.birth;
   if(t<1.39||t>20||Math.hypot(p.x-h.x,p.z-h.z)>155)continue;
   const x=h.x+9.6*h.force*h.dx,z=h.z+9.6*h.force*h.dz;
   const intensity=1-gaitEase((t-8)/12);
   column(x,1.33,z,t-1.39,h.seed,.44,intensity);
   lamp(x,1.24,z,.71*intensity);
  }
  clouds.flush(p);
  for(const set of [shard,rubble,concrete])set.flush();
 };
}
