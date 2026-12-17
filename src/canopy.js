// CITY FRONT / zelkova. Instanced branch forks and lobes describe the
// silhouette from every direction. Outer leaf sprays taper away with distance.
// The tiny repeatable texture encodes individual leaf values, never a tree.
function zelkovaNoise(seed){
 return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
}
function leafSpray(){
 const size=512,canvas=document.createElement('canvas');
 canvas.width=canvas.height=size;
 const ctx=canvas.getContext('2d'),rand=zelkovaNoise(3702);
 for(let i=0;i<460;i++){
  const x=rand()*size,y=rand()*size,theta=rand()*6.283;
  const l=17+rand()*30,w=l*(.26+rand()*.25),col=Math.floor(74+rand()*171);
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
   const u=x+dx*size,v=y+dy*size;
   if(u< -60||v< -60||u>size+60||v>size+60)continue;
   ctx.setTransform(Math.cos(theta),Math.sin(theta),-Math.sin(theta),Math.cos(theta),u,v);
   ctx.fillStyle='rgb('+col+','+Math.floor(rand()*100+110)+',0)';
   ctx.beginPath();ctx.moveTo(-l*.47,0);ctx.quadraticCurveTo(-w,-w*1.13,l*.58,0);
   ctx.quadraticCurveTo(-w*.26,w*1.08,-l*.47,0);ctx.fill();
   ctx.strokeStyle='rgba(245,239,180,.41)';ctx.lineWidth=1.15;
   ctx.beginPath();ctx.moveTo(-l*.52,0);ctx.lineTo(l*.28,0);ctx.stroke();
  }
 }
 const tex=new T.CanvasTexture(canvas);
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=2;
 return tex;
}
// All branch instances in a crown share the same obstruction factor.
// Testing fragments separately would carve a round hole through a tree.
const treeViewVertex=`
 uniform float streetEye;
 varying float treeVisibility;
 float crownVisibility(float offset){
  if(cameraPosition.y<0.)return 1.;
  vec3 v=(modelMatrix*instanceMatrix*vec4(0.,offset,0.,1.)).xyz-cameraPosition;
  vec3 ray=vec3(0.,streetEye,0.)-cameraPosition;
  float h=length(instanceMatrix[1].xyz);
  float k=clamp(dot(v,ray)/max(dot(ray,ray),.01),0.,1.);
  float gap=length(v-k*ray)-h*.405;
  return smoothstep(.96,4.7,gap);
 }
`;
const treeViewFragment=`
 varying float treeVisibility;
 void treeFade(){
  if(treeVisibility<.999){
   float d=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
   if(treeVisibility<=d)discard;
  }
 }
`;
function streetGrove(parent,plan,light){
 const root=new T.Group();root.name='Zelkova / layered crowns';parent.add(root);
 const mat=new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader:treeViewVertex+`
  attribute vec3 canopy;
  varying vec3 p,n,data;
  varying vec2 st;
  uniform float seaTime;
  void main(){
   treeVisibility=crownVisibility(.668);
   vec4 v=instanceMatrix*vec4(position,1.);
   float wave=sin(v.x*.68+v.z*.24+seaTime*1.93)+.6*sin(v.z*2.-seaTime*2.84);
   if(canopy.x>.5)v.xz+=vec2(.044,.016)*wave*canopy.y;
   n=normalize(mat3(instanceMatrix)*normal);
   p=(modelMatrix*v).xyz;
   data=canopy;
   data.z+=.115*sin(instanceMatrix[3].x*3.532+instanceMatrix[3].z*.635);
   st=uv;
   gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`,fragmentShader:weatherBlock+streetShader+treeViewFragment+`
   uniform sampler2D leafInk;
   uniform vec2 yardOffset;
   varying vec3 p,n,data;
   varying vec2 st;
   void main(){
    treeFade();
    float d=length(cameraPosition-p);
    vec3 W=p+vec3(yardOffset.x,0.,yardOffset.y);
    vec3 normal=normalize(n),L=sunSea;
    float sun=streetSun(W+L*(data.x<.5?.41:1.68),normal);
    float wrap=max(0.,dot(normal,L)*.68+.32);
    vec3 c;
    if(data.x<.5){
     float ridge=.8+.2*cos(st.x*55.+sin(st.y*7.));
     c=vec3(.102,.071,.048)*ridge*(.57+2.14*sun*wrap)*data.z;
    }else{
     bool edge=data.x>1.5;
     vec4 ink=texture2D(leafInk,st);
     if(edge){
      vec2 q=fract(st)-.5;
      float cut=1.-smoothstep(.21,.51,length(q));
      float distanceFade=1.-smoothstep(55.,105.,d);
      if(ink.a*cut*distanceFade<.46)discard;
     }
     float up=clamp(data.y,0.,1.);
     float shade=.39+.61*smoothstep(.21,.84,up);
     float fine=(.32+1.06*ink.r)*(.75+.28*ink.a);
     float gold=clamp(.14+data.z*.72+normal.y*.13+.29*ink.g,.04,1.);
     vec3 leaf=mix(vec3(.032,.118,.023),vec3(.281,.474,.037),gold);
     vec3 sky=vec3(.294,.414,.622)*(.73+.33*normal.y);
     float trans=pow(max(0.,dot(normalize(p-cameraPosition),L)),3.3);
     c=leaf*(sky+vec3(1.68,1.48,1.085)*sun*(.095+wrap+.64*trans))*fine*shade;
     c+=vec3(.098,.119,.009)*sun*pow(max(0.,dot(normal,L)),3.)*ink.r;
     if(edge)c*=1.11;
    }
    c*=mix(civicFill(),civicBeam(),.63*sun*wrap);
    if(data.x>.5){
     float rim=pow(1.-abs(dot(normal,normalize(p-cameraPosition))),3.);
     c+=seaWeather.w*vec3(.098,.176,.224)*rim*wrap;
     c+=seaWeather.z*vec3(.024,.036,.057)*rim;
    }
    gl_FragColor=vec4(harborHaze(c,normalize(p-cameraPosition),d),1.);
   }
  `});
 uniforms.leafInk={value:leafSpray()};
 const hull=new T.IcosahedronGeometry(1,0);
 const models=[],slots=3,rd=zelkovaNoise(6717);
 const tmp=new T.Object3D();
 const cardRange=light?79:111;
 function geometry(){
  const pos=[],norm=[],coords=[],info=[],indices=[];
  const put=(p,n,u,v,t,vary)=>{
   const i=pos.length/3;
   pos.push(p.x,p.y,p.z);norm.push(n.x,n.y,n.z);
   coords.push(u,v);info.push(t,p.y,vary);
   return i;
  };
  function limb(a,b,base,end,sides){
   const up=b.clone().sub(a).normalize();
   const axis=V(0,0,1).cross(up).normalize(),side=up.clone().cross(axis);
   const off=pos.length/3;
   for(let j=0;j<=sides;j++){
    const angle=2*Math.PI*j/sides;
    const n=axis.clone().multiplyScalar(Math.cos(angle)).addScaledVector(side,Math.sin(angle));
    put(a.clone().addScaledVector(n,base),n,j/sides,0,0,.78);
    put(b.clone().addScaledVector(n,end),n,j/sides,1,0,1.12);
    const k=off+2*j;
    if(j<sides)indices.push(k,k+2,k+1,k+1,k+2,k+3);
   }
  }
  function mass(at,r,stretch,tint){
   const base=pos.length/3;
   const g=hull.attributes;
   for(let i=0;i<g.position.count;i++){
    const n=V().fromBufferAttribute(g.position,i);
    const k=.95+.14*Math.sin(n.x*15+n.z*11+at.y*10+n.y*8);
    const p=at.clone().add(V(n.x*r*k,n.y*r*k*stretch,n.z*r*k));
    const N=V(n.x+.76*p.x,n.y+.94*(p.y-.45),n.z+.76*p.z).normalize();
    put(p,N,g.uv.getX(i)*3.5,g.uv.getY(i)*2.25,1,tint);
    indices.push(base+i);
   }
  }
  function tuft(at,n,r,tint){
   // Tangent patches fold at a raised centre. Adjacent leaf groups see
   // different normals and parallax, including from directly overhead.
   const c=at.clone().addScaledVector(n,r*.84);
   const a=n.clone().cross(Math.abs(n.y)>.9?V(1,0,0):V(0,1,0)).normalize();
   const b=n.clone().cross(a);
   const base=put(c.clone().addScaledVector(n,r*.27),n,.5,.5,2,tint);
   for(let j=0;j<4;j++){
    const l=(j===1||j===2)?1:-1,k=j>1?1:-1;
    const v=a.clone().multiplyScalar(l*r*.85).addScaledVector(b,k*r*.94);
    const N=n.clone().addScaledVector(v,3.6).normalize();
    put(c.clone().add(v),N,l*.5+.5,k*.5+.5,2,tint);
    indices.push(base,base+1+j,base+1+((j+1)%4));
   }
  }
  function finish(){
   const mesh=new T.BufferGeometry();
   for(const [key,values,size] of [['position',pos,3],['normal',norm,3],['uv',coords,2],['canopy',info,3]])
    mesh.setAttribute(key,new T.Float32BufferAttribute(values,size));
   mesh.setIndex(indices.slice());mesh.computeBoundingSphere();
   for(const a of [pos,norm,coords,info,indices])a.length=0;
   return mesh;
  }
  const foot=V(0,-.018,0),mid=V((rd()-.5)*.022,.238,(rd()-.5)*.026);
  const fork=V(.02,.356,-.018);
  limb(foot,mid,.028,.017,7);limb(mid,fork,.018,.013,6);
  const tips=[];
  for(let j=0;j<7;j++){
   const angle=j*2.4+rd()*.8;
   const point=(u,y)=>V(Math.cos(angle)*u,y,Math.sin(angle)*u);
   const joint=point(.094+rd()*.05,.43+rd()*.125);
   const tip=point(.175+rd()*.113,.57+rd()*.16);
   limb(j<3?mid:fork,joint,.013,.009,5);
   limb(joint,tip,.009,.003,4);
   tips.push([tip,.103+rd()*.077,.28+.4*rd()]);
   const high=point(.093+rd()*.092,.75+rd()*.107);
   if(j%2===0)limb(joint,high,.008,.002,4);
   tips.push([high,.131+rd()*.07,.44+.39*rd()]);
  }
  tips.push([V(.009,.683,-.003),.23,.44],[V(.008,.87,.02),.147,.72]);
  for(const [pt,r,col] of tips)mass(pt,r,.74+.42*rd(),col);
  const main=finish();
  for(const [pt,r,col] of tips){
   for(let k=0;k<(light?5:9);k++){
    const a=rd()*6.283,y=rd()*1.82-.82,v=Math.sqrt(1-y*y);
    const n=V(v*Math.cos(a),y,v*Math.sin(a));
    tuft(pt,n,r*(.81+.48*rd()),col+.16*rd());
   }
  }
  const fringe=finish();
  // Keep a simple solid silhouette beyond the high-detail districts.
  // No billboard rotates towards the player, even outside the combat area.
  limb(foot,V(.01,.54,0),.025,.013,4);
  for(let i=0;i<3;i++){
   const a=i*2*Math.PI/3;
   mass(V(.134*Math.cos(a),.641,.134*Math.sin(a)),.298,.87,.48);
  }
  mass(V(0,.808,0),.273,.88,.68);
  return [main,fringe,finish()];
 }
 for(let i=0;i<slots;i++){
  const [main,fine,simple]=geometry(),items=[];
  for(let j=i;j<plan.trees.length;j+=slots){
   const [x,z,h,k]=plan.trees[j];
   const w=h*(.83+k*.22);
   tmp.position.set(x,.85,z);tmp.rotation.y=6.28*k;
   tmp.scale.set(w,h,w*(.86+.22*rd()));tmp.updateMatrix();
   items.push({x,z,m:tmp.matrix.clone()});
  }
  const [core,twig,far]=[main,fine,simple].map(geometry=>{
   const layer=new T.InstancedMesh(geometry,mat,items.length);
   layer.instanceMatrix.setUsage(T.DynamicDrawUsage);
   layer.frustumCulled=false;layer.count=0;
   root.add(layer);return layer;
  });
  models.push({core,twig,far,items});
 }
 hull.dispose();
 let px=Infinity,pz=Infinity;
 function update(p){
  if(!root.visible||Math.hypot(px-p.x,pz-p.z)<3)return;
  px=p.x;pz=p.z;
  for(const {core,twig,far,items} of models){
   core.count=twig.count=far.count=0;
   for(const t of items){
    const d=Math.hypot(t.x-p.x,t.z-p.z);
    const main=d<(light?195:285)?core:far;
    main.setMatrixAt(main.count++,t.m);
    if(d<cardRange+32)twig.setMatrixAt(twig.count++,t.m);
   }
   for(const layer of [core,twig,far]){
    layer.visible=layer.count>0;layer.instanceMatrix.needsUpdate=true;
   }
  }
 }
 // Freeze the complete canopy into the static sun atlas regardless of
 // where the player was standing when the A/B toggle was pressed.
 return {root,update,shadows(on){
  if(!root.visible)return;
  if(!on){const p={x:px,z:pz};px=Infinity;update(p);return}
  for(const {core,twig,far,items} of models){
   twig.visible=far.visible=false;core.visible=true;core.count=items.length;
   items.forEach((t,i)=>core.setMatrixAt(i,t.m));core.instanceMatrix.needsUpdate=true;
  }
 }};
}
