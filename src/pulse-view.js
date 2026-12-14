// Use the sampled hand, including the extended-leg rig and shoulder rotation.
// The fixed-step launch and the live discharge use the same local socket.
function pulseSocket(p,frame=lab.rig.sample(()=>p.pose,p.time)){
 const grip=frame.joints['grip-1'],elbow=frame.joints['elbow-1'];
 const tip=grip.clone().sub(elbow).normalize().multiplyScalar(.93).add(grip);
 const a=bodyYaw(p),s=Math.sin(a),c=Math.cos(a);
 return {x:p.x+tip.x*c+tip.z*s,y:tip.y,z:p.z+tip.z*c-tip.x*s};
}
// One instanced HDR pass for moving streaks, soft points and concentric shock rings.
// Endpoints are in the same world frame as the drones and the reflected deck.
function makePulses(parent){
 const geo=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(2,2);
 geo.setIndex(quad.index);geo.setAttribute('position',quad.attributes.position);
 const cap=128,attributes=['startSize','endKind','tintAlpha'].map(name=>{
  const a=new T.InstancedBufferAttribute(new Float32Array(cap*4),4);
  geo.setAttribute(name,a);a.setUsage(T.DynamicDrawUsage);return a;
 });
 const mat=new T.ShaderMaterial({
  transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
  vertexShader:`
   attribute vec4 startSize,endKind,tintAlpha;
   varying vec2 q;varying vec4 tint;varying float mode;
   void main(){
    mode=endKind.w;tint=tintAlpha;q=position.xy;
    vec3 a=(modelViewMatrix*vec4(startSize.xyz,1.)).xyz;
    vec3 b=(modelViewMatrix*vec4(endKind.xyz,1.)).xyz;
    vec3 center=a;
    if(mode<.5){
     vec2 v=b.xy*abs(a.z)-a.xy*abs(b.z);
     vec2 across=vec2(-v.y,v.x)/max(.0001,length(v));
     center=mix(a,b,q.x*.5+.5);
     center.xy+=across*q.y*startSize.w;
    }else center.xy+=q*startSize.w;
    gl_Position=projectionMatrix*vec4(center,1.);
   }`,
  fragmentShader:`
   varying vec2 q;varying vec4 tint;varying float mode;
   void main(){
    float r=length(q),a=0.,core=0.;
    if(mode<.5){
     float t=q.x*.5+.5;
     float l=q.y/(.36+.64*t);
     a=(exp(-6.*l*l)+.18*exp(-2.6*l*l))*t;
     core=exp(-52.*l*l)*t*t;
    }else if(mode<1.5){
     a=exp(-6.*r*r)+.14*exp(-36.*abs(q.y)-4.*abs(q.x));
     core=exp(-40.*r*r);
    }else{
     float ring=abs(r-.77);
     a=exp(-36.*ring)*(.52+.48*smoothstep(-.72,.42,sin(6.*atan(q.y,q.x)+mode)));
     core=exp(-100.*ring)*.25;
    }
    gl_FragColor=vec4((tint.rgb*a+vec3(2.7,2.4,2.3)*core)*tint.a,1.);
   }`
 });
 const mesh=new T.Mesh(geo,mat);
 mesh.name='PULSE / luminous filaments';mesh.frustumCulled=false;mesh.renderOrder=6;
 parent.add(mesh);
 const ice=[.12,2.5,5.4],coolBlue=[.045,.62,2.7],gold=[4.9,1.16,.095],hot=[4.1,2.65,.54];
 let count=0;
 function add(a,b,r,mode,color,intensity){
  if(count>=cap||intensity<.001||r<.001)return;
  attributes[0].setXYZW(count,a.x,a.y,a.z,r);
  attributes[1].setXYZW(count,b.x,b.y,b.z,mode);
  attributes[2].setXYZW(count,...color,intensity);count++;
 }
 function update(p){
  const f=p.combat,age=p.time-f.report;
  count=0;
  if(f.raise>.02){
   const tip=pulseSocket(p,lab.frame),w=gaitEase(f.raise),flare=Math.exp(-age*22);
   add(tip,tip,.45+.52*w,1,ice,.29*w+flare);
   add(tip,tip,.65*w,3,ice,.52*w);
   add(tip,tip,3.6,1,coolBlue,flare);
   if(age<.15)add(tip,tip,.78+age*12,2+age*11,ice,1-age/.15);
  }
  for(const b of f.rounds){
   const dt=p.time-b.birth,fade=1-gaitEase((dt-b.life+.2)/.2);
   const span=Math.min(dt,.105),a={x:b.x-b.vx*span,y:b.y-b.vy*span,z:b.z-b.vz*span};
   add(a,b,1.12,0,coolBlue,.48*fade);add(a,b,.39,0,ice,fade);
   add(b,b,1.47,1,ice,fade);
  }
  for(const h of f.bursts){
   const t=p.time-h.birth,scale=h.target<0?.58:1,power=scale*(1-gaitEase(t/.38));
   add(h,h,5*scale,1,gold,1.4*Math.exp(-t*17)*scale);
   add(h,h,1.8*scale,1,hot,1.5*Math.exp(-t*12)*scale);
   add(h,h,(1+16*t)*scale,2+t*7,hot,power*.83);
   for(let k=0;k<20;k++){
    const a=2.39996*k+h.id*2.86,z=Math.sin(4.23*k+h.id),v=scale*(14+12*Math.cos(k*9.3)**2);
    const pos=u=>{const d=v*(1-Math.exp(-u*4))*.25;
     return {x:h.x+Math.cos(a)*d,y:h.y+Math.sin(a)*d-u*u*10,z:h.z+z*d}};
    add(pos(Math.max(0,t-.045)),pos(t),.11+.1*power,0,k%3?gold:ice,power);
   }
  }
  mesh.visible=count>0;geo.instanceCount=count;
  if(count)for(const a of attributes)a.needsUpdate=true;
 }
 return {mesh,update};
}
