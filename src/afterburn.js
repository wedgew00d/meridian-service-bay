// Short-lived ribbons follow the two real nozzle exits in world space.
// The first segment bends with the jet, the older knots keep their own drift.
function makeWake(){
 const cap=72;
 const strips=pack.mounts.filter(m=>!m.small).map(m=>{
  const geo=new T.BufferGeometry(),indices=[];
  for(let i=0;i<cap-1;i++){
   const a=i*2;indices.push(a,a+1,a+2,a+2,a+1,a+3);
  }
  geo.setIndex(indices);
  for(const name of ['position','flow'])geo.setAttribute(name,
   new T.BufferAttribute(new Float32Array(cap*6),3).setUsage(T.DynamicDrawUsage));
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({
   side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   vertexShader:`attribute vec3 flow;
    varying vec3 F;
    void main(){F=flow;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
   fragmentShader:`varying vec3 F;
    void main(){
     float width=F.x+.14*sin(16.*F.y),v=F.y;
     float weight=F.z*(1.-smoothstep(.0,1.,v));
     float w=max(0.,1.-width*width);
     vec3 core=vec3(.39,1.52,2.45)*exp(-45.*width*width);
     vec3 halo=vec3(.084,.38,.85)*w*w;
     float twist=.68+.32*sin(24.*v+width*3.);
     gl_FragColor=vec4((halo+core*twist)*weight,1.);
    }`
  }));
  mesh.material.forceSinglePass=true;mesh.frustumCulled=false;mesh.renderOrder=4;
  pack.flames.add(mesh);return {m,mesh,geo,history:[]};
 });
 const project=(v,w,out)=>{
  const q=v.clone().applyMatrix4(cam.matrixWorldInverse),depth=-q.z;
  q.applyMatrix4(cam.projectionMatrix);
  out.set(.5+.5*q.x,.5+.5*q.y,depth,w);
 };
 let prev=null;
 return function update(p){
  const u=uniforms,enabled=!!(p?.field&&cockpit.motion);
  u.heatClock.value=enabled?p.time:-1;
  for(const [i,{m,mesh,geo,history}] of strips.entries()){
   mesh.visible=false;
   if(!p?.field||prev!==p||history.length&&(p.time<history[0].t||p.time-history[0].t>.145))history.length=0;
   if(!p?.field)continue;
   const dir=V(0,0,1).applyQuaternion(m.jet.quaternion);
   const thrust=m.U.power.value;
   const life=.36;
   project(m.jet.position,thrust,u.jetA.value[i]);
   project(m.jet.position.clone().addScaledVector(dir,4.6+thrust*2.62),cam.projectionMatrix.elements[5],u.jetB.value[i]);
   if(!history.length||p.time>history[0].t){
    const origin=m.jet.position.clone().add(V(p.x,0,p.z));
    history.unshift({origin,t:p.time,dir,power:gaitSat((thrust-.29)*1.92)*gaitSat(p.v/17)});
    while(history.length>cap||p.time-history[history.length-1].t>life)history.pop();
   }
   if(!enabled||history.length<2||!history.some(x=>x.power>.02))continue;
   mesh.visible=true;
   const pos=geo.attributes.position,flow=geo.attributes.flow;
   const path=history.map(h=>{
    const a=(p.time-h.t)/life;
    return V(-p.x,0,-p.z).add(h.origin).addScaledVector(h.dir,.93+2.12*(1.-Math.exp(-a*6)));
   });
   let oldSide;
   for(let j=0;j<path.length;j++){
    const here=path[j],h=history[j],age=(p.time-h.t)/life;
    const tangent=path[Math.min(path.length-1,j+1)].clone().sub(path[Math.max(0,j-1)]);
    const side=tangent.cross(cam.position.clone().sub(here)).normalize();
    if(oldSide&&side.dot(oldSide)<0)side.negate();oldSide=side;
    const width=(.54-.31*age)*(.6+.4*h.power);
    for(let k=0;k<2;k++){
     const sign=k?1:-1,q=here.clone().addScaledVector(side,width*sign);
     pos.setXYZ(2*j+k,q.x,q.y,q.z);
     flow.setXYZ(2*j+k,sign,age,.72*h.power);
    }
   }
   geo.setDrawRange(0,6*(path.length-1));pos.needsUpdate=flow.needsUpdate=true;
  }
  prev=p;
 };
}
