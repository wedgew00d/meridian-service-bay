const canvas=document.querySelector('#view');
const renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',alpha:false});
// Keep the preview visible on a WebGL 2 device that cannot link a required shader.
renderer.debug.onShaderError=(gl,program,vs,fs)=>{
 console.error(gl.getProgramInfoLog(program),gl.getShaderInfoLog(vs),gl.getShaderInfoLog(fs));
 throw Error('Unable to link the hangar shader');
};
renderer.setPixelRatio(1);renderer.info.autoReset=false;
const hdr=renderer.extensions.has('EXT_color_buffer_float');
const scene=new T.Scene(),cam=new T.PerspectiveCamera(43.5,1,.089,225),mirrorCam=cam.clone();
const lampCam=new T.OrthographicCamera(-18,18,18,-18,.1,78);
lampCam.position.set(-10.2,34,-11.7);lampCam.lookAt(0,4,0);lampCam.updateMatrixWorld();
function target(w,h,depth,mips){
 let rt=new T.WebGLRenderTarget(w,h,{type:hdr&&mips?T.HalfFloatType:T.UnsignedByteType,generateMipmaps:mips,minFilter:mips?T.LinearMipmapLinearFilter:T.NearestFilter,magFilter:mips?T.LinearFilter:T.NearestFilter});
 if(depth)rt.depthTexture=new T.DepthTexture(w,h,T.UnsignedIntType);
 return rt;
}
function textureNoise(){
 const n=512, data=new Uint8Array(n*n*4);
 const rr=Array.from({length:n*n},()=>rand());
 function grid(x,y,s){
   let a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b;
   u=u*u*(3-2*u);v=v*v*(3-2*v);
   let g=(a,b)=>rr[(a%s)+(b%s)*n];return (1-u)*((1-v)*g(a,b)+v*g(a,b+1))+u*((1-v)*g(a+1,b)+v*g(a+1,b+1))
 }
 for(let b=0;b<n;b++)for(let a=0;a<n;a++){
  let i=b*n+a; data[i*4]=255*rr[i];let f=0,t=.442;for(let j=0;j<6;j++){let s=8<<j;f+=t*grid(a/n*s,b/n*s,s);t*=.58}
  data[i*4+1]=Math.min(255,f*251);data[i*4+3]=255;
 }
 const tex=new T.DataTexture(data,n,n);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;return tex;
}
const capture=target(8,8,true,true),reflection=target(8,8,false,true),shadows=target(2048,2048,true,false);
const airTarget=new T.WebGLRenderTarget(2,2,{depthBuffer:false,type:hdr?T.HalfFloatType:T.UnsignedByteType,minFilter:T.NearestFilter,magFilter:T.NearestFilter});
const trailVectors=()=>({value:Array.from({length:32},()=>new T.Vector4())});
const uniforms={
 ...seaUniforms(),seaMode:{value:0},...scarUniforms(),guardPulse:{value:new T.Vector3()},guardA:{value:new T.Vector4()},guardB:{value:new T.Vector4()},
 pulseSource:{value:new T.Vector4(0,0,0,0)},pulseContact:{value:new T.Vector4(0,0,0,0)},burstLight:{value:new T.Vector4()},yardOffset:{value:new T.Vector2()},trailCount:{value:0},rangeMode:{value:0},trailA:trailVectors(),trailB:trailVectors(),
 jumpFx:{value:new T.Vector4()},boostFlux:{value:new T.Vector4(0,0,0,0)},boostZone:{value:new T.Vector4()},labActive:{value:0},padA:{value:new T.Vector4()},padB:{value:new T.Vector4()},padHeights:{value:new T.Vector2()},
 ventAge:{value:-5},startClock:{value:-1},powerSpin:{value:0},eyeLight:{value:new T.Vector2()},busPoint:{value:V()},eyePoint:{value:V()}};
