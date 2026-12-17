// Use the sampled hand, including the extended-leg rig and shoulder rotation.
// The fixed-step launch and the live discharge use the same local socket.
function pulseSocket(p,frame=lab.rig.sample(()=>p.pose,p.time)){
 const grip=frame.joints['grip-1'],elbow=frame.joints['elbow-1'];
 const tip=grip.clone().sub(elbow).normalize().multiplyScalar(.93).add(grip);
 const a=bodyYaw(p),s=Math.sin(a),c=Math.cos(a);
 return {x:p.x+tip.x*c+tip.z*s,y:tip.y,z:p.z+tip.z*c-tip.x*s};
}
// Shoulder lights sit on the two raised corners of the upper chassis.
// Follow torso lean rather than wrist motion. Only the flash stays attached.
function shoulderSocket(p,dir,frame=lab.rig.sample(()=>p.pose,p.time)){
 const local=new T.Vector3(3.63*dir,11.55+lab.rig.profile.dy,.24).applyMatrix4(frame.transforms.waist);
 const a=bodyYaw(p),s=Math.sin(a),c=Math.cos(a);
 return {x:p.x+local.x*c+local.z*s,y:local.y,z:p.z+local.z*c-local.x*s};
}
function dorsalSocket(p,dir){
 const frame=lab.rig.sample(()=>p.pose,p.time);
 const v=new T.Vector3(2.12*dir,10.84+lab.rig.profile.dy,-1.48).applyMatrix4(frame.transforms.waist);
 const a=bodyYaw(p),s=Math.sin(a),c=Math.cos(a);
 return {x:p.x+v.x*c+v.z*s,y:v.y,z:p.z+v.z*c-v.x*s};
}
// One instanced HDR pass for moving streaks, soft points and concentric shock rings.
// Endpoints are in the same world frame as the drones and the reflected deck.
function makePulses(parent){
 const geo=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(2,2);
 geo.setIndex(quad.index);geo.setAttribute('position',quad.attributes.position);
 const emptyTrail={combat:{ribbon:[]}};
 const cap=1792,attributes=['startSize','endKind','tintAlpha'].map(name=>{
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
    }else if(mode>=32.){
     // True annular front. The view only projects the emission plane.
     vec3 n=normalize(b-a);
     vec3 tangent=normalize(cross(abs(n.y)<.99?vec3(0.,1.,0.):vec3(1.,0.,0.),n));
     center+=(tangent*q.x+cross(n,tangent)*q.y)*startSize.w;
    }else center.xy+=q*startSize.w;
    gl_Position=projectionMatrix*vec4(center,1.);
   }`,
  fragmentShader:`
   varying vec2 q;varying vec4 tint;varying float mode;
   void main(){
    float r=length(q),a=0.,core=0.;
    if(mode< -1.){
     float t=q.x*.5+.5;
     // Feather both caps and narrow the source before the main column.
     float width=.37+.63*smoothstep(.0,.19,t);
     float feather=smoothstep(0.,.08,t)*(1.-smoothstep(.94,1.,t));
     float y=q.y/width+.029*sin(14.*t+mode)*sin(3.14159*t);
     float u=abs(y),speed=mode*2.+14.*t;
     float edge=.49+.045*sin(speed)+.023*cos(27.*t-speed);
     float strands=pow(.5+.5*cos(48.*y+speed+sin(4.*t)*1.7),5.);
     a=(exp(-5.2*y*y)*(.60+.51*strands)+.37*exp(-61.*abs(u-edge)))*feather;
     core=(1.06*exp(-36.*y*y)+.47*exp(-115.*abs(u-.24)))*feather;
    }else if(mode< -.2){
     a=exp(-6.*q.y*q.y);
     core=.46*exp(-32.*q.y*q.y);
    }else if(mode<.5){
     float t=q.x*.5+.5;
     float l=q.y/(.36+.64*t);
     a=(exp(-6.*l*l)+.18*exp(-2.6*l*l))*t;
     core=exp(-52.*l*l)*t*t;
    }else if(mode<1.5){
     a=exp(-6.*r*r)+.14*exp(-36.*abs(q.y)-4.*abs(q.x));
     core=exp(-40.*r*r);
    }else if(mode>=50.){
     float u=mode-50.,phi=atan(q.y,q.x);
     float d=.83-r,aa=max(.001,fwidth(r)*.67);
     float width=.003+.031/(1.+u*7.);
     float ridge=1.-smoothstep(width,width+aa,abs(d));
     float wake=smoothstep(.0,.01,d)*exp(-max(0.,d)*21.);
     float crests=pow(max(0.,.5+.5*cos(phi*79.+sin(18.*phi)*2.-u*7.+d*36.)),2.);
     a=.89*ridge+exp(-abs(d)*47.)*.74+wake*(.41+.73*crests);
     core=ridge*.88;
    }else if(mode>=40.){
     float t=mode-40.,phi=atan(q.y,q.x);
     float chop=sin(phi*9.+t*4.)*.61+cos(phi*15.-t*6.)*.39;
     float ray=pow(.5+.5*cos(phi*37.+2.7*chop+t*2.),6.);
     float rim=.84+.009*chop+.004*ray;
     float d=rim-r,aa=max(.004,fwidth(r)*.75);
     float broken=smoothstep(-.63,.57,cos(phi*5.-t*6.)+.54*chop);
     float crest=1.-smoothstep(.002,.009+aa,abs(d));
     float mist=exp(-13.*abs(d))*(.28+.24*chop+.24*ray);
     float wake=exp(-41.*abs(d-.092-.023*chop))*broken;
     float flare=smoothstep(.38,.75,r)*(1.-smoothstep(.84,.99,r))*ray;
     a=.76*crest+mist+.54*wake+.31*flare;
     core=crest*(.23+.44*broken);
     vec3 edge=mix(tint.rgb,vec3(1.2,.36,3.5),smoothstep(.016,.10,d));
     gl_FragColor=vec4((edge*a+vec3(2.,2.6,2.7)*core)*tint.a,1.);
     return;
    }else if(mode>=32.){
     // Detached cells use the same flat-topped hexagon as the finish.
     vec2 g=abs(q);
     float hex=max(g.y,dot(g,vec2(.8660254,.5)));
     float aa=max(.03,fwidth(hex)*.78);
     float inside=1.-smoothstep(.74-aa,.74+aa,hex);
     float rim=1.-smoothstep(.034,.061+aa,abs(hex-.687));
     float facet=smoothstep(-.16,.26,q.x+q.y*.58);
     float age=mode-32.;
     a=.84*rim+inside*(.093+.18*facet)*(1.-age);
     core=.34*rim*(1.-age);
    }else if(mode>20.){
     float ang=atan(q.y,q.x)+mode;
     float edge=.79+.08*sin(ang*5.)+.075*cos(ang*3.+r*8.);
     a=smoothstep(.0,.42,edge-r)*(.68+.32*sin(ang*4.+r*9.));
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
 // Energy is divided among the overlapping bursts. Only an accented
 // hit gets the wide halo, two shock fronts and long secondaries.
 const glow=[.077,.32,.81],ember=[2.42,.38,.035];
 const a0={x:0,y:0,z:0},a1={x:0,y:0,z:0};
 function point(out,b,vx,vy,vz,travel,fall=0){
  out.x=b.x+vx*travel;out.y=b.y+vy*travel-fall;out.z=b.z+vz*travel;
  return out;
 }
 function contact(h,dt,fx){
  if(h.aux){
   if(dt>.185)return;
   const fade=(1-dt/.185)**2*(fx?1:.55);
   if(h.fan){
    add(h,h,1.2+dt*21,3+dt*5,ice,.91*fade);
    add(h,h,3.5,1,violet,.94*fade);
   }else add(h,h,2.2,1,gold,.86*fade);
   add(h,h,.72,1,hot,1.3*fade);
   for(let j=0;j<5;j++){
    const theta=h.id*1.81+j*2.4,dx=Math.cos(theta),dy=Math.sin(theta),r=(.55+dt*19)*(1+.23*(j%2));
    point(a0,h,dx,dy,.36,r);point(a1,h,dx,dy,.36,r*.58);
    add(a1,a0,.11,0,hot,1.7*fade);
   }
   return;
  }
  const solid=h.target>=0,strong=solid&&h.hard;
  const t=strong?Math.max(0,dt-hitHold):dt;
  const time=t/(strong?.409:.268);
  if(time>=1)return;
  const fade=1-gaitEase(time),scale=strong?1:solid?.71:.53;
  const onset=strong?Math.min(1,dt*140):1;
  const core=scale*Math.exp(-dt*33);
  add(h,h,scale*5.1,1,gold,.78*core);
  add(h,h,scale*1.93,1,hot,1.41*core);
  if(strong){
   add(h,h,1.25+12.2*t,3+t*8,hot,.65*fade*fade);
   add(h,h,1.85+23*t,6-t*4,gold,.24*fade*fade);
  }else if(h.id%3===0)add(h,h,.6+t*14,3,hot,.38*fade);
  // A spray tilted back along the impact normal. The leading chips taper
  // under drag, the last embers fall, and the cloud remains in world space.
  const n=fx?(strong?30:10):5;
  const travel=u=>(1-Math.exp(-4.15*u))*.241;
  const t1=t+.013*onset,t0=Math.max(0,t1-(.032+.026*scale)*fade);
  const r1=travel(t1),r0=travel(t0);
  for(let k=0;k<n;k++){
   const ang=2.39996*k+h.id*1.107,z=Math.sin(4.33*k+h.id*.7),v=scale*(20+40*Math.cos(k*7.8+h.id)**2);
   const back=.54+.38*Math.sin(k*9.718);
   const vx=v*(Math.cos(ang)-back*h.dx),vy=v*(Math.sin(ang)+.19-back*h.dy),vz=v*(z-back*h.dz);
   const head=point(a0,h,vx,vy,vz,r1,13*t1*t1),tail=point(a1,h,vx,vy,vz,r0,13*t0*t0);
   if(head.y<0)continue;
   const w=(k%4===0?.233:.166)*(.52+.48*fade);
   add(tail,head,w,0,k%6===1?ice:k%3?gold:hot,fade*(strong?1.48:1.17));
   if(k%3===0)add(head,head,w*2.65,1,ember,.95*fade);
  }
  if(fx&&strong)for(let j=0;j<3;j++){
   const x=Math.cos(h.id+j*2.3),z=Math.sin(h.id+j*2.3);
   point(a0,h,x,1.2+j*.3,z,1+2*t);
   add(a0,a0,1.5+5*t,21+j+4*t,ember,.115*fade*fade);
  }
 }
 // Orient each hoop in the plane normal to the actual 3D discharge.
 const violet=[.79,.27,3.1],aqua=[.06,3.1,4.6],mint=[.36,1.8,2.7];
 const lerp3=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t});
 // The fronts expand at their original world positions. Staggered
 // attenuation lets the hand travel through the wake in a lateral slide.
 function pressureFront(w,index,now,fx){
  const t=(now-w.birth)/waveLife;
  if(t<0||t>=1||(!fx&&index))return;
  const spread=1-(1-t)**2.6;
  const power=[1,.65,.49][index];
  const r=.86+spread*(index?6.4:8.6);
  const fade=power*(1-gaitEase((t-.035)/.91));
  const a=w.origin,b=w.end;
  const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
  const length=Math.hypot(dx,dy,dz)||1,flat=Math.hypot(dx,dz)||1;
  const c=lerp3(a,b,(.27+1.8*spread)/length);
  add(c,b,r,40+t,index===1?ice:aqua,fade*(fx?1.07:.22));
  if(!fx)return;
  const ex=dz/flat,ez=-dx/flat;
  for(let j=0;j<(index?12:24);j++){
   const angle=j*2.39996+index*2.1,side=Math.cos(angle),up=Math.sin(angle);
   const along=.36*Math.sin(j*3.67+index);
   const x=side*ex+(up*ez*dy+along*dx)/length;
   const y=(up*flat+along*dy)/length;
   const z=side*ez+(-up*ex*dy+along*dz)/length;
   const span=.5+spread*(5.2+6.5*Math.sin(j*3.81)**2);
   point(a0,c,x,y,z,span);point(a1,c,x,y,z,span*(.6+t*.39));
   add(a1,a0,.061+.054*power,0,j%4===0?violet:ice,fade*1.25);
   if(!(j%3))add(a0,a0,.26,1,mint,fade*.94);
  }
 }
 function discharge(p,f,tip,fx,lamp,light){
  const b=f.beam,ready=f.chargeTicks===chargeLimit;
  const u=f.chargeTicks/chargeLimit,pre=b&&b.tick<beamDelay;
  const strength=pre?1:gaitEase(u),clock=p.time,level=fx?1:.42;
  if(strength>.02&&tip){
   const times=pre?1.42:1;
   const age=clock-f.readyAt;
   const pulse=ready?Math.exp(-age*8):0;
   const color=ready||pre?aqua:violet;
   add(tip,tip,1+1.9*strength,1,color,.115*strength*level);
   add(tip,tip,(1.12+.79*strength+.09*Math.cos(clock*15))*times,6+Math.sin(clock*6),color,.55*strength*level);
   if(pulse>.015)add(tip,tip,1.8+10*age,2+age*7,aqua,pulse*level);
   if(fx)for(let j=0;j<13;j++){
    const a=2.4*j+clock*3.1,q=(j*.618+clock*(1.83+.22*Math.sin(j)))%1;
    const r=(1-q)*strength*(2.6+1.7*Math.sin(j)**2)+.6;
    const x=Math.cos(a),y=Math.sin(a),z=.56*Math.cos(j*1.8);
    point(a0,tip,x,y,z,r);point(a1,tip,x,y,z,r+.44);
    add(a1,a0,.082,0,j%3?color:ice,strength*Math.sin(Math.PI*q));
   }
  }
  if(!b||!b.start)return;
  b.waves.forEach((w,j)=>pressureFront(w,j,clock,fx));
  const age=(b.tick-beamDelay)*rangeStep;
  const hold=beamLevel(age);
  const aim=b.exit||(b.target>=0?dronePoint(p,b.target):b.end);
  const source=tip||b.start;
  const wall=p.front&&(streetSight(p,source)||frontTrace(source,aim,.35,1,0,p.district));
  const end=wall||aim;
  if(hold>.001){
   const peak=Math.exp(-age*15);
   const pulse=.5+.5*Math.cos(32*age);
   const r=(2.83+.96*peak+.16*pulse)*Math.sqrt(hold);
   // Broad plasma sheath and a white moving core, both depth tested.
   add(source,end,r*1.49,-6-age*37,violet,.32*hold*level);
   add(source,end,r,-6-age*37,aqua,hold*(.89+.48*peak));
   add(source,source,r*1.55,1,ice,hold*.44*level);
   add(source,source,r*1.24,4+age*12,mint,hold*.68*level);
   lamp.set(source.x-p.x,source.y,source.z-p.z,hold*(3.22+1.7*peak)*level);
   const dx=end.x-source.x,dy=end.y-source.y,dz=end.z-source.z;
   const len=Math.hypot(dx,dy,dz)||1,flat=Math.hypot(dx,dz)||1;
   const ex=dz/flat,ez=-dx/flat;
   if(fx)for(let j=0;j<3;j++){
    const phase=(age*3.67+j*.333)%1;
    const c=lerp3(source,end,phase);
    const rad=(1.54+.93*Math.sin(phase*Math.PI)+.66*phase)*Math.sqrt(hold);
    const color=j===1?violet:mint;
    let prev;
    for(let k=0;k<=22;k++){
     const angle=k*Math.PI/11,x=rad*Math.cos(angle),y=rad*Math.sin(angle);
     const v={x:c.x+x*ex+y*ez*dy/len,y:c.y+y*flat/len,z:c.z+x*ez-y*ex*dy/len};
     if(k)add(prev,v,.105,-.5,color,.79*hold);
     prev=v;
    }
   }
   if(fx)for(let j=0;j<21;j++){
    const a=j*2.4+age*(j%2?2:-2),q=(age*(3.6+(j%4)*.66)+j*.38197)%1;
    const r=(3.3+.7*Math.sin(j))*Math.sqrt(hold);
    const k=lerp3(source,end,q),l=lerp3(source,end,Math.min(1,q+.18));
    const x=Math.cos(a)*ex+Math.sin(a)*ez*dy/len;
    const y=Math.sin(a)*flat/len,z=ez*Math.cos(a)-Math.sin(a)*ex*dy/len;
    point(a0,k,x,y,z,r);point(a1,l,x,y,z,r*.83);
    add(a0,a1,j%4?.12:.19,0,j%2?violet:mint,hold*(.83+.41*pulse));
   }
  }
  if(p.front&&(wall||b.wall)&&hold>.001){
   add(end,end,4.3,1,ice,hold);
   add(end,end,6.8,4+age,ember,.51*hold);
  }
  if(b.target>=0&&!wall){
   const end=b.exit?b.end:dronePoint(p,b.target);
   if(b.contacts)for(let j=1;j<b.contacts.length;j++){
    const q=b.contacts[j],u=gaitSat((age-.035*j)/.35);
    add(q,q,4+u*16,4+u,mint,(1-u)*level);
    add(q,q,6,1,ice,hold*level);
   }
   // Small recurring flares track the contact during sustain without
   // additional gameplay hits or repeated hit-stop.
   if(fx&&hold>0){
    const beat=(age*5.1)%1,fall=hold*(1-beat)**2;
    add(end,end,3.6+beat*8.2,4+beat,mint,fall);
    add(end,end,8.3,1,ember,fall*.74);
    for(let k=0;k<25;k++){
     const t=(age*3.65+k*.38197)%1;
     const a=2.39996*k+Math.floor(age*3.65+k*.38197);
     const x=Math.cos(a),y=Math.sin(a)+.16,z=.82*Math.sin(k*2.4);
     const d=8+5*Math.sin(k*9.3)**2;
     point(a0,end,x,y,z,d*t,1.5*t*t);
     point(a1,end,x,y,z,d*Math.max(0,t-.22),1.5*t*t);
     if(a0.y>0)add(a1,a0,.185,0,k%4?gold:aqua,hold*1.83*(1-t));
    }
   }
   const fade=1-gaitEase(age/.58);
   const h=b.end;
   if(hold>0)light.set(end.x-p.x,end.y,end.z-p.z,hold*4.45*level);
   add(end,end,5.9,1,hot,hold*1.55*level);
   add(end,end,3.3,1,ice,hold*1.16);
   add(h,h,2.6+age*24,4+age*9,aqua,fade*.82*level);
   add(h,h,1.35+age*21,3+age*7,hot,fade*.68*level);
   if(fx)for(let k=0;k<38;k++){
    const t=age-k%6*.023;
    if(t<=0)continue;
    const a=k*2.3999,vel=26+21*Math.sin(36*k);
    const x=Math.cos(a)*vel,y=Math.sin(a)*vel+4,z=vel*Math.sin(k*1.41);
    const at=u=>(1-Math.exp(-u*3.7))*.27;
    const t0=Math.max(0,t-.051);
    point(a0,h,x,y,z,at(t),16*t*t);point(a1,h,x,y,z,at(t0),16*t0*t0);
    if(a0.y>0)add(a1,a0,.23,0,k%3?hot:aqua,1.63*fade);
   }
  }
 }
 const rivalTrail=makeBladeRibbon(parent),ribbon=makeBladeRibbon(parent),rose=[4.4,.16,.44],sun=[5.2,1.4,.22];
 function drawBlade(p,f,fx,lamp,impact){
  ribbon(p,fx);
  const b=f.blade,e=f.ribbon[f.ribbon.length-1],t=p.time-f.cutAt;
  const heavy=b?.heavy||f.cutPower===32&&t<.26;
  if(e&&b&&b.id===e.id){
   const {base:a,tip:z,intensity:k}=e;
   const col=e.heavy?sun:ice;
   const width=(e.heavy?.96:.64)*Math.sqrt(k);
   add(a,z,width*2.6,-.5,e.heavy?rose:violet,.31*k);
   add(a,z,width,-.5,col,1.67*k);
   add(a,z,width*.34,-.5,hot,1.65*k);
   add(a,a,1.32,1,col,.77*k);
   add(z,z,1.55,1,col,k);
   lamp.set(a.x-p.x,a.y,a.z-p.z,k*2.4);
   if(fx){
    for(let l=1;l<8;l++){
     const q=(l*.38197+b.tick*.056)%1;
     const a0=lerp3(a,z,q),a1=lerp3(a,z,Math.min(1,q+.19));
     a1.y+=Math.sin(l*3.8+b.tick*.12)*.61;
     add(a0,a1,.17,0,l%2?col:hot,.89*k);
    }
    if(e.heavy&&b.tick<b.hit){
     const w=b.tick/b.hit;
     add(a,a,1+3*(1-w),7+w*6,sun,.73);
     for(let j=0;j<16;j++){
      const phi=j*2.4+w*2.5,d=1+((j*.68+w*2)%1)*4;
      point(a0,a,Math.cos(phi),Math.sin(phi),.62*Math.cos(j),d);
      add(a0,a,.079,0,j%2?sun:rose,.81*(1-w));
     }
    }
   }
  }
  if(t>=0&&t<.33&&f.cutTarget>=0){
   const h=dronePoint(p,f.cutTarget),power=(heavy?1:.65)*(fx?1:.38);
   const u=1-gaitEase(t/.33),edge=Math.exp(-18*t)*power;
   impact.set(h.x-p.x,h.y,h.z-p.z,5.2*power*u);
   add(h,h,heavy?8.1:5.5,1,heavy?rose:aqua,edge);
   add(h,h,1.36+t*(heavy?47:33),5+t*7,heavy?hot:ice,power*u*.93);
   if(fx)for(let j=0;j<(heavy?32:16);j++){
    const a=j*2.39996+f.cutHits,vel=20+46*Math.sin(j*1.44)**2;
    const x=Math.cos(a)*vel,y=Math.sin(a)*vel,z=.76*vel*Math.cos(4.7*a);
    const travel=1-Math.exp(-t*4.8);
    point(a0,h,x,y,z,travel*.217,17*t*t);
    point(a1,h,x,y,z,travel*(.123+.085*t/.33),17*t*t);
    add(a1,a0,.16,0,j%3?hot:heavy?rose:ice,power*u*1.74);
   }
  }
 }
 // Gold cores and a split coral wake give the optional volley a different
 // silhouette from the main cyan line. Preserve positions after impact.
 const wingCore=[5.2,2.3,.35],coral=[4.9,.30,.085],wingRose=[4.8,.13,.88],peach=[5.2,1.12,.50];
 // The short accents read as alternating flashes even against the bright sky.
 // The glow follows the moving casing while the streak is already in world space.
 function drawClose(p,b,age,fx){
  const gain=fx?1:.62;
  if(age<.127){
   const tip=p.auxSocket(p,b.dir,lab.frame);
   const flash=(1-gaitEase((age-.014)/.113))*gain;
   add(tip,tip,2.36,1,gold,.82*flash);
   add(tip,tip,.98,1,hot,2*flash);
   const a=bodyYaw(p),c=Math.cos(a),s=Math.sin(a),sign=b.dir;
   for(let k=0;k<5;k++){
    const x=sign*(.3+.48*Math.cos(k*1.46+b.id)),y=.65+.69*Math.sin(k*2.2+b.id),z=.55+1.6*(k%2);
    point(a0,tip,x*c+z*s,y,z*c-x*s,.85+age*4);
    add(a0,tip,.135,0,k&1?wingCore:hot,flash*1.35);
   }
   if(fx)add(tip,tip,.49+age*7,3,wingCore,.52*flash);
  }
  const path=b.trail;
  for(let i=1;i<path.length;i++){
   const from=path[i-1],to=path[i],fade=1-(p.time-to.t)/.095;
   if(fade<=0)continue;
   if(fx)add(from,to,.56,-.5,gold,.50*fade*fade);
   add(from,to,.096+.14*fade,-.5,hot,1.64*fade);
  }
  if(!b.hit)add(b.at,b.at,.79,1,hot,gain*1.22);
 }
 // The trailing window is measured in seconds, so a 30 Hz phone sees
 // the same continuous arc as a high-refresh monitor. Trim in world space.
 const fanTint=[aqua,[.065,.89,5.36],[1.53,.24,5.42]];
 function drawFan(b,age,fx){
  const path=b.trail,col=fanTint[b.lane],gain=fx?1:.65;
  const t=b.birth+age;
  for(let i=1;i<path.length;i++){
   const h=path[i],a=path[i-1],u=1-(t-h.t)/fanLife;
   if(u<=0)continue;
   const radius=.102+.275*Math.sqrt(u);
   if(fx)add(a,h,radius*3.45,-.5,col,.31*u*u);
   add(a,h,radius,-.5,col,1.31*u*gain);
  }
  if(b.hit)return;
  if(age<.145){
   const fade=1-age/.145;
   add(b.start,b.start,2.36,1,col,fade);
   add(b.start,b.start,1+age*11,2+age*17,col,gain*fade);
  }
  const h=b.at;
  add(h,h,1.93,1,col,gain*.96);
  add(h,h,.85,1,ice,1.5);
 }
 function drawWings(p,f,fx){
  for(const b of f.wings){
   const age=p.time-b.birth;if(age<0)continue;
   if(b.fan){if(b.lit)drawFan(b,age,fx);continue}
   const pos=b.at,t=age-b.wait;
   if(b.near){drawClose(p,b,age,fx);continue}
   const path=b.trail,life=b.follow?.174:.205;
   const core=b.echo?hot:b.follow?peach:wingCore,outer=b.echo?gold:b.follow?wingRose:coral;
   if(b.echo&&t<0&&age>.125){
    add(pos,pos,1.25-2.5*t,2+age*9,hot,(fx?.84:.35)*gaitEase((age-.125)/.14));
   }
   const gain=(fx?1:.56)*(b.follow?.74:1);
   for(let i=1;i<path.length;i++){
    const h=path[i],a=path[i-1];
    const u=1-(p.time-h.t)/life;
    if(h.t-a.t>.02||u<=.01)continue;
    const width=(b.follow?.159:.182)*(.28+.72*u);
    if(fx)add(a,h,width*3.6,-.5,outer,.42*u*u);
    add(a,h,width,-.5,core,gain*1.46*u);
   }
   if(b.hit)continue;
   const spark=t<0?0:Math.exp(-t*18),staged=t<0&&age>=.112;
   if(staged){
    const d=.65+.62*gaitEase(-t/.21);
    add(pos,pos,d,3+10*age,core,gain*.84);
    // A small faceted silhouette remains visible while the trail dies.
    for(let n=0;n<3;n++){
     const phi=n*2.094+age*(b.follow?-4.8:3.2);
     point(a0,pos,Math.cos(phi),.27,Math.sin(phi),.74);
     point(a1,pos,0,-1,0,.81);
     add(a1,a0,.124,-.5,core,gain*1.34);
    }
   }
   if(t>0&&t<.22){
    add(b.anchor,b.anchor,1+8*t,4+6*t,core,(1-t/.22)*gain);
   }
   add(pos,pos,(staged?1.38:1.7)+spark*(b.follow?1.15:1.8),1,outer,(.79+spark)*gain);
   add(pos,pos,.77+.26*spark,1,hot,1.6);
   if(age<.13)add(b.start,b.start,1.3,1,core,1-age/.13);
  }
 }
 function update(p){
  const f=p.combat,age=p.time-f.report,fx=cockpit.motion;
  count=0;
  const lamp=uniforms.pulseSource.value,impact=uniforms.pulseContact.value;
  uniforms.burstLight.value.w=lamp.w=impact.w=0;
  syncGuard(p,fx);
  rivalTrail(p.ace?.unit||emptyTrail,fx);
  if(p.mission?.approach)drawApproach(p,add,fx,impact);
  if(p.duel)drawDuel(p,add,fx);
  if(p.impact?.enabled)drawContacts(p,add,fx);
  const tip=f.raise>.02?(p.fireSocket||pulseSocket)(p,lab.frame):null;
  if(tip){
   const w=gaitEase(f.raise),flare=Math.exp(-age*44);
   const level=fx?1:.44;
   lamp.set(tip.x-p.x,tip.y,tip.z-p.z,w*(.11+level*flare*1.29));
   add(tip,tip,.55+.4*w,1,ice,.155*w+level*flare);
   add(tip,tip,.65*w,3,ice,.39*w);
   add(tip,tip,3.9,1,coolBlue,.72*level*flare);
   if(age<.11)add(tip,tip,.61+age*13,2+age*14,ice,.62*level*(1-age/.11));
   if(fx&&age<.065){
    for(let k=0;k<5;k++){
     const phi=1.25664*k+f.shots*1.581,span=(.94+.42*Math.sin(f.shots*.68+k*1.6))*(.83+age*12);
     point(a0,tip,Math.cos(phi),Math.sin(phi),Math.sin(k*.82),span);
     add(a0,tip,.117,0,ice,.77*Math.exp(-age*28));
    }
   }
  }
  for(const b of f.rounds){
   const dt=p.time-b.birth,fade=1-gaitEase((dt-b.life+.2)/.2);
   const span=Math.min(dt,b.id%4===1?.057:.043);
   let head=b,tail=a0;
   const count=dt-span<b.bend.duration?4:2;
   for(let j=1;j<=count;j++){
    pulseAt(tail,b,dt-span*j/count);
    const w=1-(j-.5)/count;
    add(tail,head,.61+w*.24,-.5,coolBlue,.44*w*fade);
    add(tail,head,.168+w*.16,-.5,b.id%4===1?hot:ice,1.24*w*fade);
    head=tail;tail=tail===a0?a1:a0;
   }
   add(b,b,1.09,1,ice,.87*fade);
  }
  for(const h of f.bursts){
   const t=p.time-h.birth,w=Math.exp(-t*30)*(h.hard?1.82:1.09)*(fx?1:.36);
   if(w>impact.w)impact.set(h.x-p.x,h.y,h.z-p.z,w);
   // The duel contact owns the broad spray. Retain only the small
   // round impacts so a sword hit never pays for two opaque showers.
   if(!p.impact?.enabled||!h.slash)contact(h,t,fx);
  }
  if(p.site)facilitySparks(p,add,fx,impact);
  if(p.arena)wreckSparks(p,add,fx,impact);
  discharge(p,f,tip,fx,lamp,impact);
  drawBlade(p,f,fx,lamp,impact);
  if(f.wings.length)drawWings(p,f,fx);
  mesh.visible=count>0;geo.instanceCount=count;
  if(count)for(const a of attributes)a.needsUpdate=true;
 }
 return {mesh,update};
}

