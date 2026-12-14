// v0.7.0 — Lens and display transform. The input to all optical filters is
// scene-linear radiance AFTER the local vapour and aerial perspective.
const lensHeader=`
varying vec2 v;
uniform sampler2D src;
uniform vec2 px;
float peak(vec3 c){return max(c.r,max(c.g,c.b));}
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
vec3 finiteRGB(vec3 a){
 if(any(isnan(a))||any(isinf(a)))return vec3(0.);
 return clamp(a,vec3(0.),vec3(48.));
}
`;
const highlightsFS=lensHeader+`
uniform float headroom;
vec3 extractLight(vec2 coord){
 vec3 rgb=finiteRGB(texture2D(src,coord).rgb);
 float b=peak(rgb);
 float k=.32*headroom;
 float knee=clamp(b-.83*headroom+k,0.,2.*k);
 float energy=max(knee*knee/(4.*k),b-.83*headroom);
 // Protect bright pinpoints without letting a single specular light the bay.
 return rgb*(energy/max(.0001,b))/(1.+.116*energy);
}
void main(){
 vec2 d=px*.5;
 vec3 c=extractLight(v+d)+extractLight(v-d)+extractLight(v+vec2(d.x,-d.y))+extractLight(v+vec2(-d.x,d.y));
 gl_FragColor=vec4(c*.25,1.);
}`;
const scaleFS=lensHeader+`
uniform sampler2D fine;
uniform float detail;
void main(){
 // Normalized tent kernel. Reconstruction combines narrow and wide halos.
 vec2 a=px*1.28;
 vec3 c=texture2D(src,v).rgb*4.;
 c+=2.*(texture2D(src,v+a*vec2(1,0)).rgb+texture2D(src,v-a*vec2(1,0)).rgb+
         texture2D(src,v+a*vec2(0,1)).rgb+texture2D(src,v-a*vec2(0,1)).rgb);
 c+=texture2D(src,v+a).rgb+texture2D(src,v-a).rgb+
    texture2D(src,v+vec2(a.x,-a.y)).rgb+texture2D(src,v-vec2(a.x,-a.y)).rgb;
 c*=.0625;
 if(detail>0.)c=mix(c,texture2D(fine,v).rgb,detail);
 gl_FragColor=vec4(c,1.);
}`;
const streakFS=lensHeader+`
uniform float distanceStep;
vec3 narrow(vec2 coord){
 vec3 a=texture2D(src,coord).rgb;
 if(distanceStep<2.){
  // Suppress large luminaries and broad specular patches.
  vec2 off=vec2(0.,px.y*2.7);
  vec3 base=.5*(texture2D(src,coord+off).rgb+texture2D(src,coord-off).rgb);
  a=max(a-base*1.54,vec3(0.))*smoothstep(.044,.51,peak(a));
 }
 return a;
}
void main(){
 vec3 c=narrow(v)*.186;
 for(int i=1;i<=6;i++){
  float s=float(i);
  vec2 dx=vec2(px.x*(s*1.7-.54)*distanceStep,0.);
  float weight=.171*exp(-s*.362);
  c+=weight*(narrow(v+dx)+narrow(v-dx));
 }
 gl_FragColor=vec4(c,1.);
}`;
const focusMath=`
uniform sampler2D dep,halo,streak;
uniform float ev,look,nearZ,farZ,focusDist,aperture,quality;
uniform float response,grading,glowPower,lensPower,lightFX,headroom;
uniform float startClock;uniform vec2 eyeLight;
float zAt(vec2 uv){
 float depth=texture2D(dep,uv).r;
 return nearZ*farZ/max(.00001,(farZ-depth*(farZ-nearZ)));
}
float coc(float z){
 // Lens blur in pixels, from signed diopter separation. The master shot
 // keeps its depth of field. Short focal distances allow larger blur disks.
 float scale=mix(.008,.048,1.-smoothstep(4.8,14.,focusDist));
 return clamp((1./focusDist-1./max(.38,z))*aperture*scale/px.y,-13.,13.);
}
`;
const backFS=lensHeader+focusMath+`
// Premultiply the out-of-focus background by its coverage. No focused
// metal is admitted into any of the mip levels used by the iris gather.
vec4 back(vec2 q){
 float a=smoothstep(.19,1.7,coc(zAt(q)));
 return vec4(texture2D(src,q).rgb*a,a);
}
void main(){
 vec2 d=.5*px;
 gl_FragColor=(back(v+d)+back(v-d)+back(v+vec2(d.x,-d.y))+back(v+vec2(-d.x,d.y)))*.25;
}`;
const lensFS=lensHeader+focusMath+`
uniform sampler2D defocus,airRT;
uniform float lateAir,inkOn,celTint,reelFade;
uniform vec2 airSize;
// Once both depths are behind the in-focus volume, a thin cable and a distant
// hull share the same foreground air. Do not punch holes along the cable.
float airDepth(float z){return min(z,max(6.2,focusDist+2.5));}
`+resolveAir.replace('Z(uv)','airDepth(zAt(uv))')+`
vec3 focus(vec3 c,float z){
 float disk=coc(z);
 if(disk>0.&&focusDist>=14.)return c;
 float radius=abs(disk)*(look>1.5?.32:1.);
 if(radius<.59)return c;
 float mip=max(0.,log2(max(radius,1.)*.214));
 vec3 sum=vec3(0.);float mass=0.;
 int taps=quality>.5?16:8;
 for(int i=0;i<16;i++){
  if(i>=taps)break;
  float f=float(i)+.5;
  float a=f*2.39996323;
  float r=sqrt(f/float(taps))*radius*.92;
  vec2 uv=v+px*r*vec2(sin(a),cos(a));
  if(disk>.0){
   vec4 color=textureLod(defocus,uv,mip);
   float w=1.+min(.64,.55*luma(color.rgb));
   sum+=color.rgb*w;mass+=w*color.a;
  }else{
   float other=zAt(uv);
   float w=1.-smoothstep(.06,.23,abs(other-z)/z);
   sum+=textureLod(src,uv,0.).rgb*w;mass+=w;
  }
 }
 return mix(c,sum/max(.001,mass),smoothstep(.59,2.3,radius)*smoothstep(.1,2.6,mass));
}
vec3 oldTone(vec3 a){return clamp((a*(2.51*a+.03))/(a*(2.43*a+.59)+.14),0.,1.);}
vec3 film(vec3 a){
 // Soft shoulder with a raised toe, normalized so hot spots keep colour.
 vec3 f=(a*(2.24*a+.132))/(a*(2.24*a+.762)+.163);
 vec3 h=a/(a+.285);
 float low=smoothstep(.001,.043,luma(a));
 return mix(f,h,.057)*mix(.61,1.,low)+vec3(.00035,.00051,.00062);
}
vec3 timed(vec3 c){
 float y=luma(c);
 float low=1.-smoothstep(.008,.132,y);
 float high=smoothstep(.11,.49,y);
 float neutral=1.-smoothstep(.13,.48,(peak(c)-min(c.r,min(c.g,c.b)))/(.022+peak(c)));
 float sat=look>1.5?1.03:look>.5?1.032:.954;
 vec3 color=mix(vec3(y),c,sat);
 // Bias the unlit steel to cyan. Keep the paint warm and neutral.
 color*=mix(vec3(.832,1.01,1.093),vec3(1.009,1.,.988),1.-low);
 color*=mix(vec3(1.),vec3(1.034,1.005,.966),neutral*(1.-low));
 color=mix(color,vec3(luma(color)),.09*high*neutral);
 color*=mix(vec3(1.),vec3(1.036,1.,.934),high*(1.-neutral));
 if(look>1.5)color=mix(c,color,.46);
 return max(color,vec3(0.));
}
uniform vec4 jetA[2],jetB[2];
uniform float heatClock;
// Refract the linear source before the bloom composite. Hide the warp
// on nearer armour and reject the far side of depth discontinuities.
vec2 refractJet(vec2 uv){
 if(heatClock<0.)return uv;
 vec2 drift=vec2(0.);
 float z=zAt(uv);
 for(int k=0;k<2;k++){
  vec4 a=jetA[k],b=jetB[k];
  if(a.w<.14||min(a.z,b.z)<.2)continue;
  vec2 ab=(b.xy-a.xy)/px,q=(uv-a.xy)/px;
  float along=clamp(dot(q,ab)/max(dot(ab,ab),1.),0.,1.);
  float depth=mix(a.z,b.z,along);
  if(z<depth-.25)continue;
  float r=b.w*(.47+.87*along)/max(.001,2.*depth*px.y);
  vec2 d=(q-along*ab)/max(r,.01);
  float band=1.-smoothstep(.42,1.24,length(d));
  if(band<.001)continue;
  float t=heatClock*11.6;
  vec2 w=vec2(sin(d.y*6.+along*23.-t),cos(d.x*5.+along*18.-t*1.39));
  w+=.51*sin(d.yx*10.+along*29.-t*.69);
  drift+=w*band*smoothstep(.046,.35,along)*a.w*a.w*.0028*px/px.y;
 }
 if(dot(drift,drift)>0.&&abs(zAt(uv+drift)-z)<max(.29,z*.082))return uv+drift;
 return uv;
}
void main(){
 vec4 plate=texture2D(src,refractJet(v));
 vec3 c=finiteRGB(plate.rgb);
 if(aperture>0.)c=focus(c,zAt(v));
 // Keep the in-focus plume separate from the blurred bulkhead behind it.
 if(lateAir>.5){
  vec4 layer=sampleAir(airDepth(zAt(v)));
  c=mix(c,c*layer.a+layer.rgb,look>1.5?(inkOn>.5?.84:.48):1.);
 }
 float edge=plate.a;
 float style=look>1.5?.32:(look>.5?.81:1.);
 if(lightFX>.5){
  vec3 fog=texture2D(halo,v).rgb;
  float white=peak(fog);
  vec3 spread=fog*(.263/(1.+.53*white));
  vec3 halation=vec3(1.,.335,.124)*min(1.,fog.r)*.036;
  vec3 line=texture2D(streak,v).rgb*vec3(.9,.923,1.116)*.168;
  if(startClock>=0.)line*=1.+eyeLight.y*3.4;
  c+=(spread*glowPower+(line+halation)*lensPower)*style/headroom;
 }
 float vignette=1.-.413*dot(v-.5,v-.5);
 c*=ev*vignette;
 if(look>1.5){
  c=pow(max(c,vec3(0.)),vec3(1.071))*vec3(.89,1.02,1.097);
  c=mix(c,vec3(.002,.006,.018),edge*.92);
  if(inkOn>.5)c=mix(c,c*vec3(1.12,.969,1.004),celTint);
 }else if(look>.5){
  c*=vec3(1.02,.997,1.066);
  c=mix(vec3(dot(c,vec3(.299,.587,.114))),c,1.235);
  c*=1.-.34*edge;
 }
 c=max(c,vec3(0.));
 c=mix(c,timed(c),grading);
 vec3 color=mix(oldTone(c),film(c),response*(look>1.5?.56:1.));
 float dither=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
 gl_FragColor=vec4(pow(clamp(color,0.,1.),vec3(.475))*reelFade+dither*.0039,1.);
}`;
// Directional luminance resolve in display space. Sample along the local
// tangent, with an independent small subpixel term for isolated glints.
const resolveFS=lensHeader+`
uniform float multi,stableEdge;
void main(){
 vec3 m=texture2D(src,v).rgb;
 vec2 x=vec2(px.x,0.),y=vec2(0.,px.y);
 vec3 n=texture2D(src,v+y).rgb,s=texture2D(src,v-y).rgb;
 vec3 e=texture2D(src,v+x).rgb,w=texture2D(src,v-x).rgb;
 float a=luma(m),b=luma(n),c=luma(s),d=luma(e),f=luma(w);
 float l=min(a,min(min(b,c),min(d,f))),h=max(a,max(max(b,c),max(d,f)));
 float contrast=h-l;
 if(contrast<(stableEdge>.5?max(.018,h*.055):max(.036,h*.107))){gl_FragColor=vec4(m,1.);return;}
 float nw=luma(texture2D(src,v+y-x).rgb),ne=luma(texture2D(src,v+y+x).rgb);
 float sw=luma(texture2D(src,v-y-x).rgb),se=luma(texture2D(src,v-y+x).rgb);
 // Add the axial gradients to keep near-horizontal and near-vertical
 // edges from flipping their tangent as the camera crosses a pixel.
 if(stableEdge>.5){
  vec2 tangent=vec2(nw+ne-sw-se+2.*(b-c),nw+sw-ne-se+2.*(f-d));
  float slope=max(abs(tangent.x),abs(tangent.y));
  vec2 along=px*tangent/max(.001,slope);
  vec3 adjacent=(n+s+e+w)*.25;
  vec3 line=.5*(texture2D(src,v+along*.68).rgb+texture2D(src,v-along*.68).rgb);
  vec3 wide=.5*(texture2D(src,v+along*1.43).rgb+texture2D(src,v-along*1.43).rgb);
  // The wider taps are for continuous contours only. Thin lines have
  // similar neighbours on opposite sides, unlike one-pixel hot spots.
  float continuity=smoothstep(.42,2.83,slope/contrast);
  float weight=multi>.5?.57:.77;
  vec3 base=mix(m,mix(line,wide,.28*continuity),weight*smoothstep(.0,.79,slope/contrast));
  float across=min(max(abs(b-a),abs(c-a)),max(abs(d-a),abs(f-a)));
  float diagonal=min(max(abs(nw-a),abs(se-a)),max(abs(ne-a),abs(sw-a)));
  float spike=smoothstep(.17,.77,min(across,diagonal)/contrast);
  float local=abs(a-luma(adjacent))/contrast;
  float alias=smoothstep(.11,.61,local);
  float blend=(multi>.5?.29:.43)*alias+.32*spike*alias;
  // A limited cross-edge term stabilizes staircase steps. In-focus
  // low-contrast paint and continuous ink lines retain their texture.
  float strength=smoothstep(.018,.105,contrast);
  vec3 filtered=mix(base,adjacent,min(.76,blend+.084*continuity));
  gl_FragColor=vec4(mix(m,filtered,strength),1.);
  return;
 }
 vec2 t=vec2((nw+ne)-(sw+se),(nw+sw)-(ne+se));
 float span=max(abs(t.x),abs(t.y));
 t=t/max(span,.0001)*px;
 vec3 smooth1=.5*(texture2D(src,v+t*.57).rgb+texture2D(src,v-t*.57).rgb);
 vec3 smooth2=.5*smooth1+.25*(texture2D(src,v+t*1.23).rgb+texture2D(src,v-t*1.23).rgb);
 vec3 result=luma(smooth2)<l||luma(smooth2)>h?smooth1:smooth2;
 float isolated=smoothstep(.34,.94,abs((b+c+d+f)*.25-a)/contrast);
 result=mix(m,result,(multi>.5?.51:.78)*smoothstep(.025,.26,span));
 result=mix(result,(n+s+e+w)*.25,isolated*(multi>.5?.16:.28));
 gl_FragColor=vec4(result,1.);
}`;
function makeOptics(){
 const gl=renderer.getContext();
 const formats=[hdr?gl.RGBA16F:gl.RGBA8,gl.DEPTH_COMPONENT24];
 const support4=formats.every(f=>Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER,f,gl.SAMPLES)||[]).includes(4));
 const values={heatClock:-1,jetA:[new T.Vector4(),new T.Vector4()],jetB:[new T.Vector4(),new T.Vector4()],reelIris:1,reelFade:1,lateAir:0,cinema:1,grading:1,response:1,glowPower:1,lensPower:1,focusGain:1,
    contactGain:1,edgeAA:1,stableEdge:1,src:null,defocus:null,fine:null,plateVP:new T.Matrix4(),halo:null,streak:null,
    focusDist:18,aperture:0,multi:0,px:new T.Vector2(),headroom:hdr?1:.54,detail:0,distanceStep:1};
 for(const [k,value] of Object.entries(values))uniforms[k]={value};
 const material=fragmentShader=>new T.ShaderMaterial({vertexShader:screenV,fragmentShader,
   depthWrite:false,depthTest:false,uniforms});
 const stages=[highlightsFS,scaleFS,streakFS,lensFS,resolveFS,backFS].map(material);
 const mesh=new T.Mesh(new T.PlaneGeometry(2,2),stages[0]);mesh.frustumCulled=false;
 const quad=new T.Scene();quad.add(mesh);
 const buffer=(linear=true)=>new T.WebGLRenderTarget(1,1,{depthBuffer:false,
   type:linear&&hdr?T.HalfFloatType:T.UnsignedByteType,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
 const film=buffer(),encoded=buffer(false),levels=Array.from({length:5},()=>buffer());
 const halos=Array.from({length:4},()=>buffer()),rays=[buffer(),buffer()];
 const background=buffer();
 background.texture.minFilter=T.LinearMipmapLinearFilter;
 background.texture.generateMipmaps=true;
 const pass=(stage,input,dest)=>{
  uniforms.src.value=input.texture;uniforms.px.value.set(1/input.width,1/input.height);
  mesh.material=stages[stage];renderer.setRenderTarget(dest);renderer.render(quad,outCam);
 };
 const resize=(w,h)=>{
  film.setSize(w,h);background.setSize(Math.ceil(w/2),Math.ceil(h/2));encoded.setSize(w,h);
  levels.forEach((rt,i)=>{
   const width=Math.ceil(w/(2<<i)),height=Math.ceil(h/(2<<i));
   rt.setSize(width,height);if(i<4)halos[i].setSize(width,height);
   if(i===1)rays.forEach(r=>r.setSize(width,height));
  });
 };
 function prepare(){
  const enabled=!!uniforms.cinema.value&&!uniforms.diagnostic.value;
  const ms=enabled&&uniforms.edgeAA.value&&support4&&uniforms.useMS.value?4:0;
  if(capture.samples!==ms||capture.texture.generateMipmaps===enabled){
   capture.dispose();capture.samples=ms;
   capture.texture.generateMipmaps=!enabled;
   capture.texture.minFilter=enabled?T.LinearFilter:T.LinearMipmapLinearFilter;
  }
  uniforms.lateAir.value=Number(enabled&&uniforms.volumeOn.value&&uniforms.atmo.value&&uniforms.rig.value&&uniforms.airModel.value&&cam.position.y<4.35&&uniforms.shotFocus.value<13.);
  uniforms.multi.value=ms?1:0;
  uniforms.plateVP.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
  return enabled;
 }
 function develop(reusePlate=false){
  const U=uniforms;
  if(!reusePlate){
  renderer.setRenderTarget(film);renderer.render(screen,outCam);
  if(U.lightFX.value&&(U.glowPower.value||U.lensPower.value)){
   const last=U.quality.value?4:2;
   pass(0,film,levels[0]);
   U.detail.value=0;U.fine.value=null;
   for(let i=1;i<=last;i++)pass(1,levels[i-1],levels[i]);
   let next=levels[last];
   for(let i=last-1;i>=0;i--){
    U.detail.value=[.235,.31,.39,.51][i];U.fine.value=levels[i].texture;
    pass(1,next,halos[i]);next=halos[i];
   }
   U.halo.value=next.texture;
   if(U.lensPower.value){
    U.distanceStep.value=1;pass(2,levels[1],rays[0]);
    U.distanceStep.value=3.17;pass(2,rays[0],rays[1]);U.streak.value=rays[1].texture;
   }else U.streak.value=null;
  }else U.halo.value=U.streak.value=null;
  }
  U.aperture.value=U.reelIris.value*U.focusGain.value*cam.projectionMatrix.elements[5]/2.5;
  U.focusDist.value=U.manualFocus.value||U.shotFocus.value;
  U.defocus.value=null;
  if(U.aperture.value>0.&&U.focusDist.value<14.){
   pass(5,film,background);U.defocus.value=background.texture;
  }
  if(U.edgeAA.value){pass(3,film,encoded);pass(4,encoded,null)}
  else pass(3,film,null);
 }
 // Resolve a single depth sample to centimetres, only on explicit picks.
 const sample=buffer(false);
 uniforms.pickUV={value:new T.Vector2()};
 const meter=material(lensHeader+focusMath+`
 uniform vec2 pickUV;
 void main(){
  float cm=floor(100.*zAt(pickUV)+.5);
  gl_FragColor=vec4(floor(cm/256.),mod(cm,256.),0.,255.)/255.;
 }`);
 function pickDepth(x,y){
  uniforms.pickUV.value.set(x,y);
  const data=new Uint8Array(4);
  mesh.material=meter;
  renderer.setRenderTarget(sample);
  try{
   renderer.render(quad,outCam);
   renderer.readRenderTargetPixels(sample,0,0,1,1,data);
  }finally{renderer.setRenderTarget(null)}
  return (data[0]*256+data[1])/100;
 }
 return {prepare,develop,resize,support4,pickDepth};
}