for(const [key,value] of Object.entries({...lightField(),finalPass:1,plateMarks:plateWear(),deckFX:1,wetPower:1,grainPower:1,alloyPower:1,runwayPower:1,useMS:1,shotFocus:18,manualFocus:0,airSize:new T.Vector2(),airRT:airTarget.texture,airModel:1,steamPower:1,dustPower:1,hazePower:1,turbulence:airField(),tm:0,look:0,hasMirror:1,mirrorPass:0,atmo:1,ao:1,quality:1,lightFX:1,ev:.785,nearZ:cam.near,farZ:cam.far,
 fullBay:1,legend:serviceInk(),transfers:labelMap(),smap:shadows.depthTexture,noiseMap:textureNoise(),sunVP:new T.Matrix4().multiplyMatrices(lampCam.projectionMatrix,lampCam.matrixWorldInverse),
 mirrorVP:new T.Matrix4(),worldFromClip:new T.Matrix4(),reflectMap:null,pixels:new T.Vector2(),image:capture.texture,dep:capture.depthTexture,eye:cam.position}))uniforms[key]={value};
const vapour=plumeCache(),wind=crossDraft();
uniforms.windField={value:wind.texture};uniforms.draft={value:0};
uniforms.phaseMix=vapour.mixTime;
for(const [k,value] of Object.entries({field:vapour.tex,volumeOn:1,jetPower:1,rollPower:1,flowShade:1,
 inkOn:1,inkWidth:1,celBands:1,celLight:1,celTint:1}))uniforms[k]={value};
const surface=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:frag,side:T.DoubleSide});
const shadowMat=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide});
const screen=new T.Scene(),outCam=new T.OrthographicCamera(-1,1,1,-1,0,1);
screen.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({vertexShader:screenV,fragmentShader:post,uniforms,depthTest:false,depthWrite:false})));
const atmosphere=new T.Scene(),specks=dustCloud();
atmosphere.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({vertexShader:screenV,fragmentShader:airFS,uniforms,depthTest:false,depthWrite:false})));
const optics=makeOptics();
const bay=construct(),legacyHead=buildLegacyAtlas(),model=buildAtlas();
const works=fitout(bay);
const flightKit=makeLoadout(),flightSkin=makeFlightSkin(),slimSkin=makeSlimSkin();
const legacyRoot=legacyHead.parent;
const restMatrix=new T.Matrix4().makeRotationY(-model.root.rotation.y);
for(const [key,value] of Object.entries({
 outlineMap:pressTools(),scores:abrasion(),shellField:proximity(model),
 inRestPose:restMatrix,strip:0,useLevel:1,diagnostic:0
}))uniforms[key]={value};
const metalFinish=new T.ShaderMaterial({uniforms,vertexShader:unitVS,
 fragmentShader:frag.split('void main(){')[0]+unitFS,side:T.DoubleSide});
