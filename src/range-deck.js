// Floating origin. The unit, local shadow frustum and reflection probe stay
// together. World objects translate by -position, deck shading uses absolute UVs.
function buildRange(){
 const yard=new T.Scene(),horizon=new T.Group();yard.add(horizon);
 const prefix=frag.split('void main(){')[0];
 const material=code=>new T.ShaderMaterial({side:T.DoubleSide,vertexShader:vertex,
   fragmentShader:prefix+'\nuniform vec2 yardOffset;\n'+code,uniforms});
 const skyMat=material(`
 void main(){
  vec3 d=normalize(pos-cameraPosition);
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
 const beacons=kiteNames.map(()=>V());
 uniforms.kiteSpots={value:beacons};
 uniforms.apronEdge={value:fieldLimit};
 uniforms.apronSignal={value:0};
 const floorMat=material(`
 uniform float apronEdge,apronSignal;
 uniform vec3 kiteSpots[3];

 float lineAA(float d,float w){float a=max(fwidth(d)*.62,.004);return 1.-smoothstep(w-a,w+a,abs(d));}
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
  float mark=max(lineAA(abs(p.x)-8.,.087),lineAA(abs(p.y)-8.,.087));
  mark=max(mark,lineAA(r-29.,.19)+.57*lineAA(r-30.,.06));
  float dash=lineAA(mod(p.y+3.,6.)-3.,1.52)*lineAA(p.x,.21);
  dash=max(dash,lineAA(mod(p.x+3.,6.)-3.,1.52)*lineAA(p.y,.21));
  mark=max(mark,dash);
  float rim=m-apronEdge;
  float amber=lineAA(rim+2.,.19)+lineAA(rim+1.,.04);
  amber=max(amber,lineAA(rim-1.,1.2)*step(.49,fract((p.x+p.y)*.39)));
  amber=max(amber,lineAA(r-32.,.58)*step(.69,fract(atan(p.y,p.x)*15.2789)));
  float inset=lineAA(abs(mod(p.x+24.,48.)-24.)-14.,.33);
  c*=1.-inset*.66;
  float scrape=smoothstep(.18,.45,grain*.63+w*.37);
  c=mix(c,vec3(.49,.61,.66),sat(mark)*scrape*.77);
  c=mix(c,vec3(.92,.385,.045),sat(amber)*scrape*.92);
  c*=plate*(.51+.47*w+.23*grain);
  vec3 n=normalize(vec3((w-.5)*.052,1.,(grain-.5)*.059));
  vec3 lit=vec3(.44,.61,.85)+shadow(pos,vec3(0.,1.,0.),1.)*vec3(1.45,1.29,1.08);
  c*=lit;
  vec4 proj=mirrorVP*vec4(pos,1.);
  vec2 uv=proj.xy/proj.w*.5+.5;
  float fres=pow(1.-abs(dot(n,V)),3.);
  if(hasMirror>.5){
   vec3 reflection=textureLod(reflectMap,uv+n.xz*vec2(.34,.79),mix(3.8,1.7,wet)).rgb;
   c=mix(c,reflection,(.13+.26*wet+.27*fres)*smoothstep(.0,.04,min(uv.y,1.-uv.y)));
  }
  c*=1.-.69*max(foot(padA,padHeights.x),foot(padB,padHeights.y));
  c+=vec3(.11,.68,1.22)*inset*lineAA(mod(p.y+3.,6.)-3.,.61)*1.85;
  c+=vec3(.97,.34,.037)*lineAA(rim+.25,.065)*2.35;
  if(apronEdge>110.){
   float arc=lineAA(r-90.,.14)+.54*lineAA(r-91.,.055);
   float seg=fract(atan(p.y,p.x)*20.37183);
   float border=lineAA(rim+5.,.31)*step(.48,fract((p.x+p.y)*.125));
   float travel=smoothstep(.06,.91,fract((abs(p.y)-abs(p.x))*.08));
   vec3 beacon=mix(vec3(.035,.71,1.25),vec3(2.,.065,.044),apronSignal);
   c+=beacon*(arc*(.34+.84*step(.18,seg))+border*(.5+travel)+
    .68*lineAA(abs(p.x)-9.,.12)*lineAA(mod(p.y+4.,8.)-4.,1.43));
   c+=vec3(1.,.17,.015)*smoothstep(-17.,0.,rim)*.25;
  }
  c+=boostLight(pos)*(.31+wet*.37);
  float grainBounce=(.25+wet*.4)*plate;
  if(pulseContact.w>.001)c+=vec3(.9,.23,.025)*pulseLight(pulseContact,pos,n,.022)*grainBounce;
  if(burstLight.w>.001)c+=vec3(1.36,.41,.056)*pulseLight(burstLight,pos,n,.0032)*grainBounce;
  if(pulseSource.w>.001)c+=vec3(.04,.36,.89)*pulseLight(pulseSource,pos,n,.022)*grainBounce;
  for(int j=0;j<3;j++){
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
  c=mix(c,vec3(.133,.209,.293),1.-exp(-.0049*max(0.,dist-12.)));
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
 function resize(bound,signal){
  const f=(bound+6)/(fieldLimit+6);
  floor.scale.set(f,1,f);perimeter.scale.set(f,1,f);
  uniforms.apronEdge.value=bound;uniforms.apronSignal.value=signal;
 }
 return {yard,horizon,resize,floor,sky,kites:buildKites(horizon,material),beacons,pulses:makePulses(horizon)};
}