// Sweep the recorded blade, not a screen-space arc. A single strip carries
// the leading rim, the translucent body, and the split inner filaments.
function makeBladeRibbon(parent){
 const n=32,geom=new T.BufferGeometry(),indices=[];
 const xyz=new T.BufferAttribute(new Float32Array(n*6),3);
 const param=new T.BufferAttribute(new Float32Array(n*8),4);
 for(let i=2;i<2*n;i+=2)indices.push(i-2,i-1,i,i,i-1,i+1);
 geom.setIndex(indices);geom.setAttribute('position',xyz);geom.setAttribute('arc',param);
 xyz.setUsage(T.DynamicDrawUsage);param.setUsage(T.DynamicDrawUsage);
 const material=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
  blending:T.AdditiveBlending,forceSinglePass:true,
  vertexShader:`
   attribute vec4 arc;
   varying vec4 v;
   void main(){v=arc;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,
  fragmentShader:`
   varying vec4 v;
   void main(){
    float u=v.x,a=v.y,k=v.z,h=v.w;
    float lit=smoothstep(.04,.49,u)*smoothstep(0.,.035,1.-u);
    float tail=(1.-smoothstep(.02,1.,a))*k;
    float rays=pow(.5+.5*cos(86.*u+2.25*sin(a*6.)-7.*a),8.);
    float spine=exp(-abs(u-.967)*72.)+.38*exp(-abs(u-.77)*95.);
    vec3 inner=mix(vec3(.28,.10,1.67),vec3(1.96,.025,.27),h);
    vec3 outer=mix(vec3(.07,2.6,4.4),vec3(4.5,1.04,.08),h);
    vec3 color=mix(inner,outer,smoothstep(.34,1.,u));
    float body=.08+.29*u*u+.16*rays+.94*spine;
    color=color*body+vec3(2.1,2.35,2.52)*spine;
    gl_FragColor=vec4(color*tail*lit,1.);
   }`
 });
 const ribbon=new T.Mesh(geom,material);
 ribbon.name='ARC / blade wake';ribbon.frustumCulled=false;ribbon.renderOrder=5;
 parent.add(ribbon);
 return (p,fx)=>{
  const events=p.combat.ribbon;let count=0,idx=0,last=-1;
  for(const e of events){
   const age=(p.time-e.t)/(e.heavy?.231:.172);
   if(age>=1)continue;
   if(last===e.id){
    const j=count*2,ids=geom.index.array;
    ids[idx++]=j-2;ids[idx++]=j-1;ids[idx++]=j;
    ids[idx++]=j;ids[idx++]=j-1;ids[idx++]=j+1;
   }
   last=e.id;
   xyz.setXYZ(count*2,e.base.x,e.base.y,e.base.z);
   xyz.setXYZ(count*2+1,e.tip.x,e.tip.y,e.tip.z);
   for(let i=0;i<2;i++)param.setXYZW(count*2+i,i,age,e.intensity*(fx?1:.28),+e.heavy);
   count++;
  }
  ribbon.visible=idx>0;
  if(idx){geom.setDrawRange(0,idx);geom.index.needsUpdate=xyz.needsUpdate=param.needsUpdate=true}
 };
}