function assignFinish(legacy){
 model.root.traverse(obj=>{if(obj.isMesh){obj.material=legacy?surface:metalFinish;obj.layers.enable(1)}});
}
assignFinish(false);
for(const group of [flightKit.root,flightSkin.root,slimSkin.root])group.traverse(m=>{if(m.isMesh)m.material=metalFinish});
let revision='full';
function setVariant(next){
 uniforms.strip.value=Number(next==='frame');
 revision=next;legacyRoot.visible=next==='old';model.root.visible=!legacyRoot.visible;
 model.skins.visible=next!=='frame';
 lastShadow=-1000;dirty=true;
}
legacyRoot.visible=false;
begin();box(0,0,0,195,195,195,black,12);
const orbit=finish('world');
let lastShadow=-1;
const lamps=bayHalos();
const bridgeDetails=scene.getObjectByName('works:bridge');
const {crane,arms,cart,deck,ceiling,sun}=bay;
const service=makeService(),outlets=ventHardware();
const pack=makeBoostPack();
const updateWake=makeWake();
function animate(t){
 uniforms.tm.value=t;outlets.visible=!!uniforms.volumeOn.value;
 for(const head of [model.head,legacyHead]){
 head.rotation.z=0;head.rotation.y=Math.sin(t*.414)*.3-.1;
 head.rotation.x=.023+.04*Math.cos(t*.392);
 }
 // Move the entire bridge as one assembly including the work lamp and tackle.
 const lift=1.5*uniforms.finalPass.value;
 const travelZ=1.62*uniforms.finalPass.value;
 bay.bridge.position.z=bridgeDetails.position.z=travelZ;
 crane.position.z=-7.66+travelZ;
 if(lift!==crane.position.y)lastShadow=-1000;
 bay.bridge.position.y=bridgeDetails.position.y=crane.position.y=lift;
 crane.position.x=7.875+2.26*Math.sin(.174*t);
 for(let {s,boom,jib,gondola} of arms){
  // Keep the motion test lane clear of the parked lift carriages.
  boom.parent.visible=!(lab.active&&lab.index>=13);
  boom.rotation.z=.124*Math.sin(.456*t+s*.931);
  jib.rotation.z=-.193*Math.sin(.456*t+s*.931)+.127*Math.sin(.691*t);
  gondola.rotation.z=-jib.rotation.z-boom.rotation.z;
  const light=(s<0?uniforms.liftWest:uniforms.liftEast).value;
  if(boom.parent.visible)gondola.localToWorld(light.set(-.261,-1.37,.78));
  else light.set(0,-150,0);
 }
 works.bundle.obj.visible=!!(works.mask&4)&&!(lab.active&&lab.index>=13);
 if(works.bundle.obj.visible)works.bundle.update();
 cart.position.set(9.08*Math.sin(t*.201-1.4),0,-11.67);
 uniforms.cargoLamp.value.copy(cart.position).y=1.19;
 uniforms.bridgeLamp.value.copy(crane.position).add(_v.set(0,13.9,1.8));
 cart.rotation.y=Math.cos(t*.201-1.4)<0?-1.57:1.57;
 service.update(t);pack.update();
 if(lab.pilot?.field)flightKit.sync(lab.pilot,lab.frame);
}
function sync(){
 cam.updateProjectionMatrix();cam.updateMatrixWorld();
 uniforms.worldFromClip.value.multiplyMatrices(cam.matrixWorld,cam.projectionMatrixInverse);
}
function render(t,force=false){
 animate(t);sync();updateWake(lab.pilot);renderer.info.reset();
 const field=lab.pilot?.field&&!lab.pilot.fitHangar&&cockpit.yard,world=field?field.yard:scene;
 lamps.visible=false;
 if(force||lab.active||Math.abs(t-lastShadow)>.158){
   lastShadow=t;
   orbit.visible=deck.visible=ceiling.visible=sun.visible=false;
   if(field)field.horizon.visible=field.sky.visible=false;
   pack.flames.visible=false;service.fx.visible=false;world.overrideMaterial=shadowMat;renderer.setRenderTarget(shadows);renderer.render(world,lampCam);world.overrideMaterial=null;service.fx.visible=true;pack.flames.visible=true;
   if(field)field.horizon.visible=field.sky.visible=true;
   orbit.visible=deck.visible=ceiling.visible=sun.visible=true;
 }
 lamps.visible=!!(uniforms.rig.value&&uniforms.finalPass.value&&uniforms.lightFX.value&&uniforms.cinema.value);
 if(uniforms.hasMirror.value&&!uniforms.diagnostic.value&&!lab.pilot?.sky){
  mirrorCam.position.copy(cam.position);mirrorCam.position.y*=-1;
  const v=cam.getWorldDirection(V());v.y*=-1;
  const u=V(0,1,0).applyQuaternion(cam.quaternion);u.y*=-1;
  mirrorCam.up.copy(u);mirrorCam.lookAt(v.add(mirrorCam.position));mirrorCam.projectionMatrix.copy(cam.projectionMatrix);
  mirrorCam.updateMatrixWorld();
  uniforms.mirrorVP.value.multiplyMatrices(mirrorCam.projectionMatrix,mirrorCam.matrixWorldInverse);
  uniforms.reflectMap.value=null;deck.visible=false;if(field)field.floor.visible=false;
  renderer.setRenderTarget(reflection);renderer.render(world,mirrorCam);
  if(field)field.floor.visible=true;
  deck.visible=true;uniforms.reflectMap.value=reflection.texture;
 }
 cam.layers.set(uniforms.diagnostic.value?1:0);
 const develop=optics.prepare();
 const particlesInScene=develop&&uniforms.airModel.value&&uniforms.rig.value&&uniforms.atmo.value&&uniforms.dustPower.value>0;
 if(particlesInScene)scene.add(specks);
 renderer.setRenderTarget(capture);renderer.render(world,cam);
 if(particlesInScene)scene.remove(specks);
 if(uniforms.airModel.value&&uniforms.rig.value&&uniforms.atmo.value&&!uniforms.diagnostic.value){
  if(!field&&!develop&&uniforms.dustPower.value>0){
   renderer.autoClear=false;
   try{renderer.render(specks,cam)}finally{renderer.autoClear=true}
  }
  if(!field&&uniforms.volumeOn.value&&uniforms.steamPower.value>0){vapour.sample(t);uniforms.draft.value=projection.active?0:wind.update(t)}
  renderer.setRenderTarget(airTarget);renderer.render(atmosphere,outCam);
 }
 if(develop)optics.develop();
 else{renderer.setRenderTarget(null);renderer.render(screen,outCam)}
}
// Aperture scatter at actual lamp sockets. The depth test hides each fragment
// behind solid objects, including the AT-12. No screen-space light locations.
function bayHalos(){
 const pos=[],tint=[],scale=[];
 function source(x,y,z,r,c){pos.push(x,y,z);scale.push(r);tint.push(...c)}
 const gold=[1,.293,.038],red=[1,.018,.006],cold=[.43,.68,1.];
 for(const s of [-1,1]){
  for(let z=-20;z<25;z+=2.21)source(s*5.94,.096,z,1.05,gold);
  for(let y of [3,9.6,16.2]){
   for(let x of [6,12])source(s*x,y,-22.33,2.09,red);
   for(let z of [-11,-5,1,7])source(-17.19,y,z,1.42,red);
  }
  for(let i=0;i<6;i++)source(16.09,1.65+i*3.11,-8+8.71*s,1.61,gold);
  for(let z of s<0?[-14,-7,0,7.04,15.72,22]:[-18,10.4,16.7,22])
   source(s*11.64,4,z-.635,1.22,red);
 }
 for(let y of [3.98,9.27,14.54]){
  for(let x=-16,i=0;x<17;x+=1.51,i++)source(x,y,-20.586,1.72,i%3?gold:cold);
 }
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geometry.setAttribute('tint',new T.Float32BufferAttribute(tint,3));
 geometry.setAttribute('spread',new T.Float32BufferAttribute(scale,1));
 const material=new T.ShaderMaterial({uniforms,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
 vertexShader:circuitLight+`
 attribute vec3 tint;
 attribute float spread;
 uniform vec2 pixels;
 uniform float lightFX,taskPower,look,lensPower;
 varying vec3 energy;
 void main(){
   vec4 eye=modelViewMatrix*vec4(position,1.);
   gl_Position=projectionMatrix*eye;
   float diameter=spread*projectionMatrix[1][1]*pixels.y*.5/max(.1,-eye.z);
   gl_PointSize=clamp(diameter,1.,144.);
   float fade=smoothstep(.4,2.6,-eye.z)*(1.-smoothstep(116.,206.,diameter));
   float light=startClock<0.?1.:bank(position);
   energy=tint*fade*light*lightFX*taskPower*lensPower*(look>1.5?.28:1.);
 }`,
 fragmentShader:`
 varying vec3 energy;
 void main(){
   vec2 t=gl_PointCoord*2.-1.;
   float rr=dot(t,t);
   float v=exp(-rr*6.)*.092+exp(-rr*68.)*.47+exp(-rr*490.)*1.91;
   gl_FragColor=vec4(energy*v,1.);
 }`});
 const lamps=new T.Points(geometry,material);
 lamps.name='practical bloom';
 scene.add(lamps);return lamps;
}
