// Independent rigid attachments. Local +Z is the exhaust axis. The boxes
// bound the luminous volume; no transparent billboards or light sprites.
function makeBoostPack(){
 const root=new T.Group(),flames=new T.Group(),mounts=[];
 scene.add(root);root.add(flames);root.name='AT-12 / vector pack';
 const flux=uniforms.boostFlux.value,zone=uniforms.boostZone.value;
 const plumeBox=new T.BoxGeometry(2.8,2.8,8.6).translate(0,0,4.3);
 const aperture=new T.CircleGeometry(.458,36);
 const vs=`
 varying vec3 E,P;
 varying vec2 H;
 void main(){
  P=position;
  mat3 basis=mat3(modelMatrix);
  E=(cameraPosition-modelMatrix[3].xyz)*basis/dot(basis[0],basis[0]);
  H=vec2(modelMatrix[3].y,basis[2].y);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`;
 const fs=`
 uniform highp sampler3D field3;
 uniform float t,power,phase,reverse,styleID;
 varying vec3 E,P;
 varying vec2 H;
 float noise3(vec3 p){return textureLod(field3,p,0.).r;}
 void main(){
  vec3 ray=normalize(P-E);
  vec3 iv=1./(sign(ray+1e-7)*max(abs(ray),vec3(.00001)));
  vec3 span=max((vec3(-1.4,-1.4,0.)-P)*iv,(vec3(1.4,1.4,8.6)-P)*iv);
  float end=min(span.x,min(span.y,span.z));
  float lengthJet=1.05+7.02*power;
  float inc=end/22.;
  vec3 sum=vec3(0.);
  for(int i=0;i<22;i++){
   vec3 q=P+ray*(float(i)+.5)*inc;
   float z=q.z,f=z/lengthJet;
   if(f>1.04||z<0.||H.x+H.y*z<.02)continue;
   vec3 u=vec3(q.xy*.59,z*.112-t*.89+phase);
   float n=noise3(u)+.44*noise3(u*2.8+vec3(.42,t*.12,0.))-.72;
   float flow=t*15.-z*4.7+phase*25.;
   vec2 swirl=vec2(sin(flow),cos(flow*.94));
   float r=length(q.xy+.65*f*swirl*n);
   float streak=sin(atan(q.y,q.x)*11.+n*6.+z*.68);
   float edge=.66+.34*smoothstep(-.62,.55,streak);
   float shock=.5+.5*cos(z*5.85-1.8*sqrt(z+.02)+.52*sin(t*23.));
   float width=(.39-.146*shock+.247*n)*(1.0-.62*f);
   float fade=1.-smoothstep(.25,.98,f-n*.42);
   float core=exp(-2.2*r*r/max(.001,width*width));
   float shell=exp(-17.*abs(r-width))*(.34+.66*shock);
   float hot=exp(-7.*r*r/(.45+f))*(.43+2.1*shock)*exp(-z*.28);
   vec3 hue=mix(vec3(.026,.38,1.38),vec3(1.4,.38,.052),reverse);
   float flame=core*3.28+shell*1.86*edge+hot*.61;
   if(styleID>1.5)flame=mix(flame,2.7*smoothstep(.9,1.04,flame),.54);
   vec3 c=hue*(flame*max(.13,1.+1.62*n)+.23*exp(-3.*r*r-z*.17));
   c+=mix(vec3(.55,1.,1.23),vec3(1.,.84,.49),reverse)*core*(1.13+7.3*shock*shock);
   sum+=c*fade*inc;
  }
  gl_FragColor=vec4(sum*power*1.35,1.);
 }`;
 const face=`
 varying vec3 P;
 uniform float t,power,heat,reverse;
 void main(){
  float r=length(P.xy)/.458;
  float arc=.5+.5*cos(atan(P.y,P.x)*16.+t*2.);
  float rings=exp(-abs(r-.75)*39.)+.48*arc*smoothstep(.84,.88,r);
  vec3 tint=mix(vec3(.079,.73,1.42),vec3(1.5,.5,.083),reverse);
  vec3 c=vec3(.018,.025,.035)+vec3(1.4,.24,.022)*heat*(rings+.16)+tint*(.08+power*4.)*(rings+exp(-r*r*2.4));
  gl_FragColor=vec4(c,1.);
 }`;
 for(const s of [-1,1])for(const small of [false,true]){
  const size=small?.52:1;
  const U={t:uniforms.tm,styleID:uniforms.look,field3:uniforms.turbulence,phase:{value:s*.33+(small?.63:0)},
    reverse:{value:0},power:{value:0},heat:{value:0}};
  const base=new T.Group();root.add(base);base.scale.setScalar(size);
  begin();
  const drum=(z,r,l,c,k,n=16,b=r)=>local(0,0,z,Math.PI/2,0,0,()=>tube(0,0,0,r,l,c,k,n,b));
  drum(-.15,.52,1.13,iron,1,16,.59);
  drum(-.21,.604,.12,steel,2);
  drum(.05,.616,.103,ink,1);
  drum(.23,.559,.08,copper,2);
  drum(.494,.539,.4,black,1);
  for(let j=0;j<16;j++){
   const a=j*tau/16;
   local(0,0,0,0,0,a,()=>{
    shell(0,.575,.355,.178,.117,j%2?.54:.62,j%2?iron:steel,1,.039);
    box(0,.65,.49,.101,.024,.159,j%4?charcoal:ochre,1);
    if(!(j%2))shell(0,.624,-.32,.346,.143,.51,j%4?ash:ceramic,0,.054);
   });
  }
  finish('segmented exhaust shroud',base);
  const disc=new T.Mesh(aperture,new T.ShaderMaterial({uniforms:U,vertexShader:vs,fragmentShader:face}));
  disc.position.z=.70;base.add(disc);
  const jet=new T.Mesh(plumeBox,new T.ShaderMaterial({uniforms:U,vertexShader:vs,fragmentShader:fs,transparent:true,
   depthWrite:false,blending:T.AdditiveBlending}));
  jet.frustumCulled=false;flames.add(jet);
  mounts.push({base,jet,U,s,size,small});
 }
 const axial=V(0,0,1);
 function update(){
  const f=lab.frame,b=lab.active&&f?.gait?.boost;
  uniforms.jumpFx.value.set(0,0,0,0);
  flux.set(0,0,0,0);root.visible=!!b;
  if(!b)return;
  const {drive,glide,brake,heat,wake,impact}=b;
  const glow=lab.exhaust?Math.min(1,drive+.33*glide+.14*heat):0;
  const reverse=lab.exhaust?brake:0;
  flux.set(glow,reverse,lab.wash&&!lab.pilot?wake:0,lab.wash?impact:0);
  const j=f.gait.jump;
  // x = vertical excursion, y = front radius, z = expansion time, w = jump mode.
  if(j)uniforms.jumpFx.value.set(j.height,j.radius,Math.max(0,j.wave),1);
  const m=model.root.matrixWorld;
  zone.set(m.elements[12],m.elements[14],m.elements[8],m.elements[10]);
  for(const {base,jet,U,s,size,small} of mounts){
   const position=small?V(s*(lab.rig.profile.centres.ankle[0]+(lab.rig.profile.slim?.90:1.08)),lab.rig.profile.slim?.906:1.05,.01).applyMatrix4(f.transforms['ankle'+s])
     :V(s*1.16,9.51+lab.rig.profile.dy,-2.012).applyMatrix4(f.transforms.waist);
   base.position.copy(position.applyMatrix4(m));
   const direction=j?
    (small?V(s*.29,-1,-.16+.55*brake):V(s*.19-.12*j.bank,-1,-.21-.33*drive+.12*brake)):
    small?V(s*.24,-.55-.36*glide,-.96+brake*2.6):V(s*.142,-.32-.16*drive,-1);
   // Forward-pointing exhaust belongs to the ankle pods. A dorsal nozzle
   // swept forward would pass through the trunk when braking in mid-air.
   if(b.lateral!==undefined){
    direction.set(s*.22+b.lateral*(small?.82:1.17),-.39-.62*(1.-Math.abs(b.forward)),
      small?-b.forward+brake*.63:Math.min(-.22,-b.forward));
   }
   if(small&&b.brake>0&&b.counterZ!==undefined){
    // The pods fire into the incoming velocity even during a hull turn.
    direction.x+=b.counterX*1.65;direction.z+=b.counterZ*1.76;
   }
   if(b.climb)direction.y-=.92*b.climb;
   if(b.vector){
    if(small||b.vector>0)direction.z-=1.72*b.vector;
    else direction.x-=s*.33*b.vector;
   }
   if(b.reverseAxis<0){
    if(small)direction.z*=-1;
    else direction.set(s*.36,-1,-.18);
   }
   direction.transformDirection(m);base.quaternion.setFromUnitVectors(axial,direction);
   jet.position.copy(base.position).addScaledVector(direction,size*.703);
   jet.scale.setScalar(size);jet.quaternion.copy(base.quaternion);
   U.power.value=small?Math.max(reverse,.83*glow*(1-brake)):glow*(1-.77*brake);
   U.heat.value=lab.exhaust?Math.min(1,heat*.72+impact*.94):0;
   U.reverse.value=small?brake:0;
   jet.visible=U.power.value>.025;
  }
 }
 return {update,root,flames,mounts};
}
