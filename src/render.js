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
const uniforms={ventAge:{value:-5},startClock:{value:-1},powerSpin:{value:0},eyeLight:{value:new T.Vector2()},busPoint:{value:V()},eyePoint:{value:V()}};
for(const [key,value] of Object.entries({...lightField(),plateMarks:plateWear(),deckFX:1,wetPower:1,grainPower:1,alloyPower:1,runwayPower:1,useMS:1,shotFocus:18,manualFocus:0,airSize:new T.Vector2(),airRT:airTarget.texture,airModel:1,steamPower:1,dustPower:1,hazePower:1,turbulence:airField(),tm:0,look:0,hasMirror:1,mirrorPass:0,atmo:1,ao:1,quality:1,lightFX:1,ev:.785,nearZ:cam.near,farZ:cam.far,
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
const {crane,arms,cart,deck,ceiling,sun}=bay;
const service=makeService(),outlets=ventHardware();
function animate(t){
 uniforms.tm.value=t;outlets.visible=!!uniforms.volumeOn.value;
 for(const head of [model.head,legacyHead]){
 head.rotation.z=0;head.rotation.y=Math.sin(t*.414)*.3-.1;
 head.rotation.x=.023+.04*Math.cos(t*.392);
 }
 crane.position.x=7.875+2.26*Math.sin(.174*t);
 for(let {s,boom,jib,gondola} of arms){
  boom.rotation.z=.124*Math.sin(.456*t+s*.931);
  jib.rotation.z=-.193*Math.sin(.456*t+s*.931)+.127*Math.sin(.691*t);
  gondola.rotation.z=-jib.rotation.z-boom.rotation.z;
  gondola.localToWorld((s<0?uniforms.liftWest:uniforms.liftEast).value.set(-.261,-1.37,.78));
 }
 if(works.mask&4)works.bundle.update();
 cart.position.set(9.08*Math.sin(t*.201-1.4),0,-11.67);
 uniforms.cargoLamp.value.copy(cart.position).y=1.19;
 uniforms.bridgeLamp.value.copy(crane.position).add(_v.set(0,13.9,1.8));
 cart.rotation.y=Math.cos(t*.201-1.4)<0?-1.57:1.57;
 service.update(t);
}
function sync(){
 cam.updateProjectionMatrix();cam.updateMatrixWorld();
 uniforms.worldFromClip.value.multiplyMatrices(cam.matrixWorld,cam.projectionMatrixInverse);
}
function render(t,force=false){
 animate(t);sync();renderer.info.reset();
 if(force||Math.abs(t-lastShadow)>.158){
   lastShadow=t;
   orbit.visible=deck.visible=ceiling.visible=sun.visible=false;
   service.fx.visible=false;scene.overrideMaterial=shadowMat;renderer.setRenderTarget(shadows);renderer.render(scene,lampCam);scene.overrideMaterial=null;service.fx.visible=true;
   orbit.visible=deck.visible=ceiling.visible=sun.visible=true;
 }
 if(uniforms.hasMirror.value&&!uniforms.diagnostic.value){
  mirrorCam.position.copy(cam.position);mirrorCam.position.y*=-1;
  const v=cam.getWorldDirection(V());v.y*=-1;
  const u=V(0,1,0).applyQuaternion(cam.quaternion);u.y*=-1;
  mirrorCam.up.copy(u);mirrorCam.lookAt(v.add(mirrorCam.position));mirrorCam.projectionMatrix.copy(cam.projectionMatrix);
  mirrorCam.updateMatrixWorld();
  uniforms.mirrorVP.value.multiplyMatrices(mirrorCam.projectionMatrix,mirrorCam.matrixWorldInverse);
  uniforms.reflectMap.value=null;deck.visible=false;
  renderer.setRenderTarget(reflection);renderer.render(scene,mirrorCam);
  deck.visible=true;uniforms.reflectMap.value=reflection.texture;
 }
 cam.layers.set(uniforms.diagnostic.value?1:0);
 const develop=optics.prepare();
 const particlesInScene=develop&&uniforms.airModel.value&&uniforms.rig.value&&uniforms.atmo.value&&uniforms.dustPower.value>0;
 if(particlesInScene)scene.add(specks);
 renderer.setRenderTarget(capture);renderer.render(scene,cam);
 if(particlesInScene)scene.remove(specks);
 if(uniforms.airModel.value&&uniforms.rig.value&&uniforms.atmo.value&&!uniforms.diagnostic.value){
  if(!develop&&uniforms.dustPower.value>0){
   renderer.autoClear=false;
   try{renderer.render(specks,cam)}finally{renderer.autoClear=true}
  }
  if(uniforms.volumeOn.value&&uniforms.steamPower.value>0){vapour.sample(t);uniforms.draft.value=projection.active?0:wind.update(t)}
  renderer.setRenderTarget(airTarget);renderer.render(atmosphere,outCam);
 }
 if(develop)optics.develop();
 else{renderer.setRenderTarget(null);renderer.render(screen,outCam)}
}
