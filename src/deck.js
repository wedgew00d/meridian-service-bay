// Traffic and dragging marks generated once, isolated from scene randomness.
// R = fine scores, G = worn tyre / trolley arcs, B = broad rubbed patches.
function plateWear(){
 const n=1024,canvas=document.createElement('canvas');
 canvas.width=canvas.height=n;
 const c=canvas.getContext('2d');
 c.fillStyle='#000';c.fillRect(0,0,n,n);
 let seed=0x904c5;
 function pick(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 c.globalCompositeOperation='lighter';
 function path(x,y,length,angle,w,bend,ink,alpha){
  const dx=Math.cos(angle)*length,dy=Math.sin(angle)*length;
  c.lineWidth=w;c.globalAlpha=alpha;c.strokeStyle=ink;
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const a=x+i*n,b=y+j*n;
    if(a< -length-w||a>n+length+w||b< -length-w||b>n+length+w)continue;
    c.beginPath();c.moveTo(a,b);
    c.quadraticCurveTo(a+.5*dx-bend*dy,b+.5*dy+bend*dx,a+dx,b+dy);c.stroke()
  }
 }
 for(let i=0;i<840;i++){
  let x=pick()*n,y=pick()*n,angle=pick()*3.14159,len=9+pick()**3*156;
  let count=1+Math.floor(pick()**3*12);
  for(let j=0;j<count;j++){
   const d=pick()*13;
   path(x-d*Math.sin(angle),y+d*Math.cos(angle),len*(.46+pick()*.64),angle+pick()*.04,.48+pick()*.86,.027*pick(),'#f00',.09+pick()*.46)
  }
 }
 for(let i=0;i<26;i++){
   let x=pick()*n,y=pick()*n,angle=pick()*3.14,bend=pick()-.5,len=65+pick()*276;
   for(let j=-8;j<=8;j++){
     const d=j*1.57;
     path(x-d*Math.sin(angle),y+d*Math.cos(angle),len,angle,1.45,bend,'#0f0',.1+pick()*.35);
   }
 }
 for(let i=0;i<520;i++){
  path(n*pick(),n*pick(),12+pick()*135,pick()*.26-.13,1+pick()*9,0,'#00f',pick()*.37)
 }
 const map=new T.CanvasTexture(canvas);map.wrapS=map.wrapT=T.RepeatWrapping;
 map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
 return map
}
const deckFinish=`
uniform sampler2D plateMarks;
uniform float labActive;
uniform vec4 padA,padB;
uniform vec2 padHeights;
uniform float deckFX,wetPower,grainPower,alloyPower,runwayPower;
float boxGap(vec2 d,vec2 radius){
 vec2 q=abs(d)-radius;
 return length(max(q,vec2(0.)))+min(0.,max(q.x,q.y));
}
// The sole mounts are unequal in world space because AT-12 is yawed 0.414 rad.
float movingSole(vec2 p,vec4 sole,float h){
 vec2 d=p-sole.xy;
 vec2 q=vec2(dot(d,vec2(sole.w,-sole.z)),dot(d,sole.zw));
 return max(boxGap(q,vec2(.867,1.47))-.076,dot(abs(q),vec2(.71,.71))-1.55)+max(h,0.)*3.;
}
float soleGap(vec2 p){
 if(labActive>.5)return min(movingSole(p,padA,padHeights.x),movingSole(p,padB,padHeights.y));
 vec2 q=mat2(.91552,.40227,-.40227,.91552)*p;
 vec2 f=vec2(abs(q.x)-2.432,q.y-.071);
 f=mat2(.97926,.20259,-.20259,.97926)*f;
 f.y-=.357;
 return max(boxGap(f,vec2(.867,1.47))-.076,dot(abs(f),vec2(.71,.71))-1.55);
}
vec3 brushed(vec3 P,vec3 R,vec3 N,float r,vec3 a,float phase){
 vec3 T0=normalize(abs(N.y)<.91?cross(N,vec3(0.,1.,0.)):cross(N,vec3(0.,0.,1.)));
 float delta=(.02+.104*r)*(.86+.25*phase);
 vec3 left=boxReflection(P,normalize(R+delta*T0),r*.73);
 vec3 right=boxReflection(P,normalize(R-delta*T0),r*.73);
 return mix(a,(left+right)*(.543+.112*phase),min(.92,.58*alloyPower));
}
// Ripples and film have different correlation lengths. The wet boundary,
// local polish, blur radius, pigment loss and reflection all use world metres.
vec3 serviceFloor(vec3 p,vec3 V,float s,vec3 gi,vec3 spill,out vec3 paint){
 vec2 q=p.xz,sz=vec2(2.35,2.98),id=floor(q/sz);
 vec2 cell=q-sz*(id+.5),d=.5*sz-abs(cell);
 float a=abs(q.x),lane=abs(a-5.94),foot=soleGap(q);
 float lot=hash(id+.314),g=hash(id+3.817);
 vec2 fw=clamp(fwidth(q)*.58,vec2(.001),vec2(.14));
 float near=1.-smoothstep(.023,.15,max(fw.x,fw.y));
 float gx=shape(d.x,.012,fw.x),gz=shape(d.y,.012,fw.y);
 float seam=max(gx,gz);
 float lipX=shape(d.x-.026,.008,fw.x),lipY=shape(d.y-.026,.008,fw.y);
 float lip=max(lipX,lipY);
 float dirt=cloud(q*.092+vec2(.47,.36)),sand=cloud(q*.414);
 float wave=cloud(q*vec2(.18,.54)),drag=cloud(q*vec2(.24,.019));
 float rake=ns(q*vec2(.033,.493))-.5;
 vec3 mark=texture2D(plateMarks,q*.191).rgb;
 vec3 score=texture2D(plateMarks,vec2(q.y,-q.x)*.34+lot*.32).rgb;
 float lines=clamp(mark.r+score.r*.73,0.,1.);
 float scuff=sat(mark.g*1.6+score.g*.53);
 float rub=sat(mark.b*.78+score.b*.28);
 // Wheel tracks run continuously across adjoining plates and part at a turnout.
 float trackX=abs(abs(q.x-.69*sin(q.y*.263))-.827);
 float tyre=shape(trackX,.103,fw.x+.021)*smoothstep(.29,.61,drag*.53+dirt*.47);
 tyre+=shape(abs(a-4.69)-.219,.063,fw.x+.017)*smoothstep(.23,.67,drag);
 float wear=grainPower*(look>1.5?.35:1.);
 float scraped=sat((lines*.83+scuff*.32+rub*.22+tyre*.27)*wear);
 float edge=min(d.x,d.y);
 float oxide=(1.-smoothstep(.0,.23,edge))*(.17+.83*smoothstep(.38,.68,sand))*wear;
 float stain=smoothstep(.514,.647,.38*dirt+.39*wave+.23*sand);
 // Each access panel gets captive fasteners, a recessed drain and exposed lip.
 vec2 bolt=d-vec2(.109,.114);
 float cut=max(.003,min(.069,.58*(fw.x+fw.y)));
 float bd=length(bolt);
 float fast=(1.-smoothstep(.034-cut,.034+cut,bd))*near;
 float ring=shape(bd-.036,.006,cut)*near;
 float slot=shape(dot(bolt,normalize(vec2(1.,g*2.-1.))),.004,cut)*fast;
 vec2 cover=vec2(abs(cell.x)-.902,cell.y);
 float pad=boxGap(cover,vec2(.127,.522));
 float hasDrain=max(step(.67,lot),1.-step(.41,abs(abs(id.x+.5)-2.5)));
 float drain=(1.-smoothstep(-cut,cut,pad))*hasDrain;
 float grate=shape(mod(cover.y+.03125,.0625)-.03125,.017,fw.y);
 grate=mix(grate,.52,smoothstep(.015,.052,fw.y))*shape(cover.x,.086,fw.x);
 float inset=shape(pad-.015,.009,cut)*hasDrain;
 float recess=shape(pad+.019,.005,cut)*hasDrain;
 float nutDist=length(vec2(abs(cover.x)-.105,abs(cover.y)-.478));
 float nut=shape(nutDist,.014,cut)*near*hasDrain;
 float line=shape(a-5.61,.078,fw.x)+shape(a-5.44,.017,fw.x);
 line+=shape(a-9.51,.076,fw.x)*smoothstep(.43,.49,fract(q.y*.33));
 float dash=shape(a-5.236,.069,fw.x)*shape(mod(q.y+.31,1.49)-.745,.171,fw.y);
 float chevron=shape(a-5.096,.208,fw.x)*shape(mod(q.y+1.49,5.96)-2.98,.377,fw.y);
 float paintLoss=smoothstep(.49,.706,.52*sand+.48*wave+scraped*.48+rake*.13);
 float stripe=sat(line+dash+chevron*shape(mod(q.y+a*.69,.232)-.116,.056,cut))*(1.-paintLoss*.91);
 vec3 steel=vec3(.096,.115,.143)*(.68+.45*g+.38*(wave-.5));
 steel*=1.-.37*scraped-.34*oxide-.24*stain;
 steel+=vec3(.119,.128,.135)*lip+vec3(.092,.073,.05)*oxide*.4;
 paint=mix(steel,vec3(.78,.375,.044),stripe);
 paint=mix(paint,vec3(.056,.068,.081)*(1.-.94*grate),drain);
 paint=mix(paint,vec3(.128),fast);
 paint*=1.-.85*max(max(seam,slot),inset);
 // A thin film catches in low spots. Higher dry ridges interrupt the reflected image.
 float level=.43*dirt+.26*wave+.2*drag+.11*sand+.076*(lot-.5)-.086*scraped+.07*oxide;
 float h=(wetPower-1.)*.255+level-.508;
 float water=smoothstep(-.039,.042,h)*smoothstep(0.,.25,wetPower);
 float meniscus=gauss((h+.002)*120.)*water*near;
 float fres=pow(1.-sat(V.y),4.);
 float wet=water*(1.-.86*drain)*(1.-stripe*.5);
 float grain=(wave-.5)*.94+(sand-.5)*.45+(drag-.5)*.55+rake*.29;
 float rough=clamp(.513+.085*(g-.5)+.18*grain+.13*scraped+.16*stripe-.343*wet,.097,.83);
 float occlusion=sat(.95*max(max(seam,inset),slot)+.69*fast+.92*drain*(.28+.72*grate));
 vec3 bounce=vec3(.0);
 if(hasMirror>.5){
  vec4 t=mirrorVP*vec4(p,1.);
  vec2 uv=t.xy/t.w*.5+.5;
  vec2 pixel=1./vec2(textureSize(reflectMap,0));
  vec2 ripple=vec2(.0045*(drag-.5)+.003*(sand-.5),.017*grain+.0019*(lot-.5)+.007*scraped);
  uv+=ripple*(.59+rough*2.2)*(.27+.73*near);
  float lod=clamp(.32+rough*6.12+log2(max(1.,.0015/pixel.y))-.66*wet,.16,5.15);
  vec2 dy=vec2(.0,.0024+rough*rough*.047);
  bounce=textureLod(reflectMap,clamp(uv,.003,.997),lod).rgb;
  if(quality>.5){
   vec3 side=textureLod(reflectMap,clamp(uv+dy,.003,.997),lod+.36).rgb+
             textureLod(reflectMap,clamp(uv-dy,.003,.997),lod+.36).rgb;
   bounce=mix(bounce,.5*side,.5-.21*wet);
  }
  float amount=(.064+.396*fres)*(.44+.92*wet)*(1.-.6*scraped);
  bounce*=amount*vec3(.89,.951,1.)*(1.+.48*grain);
 }
 float stage=gauss(q.x*.18)*gauss((q.y+3.82)*.128);
 vec3 fill=vec3(.13,.16,.19)+.74*gi+vec3(.59,.72,.98)*(.23+.77*s)*stage;
 vec3 color=paint*fill*(1.-.4*wet)+bounce+spill*vec3(.131,.1,.09);
 // Cool, broken skylight streak, aligned with the gantry. Energy is shared
 // with the clustered highlights rather than added to the whole floor.
 float sky=gauss((q.x+.51)*.844)*gauss((q.y-3.86)*.181);
 float longGrain=ns(q*vec2(.012,.089))-.5;
 float ripple=.32+.64*smoothstep(-.145,.201,grain+rake*.26+longGrain*.65);
 float steelBar=gauss((q.x+.51)*1.59)*gauss((q.y-4.2)*.185);
 float rubbing=1.+wear*(.79*longGrain+.37*rake-.6*scuff);
 color+=vec3(.67,.747,.861)*steelBar*ripple*(.098+.286*wet)*rubbing;
 color+=stripe*vec3(.162,.076,.008)*(.6+.4*ripple);
 float brushedLight=clamp(.95+1.51*grain+.49*rake+.63*rub,.21,2.);
 color+=vec3(.46,.56,.69)*(.197*stage+.474*sky)*(.51+.49*s)*brushedLight*(.46+.53*wet)*rubbing;
 // Project strip lamps towards the eye on the same plane. Follow the azimuth
 // and foreshortening of the view, keeping reflections attached while orbiting.
 float dz=mod(q.y+21.105,2.21)-1.105;
 vec2 toEye=normalize(V.xz+vec2(.00001));
 vec2 delta=vec2((a-5.94)*sign(q.x),dz);
 float alongV=dot(delta,toEye),across=dot(delta,vec2(toEye.y,-toEye.x));
 float breadth=(.059+.119*rough+.027*drag)*(1.-.24*finalPass);
 float lengthV=(.29+.68*fres)*(.72+.34*rough+.39*wet);
 float hot=gauss(across/breadth)*gauss((alongV-.12)/lengthV);
 float halo=gauss(lane*2.86)*(.062+.169*gauss(dz*2.63));
 float sidebulb=gauss((a-11.81)*7.3)*(.16+.22*gauss(dz*2.54));
 float gold=hot*(.19+1.66*wet+.31*fres)*(.15+1.49*ripple)*rubbing+
            halo+sidebulb+.022*gauss((a-7.77)*.68)*gauss((q.y-1.54)*.28);
 color+=vec3(1.,.331,.048)*taskPower*runwayPower*gold*(.87+.56*grain);
 if(finalPass>.5){
  // Stretched skylight footprint reflected about the ground-plane view.
  // Keep its origin at the rear threshold when the spectator moves.
  vec2 lightRay=q-vec2(-.25,-1.52);
  float crossRay=dot(lightRay,vec2(toEye.y,-toEye.x));
  float path=dot(lightRay,toEye);
  float streakWidth=.36+.68*rough+.017*max(path,0.);
  float key=gauss((crossRay+.16*grain)/streakWidth);
  float spread=gauss(crossRay*.453);
  float broken=clamp(.63+longGrain*1.24+rake*.43+grain*.84-.32*scraped,.13,1.47);
  float lobe=gauss((path-5.34)*.136)*smoothstep(-3.7,.78,path);
  float polish=ns(q*vec2(.019,.339))-.5;
  float sheen=lobe*(.16+.84*fres)*(.41+.59*wet)*broken*(.93+.49*polish);
  color*=.875+.23*polish;
  color+=vec3(.028,.033,.042)*fres*(.43+polish)*wear;
  float tail=gauss(across/(.093+.131*rough))*gauss((alongV-.37)*1.33);
  float trail=(.19+.81*fres)*(.41+.63*wet)*tail*(.68+.32*polish);
  color+=vec3(1.,.29,.03)*taskPower*runwayPower*trail*2.26;
  color+=reflectionPower*vec3(.847,.91,1.)*(1.41*key+.39*spread)*sheen;
  color+=vec3(1.,.347,.061)*gold*taskPower*runwayPower*(.39+.61*fres);
  color+=vec3(.37,.164,.013)*stripe*(.21+.79*fres);
 }
 float glint=(lip*.068+ring*.156+meniscus*.118+lines*.152*wear)*(.44+fres);
 glint+=.063*recess+.31*nut+.084*near*drain*shape(mod(cover.y+.03125,.0625)-.01,.003,cut);
 glint*=.51+.78*ripple;
 color+=vec3(.89,.945,1.)*glint*(.44+stage+.72*bounce.g+.63*hot);
 color*=1.-occlusion*.925;
 color+=.084*nut*vec3(.82,.88,.95);
 color+=vec3(.002,.003,.004)*occlusion;
 float baseShadow=.67*gauss(length((vec2(a,q.y)-vec2(10.29,-3.85))*.67));
 if(fullBay>.5){
   vec2 r=q-vec2(9.58,1.25);
   baseShadow+=.79*gauss(length(max(vec2(0.),abs(mat2(.971,-.24,.24,.971)*r)-vec2(1.63,.63)))*2.21);
   baseShadow+=.77*gauss(length((q-vec2(-10.57,2.62))*vec2(.98,1.58)));
   baseShadow+=.63*gauss(length((q-vec2(-7.931,-.49))*vec2(1.45,.58)));
 }
 float contact=.63*exp(-max(foot,0.)*6.3)+.27*gauss(max(foot,0.)*.84);
 if(jumpFx.w>.5&&boostFlux.z>.001){
  float dr=length(p.xz-boostZone.xy)-jumpFx.y+.13*(ripple-.5);
  color+=wet*boostFlux.z*exp(-1.9*dr*dr)*(.28+.64*ripple)*vec3(.072,.134,.18);
 }
 if(boostFlux.x+boostFlux.y>.001)color+=boostLight(p)*(.22+.42*wet)*(.36+.72*ripple);
 return max(vec3(.00056),color*(1.-.94*sat(baseShadow))*(1.-contact));
}
`;
