// Floating origin. The unit, local shadow frustum and reflection probe stay
// together. World objects translate by -position, deck shading uses absolute UVs.
function buildRange(){
 const yard=new T.Scene(),horizon=new T.Group();yard.add(horizon);
 const prefix=frag.split('void main(){')[0];
 const material=code=>new T.ShaderMaterial({side:T.DoubleSide,vertexShader:vertex,
   fragmentShader:prefix+'\nuniform vec2 yardOffset;\n'+code,uniforms});
 uniforms.dawnMode={value:0};
 const skyMat=material(morningSky+`
 uniform float dawnMode;
 void main(){
  vec3 d=normalize(pos-cameraPosition);
  if(dawnMode>.5){gl_FragColor=vec4(sunrise(d),1.);return;}
  vec3 ray=vec3(d.x*.83-.558*d.z,d.y*.89-.09,d.z*.83+.558*d.x);
  vec3 sky=backdrop(normalize(ray));
  float haze=exp(-abs(d.y)*6.8);
  float sun=max(0.,dot(d,normalize(vec3(-.44,.215,-1.))));
  vec3 color=sky*1.24+vec3(.074,.129,.21)*haze;
  color+=vec3(.98,.77,.53)*(.24*pow(sun,19.)+1.12*pow(sun,210.)+9.*pow(sun,2900.));
  color+=vec3(1.,.91,.71)*smoothstep(.99968,.99976,sun)*14.;
  gl_FragColor=vec4(color,1.);
 }`);
 begin();box(0,0,0,710,710,710,black);
 // The far envelope now includes the other end of the kilometre-long deck.
 skyMat.vertexShader=vertex.replace('gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);',
  'gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);gl_Position.z=gl_Position.w;');
 const sky=finish('orbital dawn',yard,skyMat);
 sky.renderOrder=6;
 const worksMat=material(`
 void main(){
  vec3 p=pos;p.xz+=yardOffset;vec3 n=normalize(nrm);
  vec3 view=normalize(cameraPosition-pos);
  float f=length(pos-cameraPosition);
  vec2 q=abs(n.y)>.72?p.xz:vec2(abs(n.x)>.68?p.z:p.x,p.y);
  vec2 uv=q*vec2(.32,.45);
  vec2 rim=abs(fract(uv)-.5);
  float cell=hash(floor(uv)),wear=cloud(q*.017);
  float key=sat(dot(n,normalize(vec3(-.34,1.,-.39))));
  float side=sat(dot(n,normalize(vec3(.91,.25,-.51))));
  vec3 metal=base*(.7+.7*cell)*(.62+.59*wear);
  metal*=1.-.32*smoothstep(.433,.49,max(rim.x,rim.y));
  vec3 c=metal*(vec3(.15,.26,.42)+key*vec3(2.,1.87,1.52)+side*vec3(.43,.66,.89));
  c+=vec3(.26,.4,.6)*pow(1.-abs(dot(n,view)),4.)*(.27+key);
  if(code>2.5)c=base*(code<4.?1.32:3.6);
  if(code==8.)c*=.45+2.*pow(.5+.5*sin(tm*4.+p.x*.27),12.);
  float fog=1.-exp(-.006*max(0.,f-18.));
  c=mix(c,vec3(.084,.147,.214)*(.75+.39*sat(p.y*.033)),min(.92,fog));
  gl_FragColor=vec4(c,1.);
 }`);
 const beacons=kiteSlots.map(()=>V());
 uniforms.kiteSpots={value:beacons.slice(0,kiteLights)};
 uniforms.apronEdge={value:fieldLimit};
 uniforms.apronSignal={value:0};
 uniforms.apronDepth={value:fieldLimit};
 uniforms.navGate={value:new T.Vector4()};
 uniforms.sectors={value:skyStations.map(a=>new T.Vector2(a.x,a.z))};
 const floorMat=material(`
 uniform float apronEdge,apronSignal,apronDepth,dawnMode;
 uniform vec2 sectors[3];
 uniform vec4 navGate;
 uniform vec3 kiteSpots[${kiteLights}];

 float lineAA(float d,float w){float a=max(fwidth(d)*.62,.004);return 1.-smoothstep(w-a,w+a,abs(d));}
 ${skywaySurface}
 float foot(vec4 shoe,float h){
  vec2 v=pos.xz-shoe.xy;
  vec2 d=vec2(dot(v,shoe.zw),dot(v,vec2(shoe.w,-shoe.z)));
  return exp(-dot(d*d,vec2(.27,.63))/(1.+.4*h)-h*.79);
 }
 void main(){
  vec2 p=pos.xz+yardOffset;
  float dist=length(pos-cameraPosition),r=length(p),m=max(abs(p.x),abs(p.y));
  vec3 V=normalize(cameraPosition-pos);
  vec2 q=abs(mod(p+3.,6.)-3.);
  vec2 tile=floor((p+3.)/6.);
  float cell=hash(tile), seam=max(q.x,q.y)-3.;
  float high=cloud(p*.006),w=cloud(p*.11+.27),grain=cloud(p*.48);
  float wet=smoothstep(.38,.71,.72*high+.28*w);
  float plate=.71+.22*cell+.17*high;
  float highlight=lineAA(seam+.072,.017),gap=lineAA(seam,.042);
  plate*=1.-.71*gap+.25*highlight;
  float vent=lineAA(q.x-2.69,.119)*lineAA(q.y-1.83,.48);
  plate*=1.-.79*vent*(.5+.5*lineAA(mod(q.y,.171)-.085,.052));
  vec3 c=mix(vec3(.061,.093,.131),vec3(.168,.221,.275),smoothstep(.34,.72,cell)*.73);
  bool skyway=apronDepth>apronEdge;
  vec2 bLocal=skyway?p-sectors[p.y>179.?0:p.y> -130.?1:2]:p;
  if(skyway)r=length(bLocal);
  float rim=max(abs(p.x)-apronEdge,abs(p.y)-apronDepth);
  vec3 n=normalize(vec3((w-.5)*.052,1.,(grain-.5)*.059));
  if(dawnMode>.5){
   c=rolledDeck(p,bLocal,V,wet,dist,rim,r);
  }else{
  float mark=max(lineAA(abs(bLocal.x)-8.,.087),lineAA(abs(bLocal.y)-8.,.087));
  mark=max(mark,lineAA(r-29.,.19)+.57*lineAA(r-30.,.06));
  float dash=lineAA(mod(p.y+3.,6.)-3.,1.52)*lineAA(p.x,.21);
  dash=max(dash,lineAA(mod(p.x+3.,6.)-3.,1.52)*lineAA(p.y,.21));
  mark=max(mark,dash);
  float amber=lineAA(rim+2.,.19)+lineAA(rim+1.,.04);
  amber=max(amber,lineAA(rim-1.,1.2)*step(.49,fract((p.x+p.y)*.39)));
  amber=max(amber,lineAA(r-32.,.58)*step(.69,fract(atan(bLocal.y,bLocal.x)*15.2789)));
  float inset=lineAA(abs(mod(p.x+24.,48.)-24.)-14.,.33);
  c*=1.-inset*.66;
  float scrape=smoothstep(.18,.45,grain*.63+w*.37);
  c=mix(c,vec3(.49,.61,.66),sat(mark)*scrape*.77);
  c=mix(c,vec3(.92,.385,.045),sat(amber)*scrape*.92);
  c*=plate*(.51+.47*w+.23*grain);
  vec3 lit=vec3(.44,.61,.85)+shadow(pos,vec3(0.,1.,0.),1.)*vec3(1.45,1.29,1.08);
  c*=lit;
  vec4 proj=mirrorVP*vec4(pos,1.);
  vec2 uv=proj.xy/proj.w*.5+.5;
  float fres=pow(1.-abs(dot(n,V)),3.);
  if(hasMirror>.5){
   vec3 reflection=textureLod(reflectMap,uv+n.xz*vec2(.34,.79),mix(3.8,1.7,wet)).rgb;
   c=mix(c,reflection,(.13+.26*wet+.27*fres)*smoothstep(.0,.04,min(uv.y,1.-uv.y)));
  }
  c+=vec3(.11,.68,1.22)*inset*lineAA(mod(p.y+3.,6.)-3.,.61)*1.85;
  c+=vec3(.97,.34,.037)*lineAA(rim+.25,.065)*2.35;
  if(apronEdge>110.){
   float arc=lineAA(r-90.,.14)+.54*lineAA(r-91.,.055);
   float seg=fract(atan(bLocal.y,bLocal.x)*20.37183);
   float border=lineAA(rim+5.,.31)*step(.48,fract((p.x+p.y)*.125));
   float travel=smoothstep(.06,.91,fract((abs(p.y)-abs(p.x))*.08));
   vec3 beacon=mix(vec3(.035,.71,1.25),vec3(2.,.065,.044),apronSignal);
   c+=beacon*(arc*(.34+.84*step(.18,seg))+border*(.5+travel)+
    .68*lineAA(abs(bLocal.x)-9.,.12)*lineAA(mod(p.y+4.,8.)-4.,1.43));
   c+=vec3(1.,.17,.015)*smoothstep(-17.,0.,rim)*.25;
  }
  }
  c*=1.-.69*max(foot(padA,padHeights.x),foot(padB,padHeights.y));
  if(skyway){
   // Delineate the three decks with cross-strips, sector colours and a
   // pair of uninterrupted guide rails following the actual rendezvous.
   float along=clamp((sectors[1].y-p.y)/(sectors[1].y-sectors[2].y),0.,1.);
   float lane=p.x-mix(mix(sectors[0].x,sectors[1].x,clamp((sectors[0].y-p.y)/(sectors[0].y-sectors[1].y),0.,1.)),sectors[2].x,along);
   float j=abs(lane),rail=lineAA(j-18.,.25);
   float bars=lineAA(mod(p.y,16.)-8.,4.75);
   vec3 route=p.y>179.?vec3(.07,1.1,1.64):p.y> -130.?vec3(1.7,.74,.1):vec3(.4,.58,1.9);
   float crossLane=min(abs(p.y-179.),abs(p.y+130.));
   float bands=lineAA(crossLane-6.,.35)+lineAA(crossLane-.6,.63)*step(.35,fract(p.x/6.));
   float arrow=lineAA(mod(p.y-.55*j+12.,24.)-12.,.54)*(1.-smoothstep(4.,5.,j));
   c*=1.-.28*lineAA(j-18.,1.2);
   if(dawnMode>.5){
    float worn=smoothstep(.21,.51,mix(grain,w,.27));
    float ink=lineAA(mod(p.y-.64*j+4.,8.)-4.,1.56)*(1.-smoothstep(1.84,2.18,j));
    float strip=lineAA(j-4.1,.083)+.22*lineAA(j-4.48,.041);
    c=mix(c,vec3(.96,.469,.056)*(.81+.26*grain),sat(ink*.66+strip*.42)*worn*.62*(1.-navGate.z));
    c+=route*(.21*bars*rail+.17*bands);
   }else c+=route*((.29+.77*bars)*rail+bands+.34*arrow);
   if(navGate.z>0.){
    vec2 course=normalize(navGate.xy-yardOffset);
    vec2 ahead=p-yardOffset;
    float s=dot(course,ahead);
    float l=abs(dot(vec2(course.y,-course.x),ahead));
    float remaining=length(navGate.xy-p);
    // Range-locked chevrons leave a continuous path to the actual gate,
    // including when the pilot rejoins the route from either flank.
    float flow=smoothstep(.15,1.,fract(-remaining/48.-tm*.97));
    float head=lineAA(mod(remaining-.71*l+8.,16.)-8.,.66)*(1.-smoothstep(4.7,5.4,l));
    float rails=lineAA(l-7.2,.18)+.58*lineAA(l-7.85,.08);
    float lacquer=(.52+.48*flow)*lineAA(l-7.2,.76)*.38;
    float guide=smoothstep(0.,7.,s)*smoothstep(63.,68.,remaining)*step(s,length(navGate.xy-yardOffset));
    float ring=lineAA(remaining-66.,.58)+.62*lineAA(remaining-64.8,.21);
    float cycle=.55+.45*sin(4.5*tm);
    vec3 gold=vec3(2.5,1.08,.075);
    c*=1.-.39*guide*(1.-smoothstep(7.,8.,l))*navGate.z;
    if(dawnMode>.5){
     float fwd=smoothstep(0.,4.,s)*smoothstep(60.,67.,remaining)*step(s,length(navGate.xy-yardOffset));
     float path=lineAA(mod(remaining-.59*l+4.,8.)-4.,1.76)*(1.-smoothstep(2.31,2.57,l));
     float edgeLight=lineAA(l-4.51,.064);
     float chip=smoothstep(.21,.52,.54*grain+.46*w);
     c=mix(c,vec3(1.13,.565,.056)*(.87+.39*flow),navGate.z*fwd*chip*path);
     c+=gold*navGate.z*(ring*(1.14+.46*cycle)+fwd*(.22*edgeLight+flow*path*.27));
    }else c+=gold*navGate.z*((1.6+cycle)*ring+guide*(lacquer+(.26+.8*flow)*rails+head*(.7+flow*1.6)));
   }
  }
  c+=boostLight(pos)*(.31+wet*.37);
  float grainBounce=(.25+wet*.4)*plate;
  if(pulseContact.w>.001)c+=vec3(.9,.23,.025)*pulseLight(pulseContact,pos,n,.022)*grainBounce;
  if(burstLight.w>.001)c+=vec3(1.36,.41,.056)*pulseLight(burstLight,pos,n,.0032)*grainBounce;
  if(pulseSource.w>.001)c+=vec3(.04,.36,.89)*pulseLight(pulseSource,pos,n,.022)*grainBounce;
  for(int j=0;j<${kiteLights};j++){
   vec3 b=kiteSpots[j];
   if(b.z<0.)continue;
   vec2 offset=p-b.xy;
   float radius=length(offset);
   c*=1.-.58*exp(-.055*radius*radius);
   if(b.z>.5&&radius<7.){
    float arc=fract(atan(offset.y,offset.x)*3.81972);
    float ring=lineAA(radius-5.6,.088)*smoothstep(.14,.25,arc);
    float notch=lineAA(min(abs(offset.x),abs(offset.y)),.11)*lineAA(radius-5.55,.68);
    c+=vec3(1.,.31,.029)*(1.75*max(ring,notch)+.16*lineAA(radius-5.62,.44));
   }
  }
  if(dawnMode>.5)c=mix(c,morningMist(-V),1.-exp(-.00187*max(0.,dist-30.)));
  else c=mix(c,vec3(.133,.209,.293),1.-exp(-.0049*max(0.,dist-12.)));
  gl_FragColor=vec4(c,1.);
 }`);
 begin();box(0,-.125,0,268,.25,268,iron);
 const floor=finish('flight apron',horizon,floorMat);
 let state=7142;const rnd=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
 begin();
 // A low guard ring keeps the chase camera clear. Beyond are pressure
 // locks, stacked maintenance terraces, power spines and elevator stays.
 for(let quadrant=0;quadrant<4;quadrant++)local(0,0,0,0,quadrant*Math.PI/2,0,()=>{
  for(let i=-9;i<=9;i++){
   const x=i*12;
   box(x,-.02,-110,11.8,.6,3.8,iron);
   box(x,.32,-109,11.8,.115,.33,steel);
   box(x,.44,-108.9,4.5,.12,.22,lamp,4);
   for(const s of [-1,1]){
    box(x+s*5.11,.42,-110.3,.93,.9,2,ochre);
    box(x+s*5.11,.98,-110.3,.73,.19,1.65,cool,4);
   }
   local(0,0,-12,0,0,0,()=>{
   const h=5+3*rnd()+(i%4===0?4:0);
   box(x,h*.5-1.5,-127,11.8,h+3,10,iron);
   box(x,h-.4,-126.2,11.82,.94,10.8,steel);
   box(x,h-1.86,-121.84,10.83,1.55,.48,ink);
   for(let j=-4;j<=4;j++)box(x+j*1.16,h-1.77,-121.45,1.02,.63,.18,rnd()>.19?cool:ink,rnd()>.32?3:1);
   for(let j=0;j<3;j++)box(x,h*.57-j*.61,-121.92,9.8,.31,.46,charcoal);
   for(const s of [-1,1])beam([x+s*4.84,0,-119.1],[x+s*5.73,h,-122.2],1.05,1.21,steel);
   if(i%3===0){
    const tall=21+rnd()*23;
    box(x,tall*.5,-145,7.3,tall,9.2,charcoal);
    box(x+2,tall*.5,-139.74,2.34,tall*.99,1.67,steel);
    box(x-1,tall*.54,-140.24,1.33,tall*.88,.71,white);
    box(x-1.1,tall*.61,-139.72,.34,tall*.52,.22,led,4);
    for(let j=0;j<5;j++)box(x,tall*.61+j*1.7,-145,9,.48,11,iron);
    box(x,tall+1,-145,9.3,2.1,10.5,white2);
    box(x,tall+2.21,-145,9.6,.6,10.7,red);
    tube(x+2,tall+6,-145,.19,9,steel);
    box(x+2,tall+10.6,-145,.65,.7,.6,ruby,8);
    for(const s of [-1,1])beam([x,tall-2,-145],[x+24*s,0,-153],.24,.28,black);
   }
   const width=8+rnd()*7,H=7+rnd()*64;
   box(x,H*.5-3,-195-19*rnd(),width,H,12,iron);
   for(let j=0;j<5;j++)box(x+2,H*.59+j*1.84,-182,5,.38,24,j===2?cool:steel,j===2?3:1);
   });
  }
  for(const sign of [-1,1])local(sign*74,0,-181,0,0,0,()=>{
   tube(0,53,0,5.5,114,iron,1,12,2);
   for(let i=0;i<6;i++){
    tube(0,41+i*9,0,6.1-i*.45,1.9,i%3?white2:ochre,1,12);
    tube(0,39+i*9,0,5.65-i*.43,.45,cool,3,12);
   }
   tube(0,128,0,1.3,50,steel);
   beam([0,95,0],[-27,1,-23],.38,.45,ink);
   beam([0,95,0],[27,1,-23],.38,.45,ink);
   box(0,153,0,1.1,1.,1.,ruby,8);
  });
 });
 // Broken arcs high above the range give a constant scale reference while turning.
 for(let j=-21;j<24;j++){
  const arc=(k,r,y)=>[r*Math.sin(k*.055),y+32*Math.cos(k*.055),-r*Math.cos(k*.055)];
  for(const [radius,y,w,c] of [[248,23,5.4,steel],[244,21,1.3,iron],[241,19,.49,cool]]){
   beam(arc(j,radius,y),arc(j+1,radius,y),w,w*.73,c,c===cool?3:1);
  }
  if(j%3===0)box(...arc(j,246,21),8,8,8,ink);
 }
 const perimeter=finish('mooring towers',horizon,worksMat);
 // Only the static meshes change footprint. KITE, debris and trails stay in metres.
 // High suspension galleries, with all supports beyond the flight envelope.
 begin();
 for(const [k,z] of [404,179,-130,-393].entries()){
  const lampColor=[cool,led,lamp,cool][k],y=k%2?68:82;
  for(const s of [-1,1]){
   const x=336*s;
   box(x,64,z,17,145,23,iron);
   box(x,88,z,21,27,28,steel);
   box(x,134,z,18,3,24,white2);
   for(const t of [-1,1]){
    beam([x,130,z+t*8],[s*116,y+3,z+t*4],.74,.8,steel);
    beam([x,103,z+t*8],[s*198,y+2,z+t*4],1.1,.8,black);
    box(x+s*4,139,z+t*8,1.9,3,1.9,ruby,8);
    beam([x,4,z+t*6],[s*211,y,z+t*5],6,5,steel);
   }
   box(s*285,y-21,z,28,23,17,iron);
   box(s*285,y-21,z+9,22,3,1,lampColor,4);
  }
  box(0,y,z,676,5,14,iron);
  box(0,y+4,z,674,3,16,steel);
  for(let i=-11;i<=11;i++){
   const x=i*28,h=i%4===0?12:5;
   box(x,y-h*.5,z,18,h,13,i%4?ink:steel);
   box(x,y-h,z,13,.78,9,lampColor,4);
   for(const s of [-1,1]){
    box(x,y+2,z+s*8,18,.84,1.2,lampColor,3);
    beam([x-14,y-2,z+s*7],[x,y+7,z+s*7],1.3,1.3,charcoal);
    if(i%4===0){
     box(x,y-6,z+s*7.5,6,8,1.5,ochre);
     box(x,y-6,z+s*8.37,3,3,.35,lamp,4);
    }
   }
  }
 }
 // The edge skyline is authored in metres to avoid stretching the older deck.
 for(const s of [-1,1])for(let i=-9;i<=9;i++){
  const x=s*(350+33*rnd()),h=26+rnd()*102,z=i*50;
  box(x,h*.5-8,z,27,h+16,34,iron);
  box(x-s*11,h*.55,z,9,h*.91,21,white2);
  box(x-s*16,h*.55,z,.92,h*.65,1.36,cool,4);
  box(x,h,z,31,4,38,steel);
  box(x,h+4,z,12,5,20,ink);
  for(let k=0;k<3;k++)box(x,h-6-4*k,z,29,1.22,35,k?steel:lamp,k?1:3);
  box(x,h+8,z,1,2,1,ruby,8);
 }
 const galleries=finish('SKYWAY / suspension galleries',horizon,worksMat);
 const gateMat=material(`
 uniform float dawnMode;
 uniform vec4 navGate;
 void main(){
  vec3 q=pos+vec3(yardOffset.x,0.,yardOffset.y)-vec3(navGate.x,0.,navGate.y);
  float t=q.y/82.,a=atan(q.z,q.x);
  float ribbons=pow(abs(cos(a*3.+tm*.44)),24.);
  float cut=pow(1.-fract(t*3.-tm*1.27),9.);
  float strength=(.43+.79*ribbons+.83*cut)*(1.-smoothstep(.37,1.,t));
  float rim=pow(1.-abs(dot(normalize(cameraPosition-pos),normalize(nrm))),3.);
  strength+=rim*(1.-t)*1.28;
  gl_FragColor=vec4(vec3(2.52,1.01,.056),strength*navGate.z*(dawnMode>.5?.64:1.));
 }`);
 gateMat.transparent=true;gateMat.side=T.FrontSide;gateMat.depthWrite=false;gateMat.blending=T.AdditiveBlending;
 begin();tube(0,41,0,6,82,cool,3,24);
 const gate=finish('SKYWAY / next sector',horizon,gateMat);
 let sea,skyfield,front,maritime=false,aloft=false,urban=false;
 const flightScenes=new Map();
 const dawn=buildDawn(horizon,material);
 const facilities=buildFacilities(horizon,material);
 function resize(bound,signal,depth=bound,mission){
  maritime=cockpit.ocean&&!fitting.active;
  aloft=cockpit.sky&&!fitting.active;
  if(aloft){
   if(!flightScenes.has(cockpit.city))flightScenes.set(cockpit.city,buildStratos(horizon,cockpit.city));
   skyfield=flightScenes.get(cockpit.city);
  }
  for(const view of flightScenes.values())view.group.visible=aloft&&view===skyfield;
  urban=cockpit.front&&!fitting.active;
  if(urban&&!front)front=buildCityFront(horizon,material);
  if(front)front.group.visible=urban;
  const outdoors=maritime||aloft||urban;
  if(maritime&&!sea)sea=buildOcean(horizon);
  if(sea)sea.group.visible=maritime;
  uniforms.seaMode.value=+outdoors;
  sky.visible=floor.visible=!outdoors;
  const active=!outdoors&&depth>bound&&cockpit.dawn;
  uniforms.dawnMode.value=active?1:0;
  cam.far=uniforms.farZ.value=outdoors?5000:active?1600:680;
  dawn(active,lab.t);
  perimeter.visible=!active&&!outdoors;
  const f=(bound+6)/(fieldLimit+6);
  const dim=(depth+6)/(fieldLimit+6);
  floor.scale.set(f,1,dim);perimeter.scale.set(f,1,dim);
  galleries.visible=depth>bound&&!active&&!outdoors;
  // Keep even the diagonal ray of the cubical sky inside the 680 m far plane.
  sky.scale.setScalar(galleries.visible?1.07:1);
  uniforms.apronDepth.value=depth;
  const dst=mission?.nav;
  gate.visible=!!dst;
  if(dst){
   gate.position.set(dst.x,0,dst.z);
   uniforms.navGate.value.set(dst.x,dst.z,gaitEase((mission.distance-66)/13),0);
  }else uniforms.navGate.value.z=0;
  uniforms.apronEdge.value=bound;uniforms.apronSignal.value=signal;
 }
 return {yard,horizon,resize,makeOrrery:()=>buildOrrery(horizon,material),
  get ocean(){return maritime?sea:null},
  get stratos(){return aloft?skyfield:null},
  get front(){return urban?front:null},
  get sky(){return urban?front.sky:aloft?skyfield.sky:maritime?sea.sky:sky},
  get floor(){return urban?front.floor:maritime?sea.water:floor},
  facilities,kites:buildKites(horizon,material),beacons,pulses:makePulses(horizon)};
}
