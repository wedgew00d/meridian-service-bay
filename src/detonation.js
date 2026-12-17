// The six actual dorsal foils and four red housings leave the rig at its
// release transform. The same trajectories feed the heat and smoke passes.
function burstPaths(h){
 if(h.paths)return h.paths;
 const yaw=new T.Quaternion().setFromAxisAngle(V(0,1,0),h.yaw),paths=[];
 const origin=V(h.x,0,h.z),r=h.frame;
 const launch={...h,y:h.base};
 for(let j=0;j<10;j++){
  const wing=j<6,i=wing?j:j-6,s=i<(wing?3:2)?-1:1,lane=i%(wing?3:2);
  const m=wing?wingMount(launch,s,r,lane):podMount(r,s,lane);
  const q=yaw.clone().multiply(m.rot),pivot=wing?V(s*2.65,.1,0):V(0,0,0);
  const at=m.pos.applyQuaternion(yaw).add(origin).add(pivot.clone().applyQuaternion(q));
  const key=73*j+h.seed,rnd=k=>wreckHash(key+k);
  const dir=h.yaw+s*(.61+1.38*lane+.51*rnd(9));
  const speed=(wing?29:22)+rnd(1)*20;
  const vel=V(Math.sin(dir)*speed,(wing?9-lane*8:14-23*lane)+rnd(2)*16,Math.cos(dir)*speed);
  const axis=V(.5-rnd(4),.5-rnd(5),.5-rnd(6)).normalize();
  const hit=h.sky?Infinity:(vel.y+Math.sqrt(vel.y*vel.y+94*Math.max(.1,at.y-.58)))/47;
  paths.push({q,at,vel,pivot,axis,hit,s,spin:(6+12*rnd(10))*s,span:.23+.22*rnd(12),
   life:1.67+.46*rnd(8),lag:.008+.052*rnd(7)});
 }
 return h.paths=paths;
}
function burstPosition(d,t,v){
 const u=Math.max(0,t-d.hit);
 const coast=(1-Math.exp(-1.94*(Math.min(t,d.hit)+.37*u)))/1.94;
 v.copy(d.at).addScaledVector(d.vel,coast);
 v.y=u>0?.58+Math.max(0,23.5*u*(d.span-u)):d.at.y+d.vel.y*t-23.5*t*t;
 return v;
}
function makeRivalDebris(root,kit){
 const mat=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{heat:{value:0}},
  vertexShader:`
   attribute vec3 form,tint;
   attribute float kind;
   varying vec3 enamel,face;
   void main(){
    float k=kind-20.;
    enamel=k>2.5?vec3(.029,.01,.01):k>.5?tint*.45:vec3(.47,.01,.03)*(.32+tint.g);
    face=normalize(normalMatrix*form);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec3 enamel,face;
   uniform float heat;
   void main(){
    vec3 n=normalize(face);
    float light=.22+.84*max(0.,dot(n,vec3(-.42,.84,.31)));
    float edge=pow(1.-abs(n.z),3.);
    gl_FragColor=vec4(enamel*light+edge*vec3(.19,.27,.38)+heat*vec3(2.9,.54,.025)*(.045+.95*edge),1.);
   }`});
 const pieces=[...kit.fans,...kit.pods].map(part=>{
  const m=new T.Mesh(part.geometry,mat);
  m.name='CARMINE / separated '+part.name;m.visible=false;root.add(m);return m;
 });
 const offset=V(),v=V();
 return (p,h)=>{
  const t=h?p.time-h.birth:-1;
  const active=h&&cockpit.motion&&t>=0&&t<2.15;
  mat.uniforms.heat.value=active?Math.exp(-3.9*t):0;
  const paths=active&&burstPaths(h);
  for(const [j,m] of pieces.entries()){
   const d=paths&&paths[j],age=d?t-d.lag:-1;
   m.visible=age>=0&&age<d.life;
   if(!m.visible)continue;
   const shrink=1-gaitEase((age-d.life+.32)/.32);
   m.quaternion.setFromAxisAngle(d.axis,d.spin*Math.min(age,d.hit+d.span)).multiply(d.q);
   m.scale.set(d.s*shrink,shrink,shrink);
   const center=burstPosition(d,age,v);
   // A tumbling foil must rest on its low end, even when almost vertical.
   offset.copy(d.pivot).multiplyScalar(shrink).applyQuaternion(m.quaternion);
   if(!h.sky)center.y=Math.max(center.y,Math.abs(offset.y)+.17);
   m.position.set(center.x-h.x,center.y,center.z-h.z).sub(offset);
  }
  return !!active;
 };
}
// Hot core, a lateral pair, then a rising cluster. All lobes expand relative
// to the burst point. The outer layer cools before the interior does.
function rivalClouds(h,age,put,fx,trail){
 if(age<0||age>2.25)return;
 if(!fx&&age>1.59)return;
 const n=fx?42:12;
 for(let i=0;i<n;i++){
  const k=h.seed+37*i,r=wreckHash(k),a=2.4*i+.77;
  const core=i<5,side=i>=5&&i<18;
  const lag=core?.009*i:side?.072+.138*r:.211+.213*r;
  const t=age-lag;
  if(t<0)continue;
  const life=trail?1.44+.71*r-lag:.89+.24*r-lag;
  if(t>=life)continue;
  const spread=1-Math.exp(-6.7*t),j=wreckHash(k+1),u=wreckHash(k+4);
  const radius=(fx?1:.51)*(core?3.5:side?10.1:12.2)*(.53+.72*j)*spread;
  const tier=core?0:side?-1.5+3.8*j:1.7+6.7*u;
  const lift=(tier+Math.sin(a*3.1)*radius*.42)*spread+(.76+u)*t*(core?4.1:2.85);
  const size=(fx?1:.58)*(core?9.3:side?7.6:5.52)*(.82+.51*u)*(.27+.73*spread)+t*1.9;
  const heat=(core?1.03:side?.77+.23*j:.37+.52*j)*(1-gaitEase((t-.035)/(.56+.32*u)));
  const alpha=gaitEase(t/.056)*(.86-.16*gaitEase(t/.64))*(1-gaitEase((t-.12)/(life-.12)));
  put(h.x+Math.sin(a)*radius+1.63*t,Math.max(1.72,h.y+lift),h.z+Math.cos(a)*radius,
   size,t,heat,k,alpha);
 }
 if(!fx||!trail)return;
 const v=V();
 for(const [i,d] of burstPaths(h).entries()){
  // The smoke follows the position history, never the current tip.
  for(let j=0;j<5;j++){
   const at=age-d.lag-j*.058-.015;
   if(at<0||at>Math.min(d.hit,.78))continue;
   const f=j/5;
   burstPosition(d,at,v);
   put(v.x,v.y+f*.66,v.z,.48+.91*f+.21*(i%2),f*.36,.89*(1-f)*(1-gaitSat(at/.74)),
    17*i+5*at,.73*(1-.54*f)*(1-gaitEase((at-.32)/.46)));
  }
 }
}
// Use two expanding rings at different heights. Keep the central hot flash
// brief so silhouettes and the slower, high-contrast smoke remain visible.
function rivalFlash(h,t,add,fx,impact,p){
 if(!fx||t<0||t>2.14)return;
 const gain=1,ivory=[5.7,3.31,1.11],gold=[5.4,1.23,.047],red=[3.6,.23,.006];
 // The second flare lights the pilot and deck past the initial contact flash.
 const energy=3.9*Math.exp(-5.4*t)+1.86*Math.exp(-5*Math.abs(t-.305))+.59*Math.exp(-6*Math.abs(t-.625));
 uniforms.burstLight.value.set(h.x-p.x,h.y+2.4*t,h.z-p.z,energy*(1-gaitEase((t-.71)/.62)));
 const w=9.6*Math.exp(-6*t)+3.9*Math.exp(-10*Math.abs(t-.235));
 if(gain*w>impact.w)impact.set(h.x-p.x,h.y,h.z-p.z,w*gain);
 const up={x:h.x,y:h.y+1,z:h.z};
 if(t<.92){
  const ring=t/.92;
  add(h,up,4+40*(1-(1-ring)**2.35),40+ring,gold,1.23*(1-ring)**3.35*gain);
  const flare=gain*Math.exp(-13*t);
  add(h,h,14+7*t,1,ivory,1.69*flare);
  add(h,h,13+8*t,1,gold,.59*gain*Math.exp(-3.3*t));
  if(fx&&t<.27){
   const r=8+123*t,c=Math.cos(h.yaw),s=Math.sin(h.yaw);
   add({x:h.x-r*c,y:h.y,z:h.z+r*s},{x:h.x+r*c,y:h.y,z:h.z-r*s},.246,-.5,ivory,1.74*flare);
  }
 }
 const u=(t-.122)/1.04;
 if(u>0&&u<1&&!h.sky&&h.base<12){
  const deck={x:h.x,y:.37,z:h.z};
  add(deck,up,1+32*(1-(1-u)**2.4),40+u,gold,(1-u)**2.23*1.12*gain);
 }
 const v=V(),b=V();
 for(const [i,d] of burstPaths(h).entries()){
  const a=t-d.lag;
  if(a<0)continue;
  if(a<Math.min(.88,d.hit)){
   burstPosition(d,a,v);burstPosition(d,Math.max(0,a-.076),b);
   const k=1-gaitEase((a-.25)/.63);
   add(b,v,.41*k,0,gold,.98*k);add(v,v,1.18*k,1,red,.96*k);
  }
  const tap=a-d.hit;
  if(tap>=0&&tap<.25){
   burstPosition(d,d.hit,v);v.y=.24;
   add(v,v,1.79,1,gold,.9*(1-tap/.25)**2);
   for(let j=0;j<6;j++){
    const angle=j*2.4+i,r=tap*(15+3*j);
    b.set(v.x+Math.sin(angle)*r,v.y+tap*(5+j-23*tap),v.z+Math.cos(angle)*r);
    add(v,b,.084,0,gold,.94*(1-tap/.25)**2);
   }
  }
 }
}
function burstCamera(p,camera){
 const a=p.ace,t=p.time-a.finish;
 const mix=gaitEase((t-.22)/.49);
 if(!mix)return;
 // Keep the explosion clear of the pilot's shoulder, including at long range.
 const c=a.burst||cockpitCenter(a.unit);
 const v=V(c.x-p.x,c.y+(a.burst?0:1.43),c.z-p.z).sub(camera.position)
  .applyQuaternion(camera.quaternion.clone().invert());
 if(v.z<-.5){
  const slope=Math.tan(camera.fov*Math.PI/360);
  const side=Math.atan(Math.min(.55,camera.aspect*.302)*slope);
  const offset=Math.atan2(v.x,-v.z)-side;
  camera.rotateY(-mix*Math.max(-.39,Math.min(.39,offset)));
  camera.rotateX(mix*Math.max(-.27,Math.min(.27,Math.atan2(v.y,-v.z)-Math.atan((.072+.15*gaitEase(1.25-camera.aspect))*slope))));
 }
 if(!a.burst)return;
 const age=p.time-a.burst.birth;
 const hit=Math.sin(24*age)*Math.exp(-6*age);
 camera.translateZ(.99*hit);
 camera.rotateX(.017*hit);
 camera.rotateZ(.016*Math.sin(34*age)*Math.exp(-7*age));
}
