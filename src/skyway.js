// SKYWAY 1.27. Exterior geometry is expressed in metres in the same sliding
// world as KITE. Neither the target painting nor screen UVs drive the horizon.
const dawnLight=`
const vec3 dawnDir=normalize(vec3(.143,.072,-1.));
vec3 morningMist(vec3 ray){
 float s=max(0.,dot(ray,dawnDir));
 float band=exp(-abs(ray.y-.018)*10.);
 return mix(vec3(.057,.102,.187),vec3(.214,.296,.421),band)
  +vec3(.71,.294,.095)*(.095*pow(s,4.)+.42*pow(s,24.)+.74*pow(s,148.))*(.52+.48*band);
}
`;
const morningSky=dawnLight+`
vec3 sunrise(vec3 d){
 float h=max(0.,d.y);
 vec3 dusk=morningMist(d);
 vec2 st=vec2(atan(d.z,d.x),asin(clamp(d.y,-1.,1.)));
 vec2 starUV=st*318.;
 float intensity=hash(floor(starUV));
 float star=smoothstep(.985,1.,intensity)*gauss(length(fract(starUV)-.5)*5.7);
 vec3 sky=mix(vec3(.004,.013,.035)+vec3(.62,.83,1.)*star*.47,dusk,exp(-h*7.4));
 // Sphere with an apparent radius of 42 degrees. Compress the cloud
 // layers towards the limb; the scattering band follows the sphere.
 vec3 axis=normalize(vec3(.645,-.398,-.663));
 float mu=dot(d,axis),r=mu-.75;
 vec3 east=normalize(cross(vec3(0.,1.,0.),axis));
 vec3 N=normalize(d*(mu-sqrt(max(0.,mu*mu-.5625)))-axis);
 vec2 p=vec2(dot(N,east),dot(N,cross(axis,east)));
 vec2 a=p*vec2(2.82,4.22)+vec2(.22,.41);
 a+=vec2(.12*cloud(a*.77),.18*cloud(a*.63+.31));
 float m=cloud(a),c=cloud(a*vec2(2.3,4.16)+m*.26);
 float g=cloud(a*vec2(5.,9.)+c*.113),b=cloud(a*vec2(12.,15.)+.085*g);
 float clouds=smoothstep(.516,.66,.33*m+.28*c+.25*g+.14*b);
 float space=1.-smoothstep(.01,.24,r);
 float twilight=exp(-abs(d.y)*7.);
 vec3 sea=mix(vec3(.004,.028,.098),vec3(.035,.119,.37),space*space);
 vec3 cloudLit=mix(vec3(.38,.56,.91),vec3(1.27,1.49,1.71),.7*b+.3*g);
 cloudLit=mix(cloudLit,vec3(1.8,.89,.406),twilight*.72);
 vec3 planet=mix(sea,cloudLit*mix(.32,1.,b),clouds)*(.47+.43*space);
 planet+=vec3(.02,.123,.35)*exp(-max(r,0.)*29.);
 sky=mix(sky,planet,smoothstep(-.001,.001,r));
 sky+=(vec3(.072,.42,1.84)*exp(-abs(r)*116.)+vec3(.65,1.24,1.88)*exp(-abs(r)*640.));
 float mist=exp(-max(d.y,0.)*25.);
 sky=mix(sky,dusk,mist*.91);
 float strata=cloud(vec2(st.x*2.,st.y*15.7)+.13*cloud(st*7.));
 sky+=vec3(.36,.21,.14)*smoothstep(.53,.71,strata)*gauss((d.y-.036)*27.)*max(0.,-d.z);
 float edge=length(d-dawnDir);
 vec3 amber=vec3(1.,.484,.18);
 sky+=amber*(.18*exp(-edge*6.2)+1.27*exp(-edge*24.)+4.6*exp(-edge*75.));
 sky+=vec3(18.,12.,6.)*(1.-smoothstep(.009,.012,edge));
 sky+=vec3(1.5,.71,.28)*gauss((d.y-dawnDir.y)*556.)*exp(-edge*7.);
 return sky;
}
`;
// Directional brushed titanium. Broad specular lobe is evaluated even on
// the mobile tier without a planar reflection. Fine lines die before Nyquist.
const skywaySurface=dawnLight+`
vec3 rolledDeck(vec2 p,vec2 localPos,vec3 V,float wet,float dist,float rim,float r){
 vec2 a=p;
 float narrow=1.-smoothstep(36.,126.,dist);
 float lane=mod(a.x+25.,50.)-25.;
 float channel=abs(lane);
 float id=floor((a.x+3.7)/7.4);
 a.y+=floor(hash(vec2(id,5.2))*5.)*1.14;
 vec2 tile=vec2(7.4,4.56);
 vec2 st=a/tile+.5,uv=abs(fract(st)-.5)*tile;
 vec2 e=tile*.5-uv;
 float cell=hash(floor(st));
 float edge=min(min(e.x,e.y),.707*(e.x+e.y-.14));
 float aa=max(.009,.68*length(fwidth(a)));
 float grime=cloud(p*.29);
 float scratches=cloud(p*vec2(.65,.048)+cell);
 float grain=ns(p*vec2(.07,.42)+cell);
 float pool=smoothstep(.34,.68,.48*wet+.34*scratches+.18*grime);
 float faced=.42+.53*cell+.22*pool;
 vec3 paint=vec3(.069,.088,.121)*faced*(.78+.46*grime+.21*grain+.26*scratches);
 float gap=lineAA(edge,.029),lip=lineAA(edge-.06,.022);
 float bolts=lineAA(length(e-vec2(.255,.215)),.053);
 paint*=1.+narrow*(.74*lip-.73*gap-.71*bolts-.138*lineAA(edge,.128));
 float groove=lineAA(channel-12.,.074)+.38*lineAA(channel-12.32,.029);
 float drain=lineAA(channel-15.,.69)*lineAA(mod(p.y+6.,12.)-6.,4.53);
 float grid=lineAA(mod(p.y,.155)-.0775,.027);
 float rail=lineAA(channel-19.,.72)+.75*lineAA(channel-9.3,.29);
 float trough=lineAA(channel-19.,.48);
 paint*=1.-.63*groove-.44*rail-drain*(.82-.36*grid*narrow);
 float inset=lineAA(uv.y-1.82,.12)*lineAA(uv.x-2.52,.42);
 float mask=lineAA(uv.x-3.28,.18)*lineAA(uv.y,1.13);
 paint*=1.-narrow*(inset*.65+mask*(.2+.3*grid));
 float stipple=step(.5,cell)*lineAA(uv.x,2.95)*lineAA(uv.y,1.38);
 float knurl=ns(p*vec2(.64,.43));
 paint*=1.-stipple*narrow*(.21+.23*knurl);
 float chip=smoothstep(.23,.47,grime*.58+knurl*.25+grain*.17);
 float arc=lineAA(r-29.,.13)+.54*lineAA(r-29.59,.048);
 float sector=lineAA(r-90.,.31)*step(.15,fract(atan(localPos.y,localPos.x)*16.));
 float edgePaint=lineAA(channel-10.52,.12)+lineAA(channel-10.84,.048);
 float bands=lineAA(mod(p.y+48.,96.)-48.,.22)*step(.51,fract(p.x*.21));
 float ivory=arc+.52*sector+.92*edgePaint*lineAA(mod(p.y,11.)-5.5,3.9)+bands;
 paint=mix(paint,vec3(.44,.462,.465)*(.62+.27*grain),sat(ivory)*chip);
 float warning=lineAA(channel-11.41,.125)+lineAA(rim+3.,.31);
 warning+=lineAA(channel-17.71,.39)*step(.46,fract(p.y*.84+lane*.8))*(1.-smoothstep(.15,.65,aa));
 paint=mix(paint,vec3(.73,.294,.038),sat(warning)*chip);
 vec3 ray=reflect(-V,vec3(0.,1.,0.));
 vec2 n=vec2(scratches-.5,grime-.5)*(.037+.035*narrow);
 n+=vec2(grain-.5,knurl-.5)*.025*narrow;
 float f=pow(1.-max(0.,V.y),4.);
 float visibility=shadow(pos,vec3(0.,1.,0.),1.);
 vec3 lit=vec3(.26,.4,.65)+vec3(.92,.69,.52)*visibility;
 lit*=.72+.28*smoothstep(-313.,-103.,p.x);
 vec3 color=paint*lit*(1.-.15*pool);
 vec3 refl=morningMist(ray)*.73;
 if(hasMirror>.5){
  vec4 clip=mirrorVP*vec4(pos,1.);
  vec2 xy=clip.xy/clip.w*.5+.5;
  float cap=smoothstep(0.,.06,min(min(xy.x,1.-xy.x),min(xy.y,1.-xy.y)));
  vec3 capture=textureLod(reflectMap,xy+n*vec2(.42,.92),mix(4.1,1.72,pool)+grain*.55).rgb;
  refl=mix(refl,min(capture,vec3(3.4)),cap);
 }
 float glass=(.115+.33*pool+.39*f)*(1.-.77*drain-.51*trough-.37*stipple-.33*narrow*gap);
 color=mix(color,refl,clamp(glass,.02,.78));
 // Broken vertical streak widening towards the player.
 vec2 u=normalize(ray.xz+.0001)-normalize(dawnDir.xz)+n*.94;
 float sx=length(u);
 float beam=gauss(sx/(.014+.027*V.y+.017*grain));
 float wash=gauss(sx/.15);
 float lobe=(beam*2.95+wash*.34)*(.13+.87*pool)*(.39+grain)*exp(-max(0.,V.y-.05)*3.4);
 color+=vec3(1.,.56,.236)*lobe*visibility*(1.-.7*stipple-.91*drain-.49*gap);
 float q=mod(p.y+6.,12.)-6.;
 float light=lineAA(channel-19.,.24)*lineAA(q,.57);
 float glow=gauss((channel-19.)*1.07)*gauss(q*.68);
 color+=vec3(5.75,2.16,.45)*(light+glow*.18);
 color+=vec3(1.,.4,.083)*gauss((channel-19.)*1.9)*gauss((q-2.)*.55)*pool*.31;
 // Limit markings on a grazing ray. Keep a line of light at the boundary.
 color+=vec3(1.24,.32,.026)*(lineAA(rim+.66,.11)+lineAA(rim+3.,.43)*step(.67,fract((p.x+p.y)*.22)));
 color+=mix(vec3(.036,.32,.64),vec3(1.48,.049,.011),apronSignal)*lineAA(r-90.,.12)*.55;
 return color;
}
`;

// Static cladding and lit apertures share one shader. The open throat of each
// hangar is recessed; small maintenance decks give it a human scale.
function buildDawn(yard,material){
 const base=new T.Group();base.name='SKYWAY / dawn docks';yard.add(base);
 const hull=material(dawnLight+`
 void main(){
  vec3 p=pos+vec3(yardOffset.x,0.,yardOffset.y);
  vec3 n=normalize(nrm),v=normalize(cameraPosition-pos);
  float lengthEye=length(cameraPosition-pos);
  vec2 uv=abs(n.y)>.67?p.xz:vec2(abs(n.x)>.65?p.z:p.x,p.y);
  vec2 coord=uv/vec2(9.2,6.2);
  float tile=hash(floor(coord));
  vec2 edge=abs(fract(coord)-.5);
  float cut=max(edge.x,edge.y);
  float dp=clamp(.45*fwidth(cut),.005,.27);
  float cavity=smoothstep(.475-dp,.475+dp,cut);
  float frame=smoothstep(.421-dp,.421+dp,cut);
  float dust=cloud(uv*vec2(.078,.018));
  float grain=cloud(uv*.33);
  float fres=pow(1.-abs(dot(n,v)),4.);
  float heat=sat(dot(n,normalize(vec3(.49,.37,-.83))));
  vec3 metal=base*(.72+.34*tile)*(.55+.5*dust+.3*grain);
  float stroke=step(.57,tile)*smoothstep(.14,.18,edge.y)*smoothstep(.35,.38,edge.x);
  metal*=1.+.26*frame-.55*cavity-.21*stroke;
  vec3 sun=vec3(1.11,.786,.48)*heat;
  vec3 c=metal*(vec3(.28,.415,.64)*(.71+.42*n.y)+sun);
  float streaks=smoothstep(.43,.64,cloud(uv*vec2(.33,.029)));
  float bevel=1.-smoothstep(.0,.045,min(min(uvp.x,1.-uvp.x),min(uvp.y,1.-uvp.y)));
  c*=(.58+.42*smoothstep(0.,32.,p.y))*(1.-.27*streaks-.19*bevel);
  // Warm return below the soffit and on the service decks.
  float bounce=gauss((p.y-83.)*.031)*smoothstep(291.,363.,-p.x);
  c+=vec3(.193,.06,.012)*bounce*(.38+.83*grain);
  float reveal=gauss((p.y-32.)*.07)*smoothstep(308.,349.,-p.x);
  c+=vec3(.017,.034,.06)*reveal;
  c+=vec3(.23,.34,.45)*fres*(.65+heat);
  if(code>2.5){
   c=base*(code<3.5?1.75:5.24);
   if(code>7.5)c*=.33+2.*pow(.5+.5*sin(tm*3.7+p.x*.08),8.);
  }
  float h=exp(-max(0.,p.y)*.028);
  float air=1.-exp(-max(0.,lengthEye-25.)*(.00038+.00095*h));
  c=mix(c,morningMist(-v)*(.55+.45*h),min(.76,air));
  gl_FragColor=vec4(c,1.);
 }`);
 const ivory=0xc7c6be,armour=0x949ba4,slate=0x394358,amber=0xffae54;
 const end=(name,parent=base)=>finish('Skyway / '+name,parent,hull);
 const girder=(a,b,w,c=steel)=>beam(a,b,w,w*.77,c);
 function dock(){
  box(0,62,-30,147,139,54,slate);
  box(0,124,0,148,21,58,armour);
  box(0,117,28,145,13,7,ivory);
  box(0,109,19,116,5,20,ink);
  box(0,107,29,90,.9,1,black);
  box(0,118,32,137,1.4,1.4,iron);
  box(0,116,32,113,.95,1.4,iron);
  for(const s of [-1,1]){
   box(s*62,123,31,18,6,3,slate);
   for(let i=0;i<4;i++)box(s*62,121.6+i*1.1,32.7,15,.64,1,black);
  }
  box(0,75,-2,118,69,4,black);
  box(0,29,10,148,64,45,charcoal);
  box(0,58,19,125,5,31,black);
  box(0,52,32,147,6,7,steel);
  box(0,47,34,147,2,4,ink);
  for(let i=-3;i<4;i++){
   box(i*15,82,2,12,45,2,ink);
   girder([i*15-6,61,5],[i*15+6,97,5],1.12,steel);
   box(i*15,87,4,1,39,3.2,steel);
   box(i*15,85,7,3,2,5,ochre);
   box(i*15,84,10,1.38,1.13,1,lamp,4);
   box(i*15,110,32,11,3,3,slate);
   box(i*15,110,34,6,.8,1,i%3?iron:amber,i%3?1:3);
   box(i*15,26,38,1,32,2.4,ink);
   box(i*15,23,40,.81,21,1.35,steel);
   box(i*15,105,23,6,.98,9,amber,4);
   box(i*15,44,34,11,1.25,1,amber,3);
   for(const h of [13,29])box(i*15,h,32,12,11,3,slate);
   box(i*15,19,34,11,1.3,2,black);
   box(i*15,30,35,10,1.4,1.49,i%3?ivory:ochre);
  }
  for(const y of [61,67]){
   box(0,y,21,111,1.1,18,steel);
   box(0,y+3,30,110,.45,.56,ochre);
   for(let j=-8;j<=8;j++)box(j*6,y+1.4,30,.39,3,.62,ochre);
  }
  for(const s of [-1,1]){
   loft(ivory,[[1,24,42,25,63*s],[58,19,37,21,61*s],[102,20,33,16,56*s],[119,25,35,13,48*s],[137,26,33,9,48*s]],0);
   girder([s*64,13,46],[s*58,97,33],3,iron);
   girder([s*49,68,24],[s*49,96,21],2.3,steel);
   for(const i of [0,1,2]){
    box(s*50,69+i*12,25,1,7,1,lamp,4);
    box(s*43,64+i*13,8,9,4,15,iron);
    box(s*58,74+i*9,39-i,9,1.6,1.5,ink);
   }
   box(s*57,36,45,16,4.7,5,ochre);
   box(s*59,19,48,12,25,5,iron);
   girder([s*54,59,42],[s*46,95,38],2.6,iron);
   for(let j=0;j<9;j++)box(s*64,17+j*3.2,51,5,.9,1,black);
   box(s*57,22,51,3,13,1.1,slate);
   box(s*57,22,52,.9,10,1,lamp,3);
   box(s*64,134,0,8,7,27,iron);
   tube(s*64,145,2,.72,23,white2,1,6);
   box(s*64,157,2,1.8,2,1.8,ruby,8);
  }
  // A girder crane with a real negative space between the rails.
  local(-31,135,3,0,-.19,0,()=>{
   box(0,5,0,14,18,22,slate);box(0,15,0,11,13,17,red);
   for(const s of [-1,1]){
    for(const h of [18,25])box(s*4,h,43,2.1,2.3,126,ochre);
    girder([s*4,7,0],[s*4,20,26],3,red);
    for(let i=0;i<11;i++){
     const z=-16+i*11;
     girder([s*4,18,z],[s*4,25,z+10],1.25,ochre);
    }
   }
   box(0,19,102,11,6,8,red);
   box(0,17,96,12,4.3,7,iron);
   for(const s of [-1,1])box(s*1.5,7,96,.64,23,.64,ink);
   box(0,-5,96,5,5,4,ochre);
   box(0,-8.4,96,2.1,3,2.8,black);
   box(0,26,103,2,1,2,amber,4);
  });
  // Lit edge of a raised service road.
  box(0,8,45,149,6,21,steel);box(0,10,56,148,1.9,1.8,ink);
  box(0,14,54,147,.53,.62,ochre);
  for(let i=-6;i<=6;i++){
   box(i*11,12,54,.65,4,.65,ochre);
   if(i%2===0)box(i*11,9,57,4,.88,1,lamp,4);
  }
 }
 // Bake one module, share its buffers. No tall collision proxies in the
 // existing 640 x 960 m manoeuvre envelope. All overhangs clear the ceiling.
 begin();dock();const bay=end('dry dock');
 let first=true;
 for(const [x,z,ry] of [[-386,0,Math.PI/2],[0,547,Math.PI]]){
  const n=x?3:2;
  for(let j=-n;j<=n;j++){
   const part=first?bay:bay.clone();first=false;
   if(part!==bay)base.add(part);
   part.position.set(x?x:j*154,0,x?j*154:z);
   part.rotation.y=ry;
   part.scale.set(1,x?1.04+Math.cos(j*1.84)*.16:.41+.17*Math.cos(j*1.4),1);
  }
 }
 begin();
 for(let i=-9;i<=9;i++){
  const h=5+(i%4===0?13:0)+3*Math.cos(i*2.3),z=i*54;
  box(362,h*.5-4,z,72,h+7,52,slate);
  box(344,h-2,z,39,6,49,armour);
  box(323,h-2,z,3,3.5,44,black);
  for(let j=-3;j<=3;j++)box(321,h-2,z+j*6,1,1,4,j%3?cool:amber,3);
  if(i%3===0){
   girder([346,h, z],[346,h+26,z+21],5,steel);
   box(346,h+27,z+12,8,5,42,ivory);
   box(346,h+29,z-7,2,1.7,2,ruby,8);
  }
 }
 for(const s of [-1,1]){
  box(0,-7,s*500,667,14,30,iron);
  for(let i=-15;i<=15;i++){
   box(i*22,.4,s*489,20,2.1,6,steel);
   box(i*22,1.1,s*485,4,.45,2,amber,4);
  }
 }
 end('east berths');
 begin();
 for(const s of [-1,1]){
  local(-14,0,-534,0,0,0,()=>{
   const sections=[[0,92,86,0,108*s],[11,76,87,0,102*s],[32,44,62,0,77*s],[82,24,52,0,56*s],[94,20,38,0,54*s]];
   loft([ivory,white2,steel,iron,ivory,armour,steel,slate],sections);
   for(const k of [-1,1]){
    girder([s*119,6,k*45],[s*80,31,k*34],7.2,iron);
    girder([s*80,31,k*34],[s*58,86,k*28],5.3,slate);
    girder([s*91,24,k*35],[s*65,76,k*31],2.1,white2);
    for(let j=0;j<6;j++)box(s*(86-5*j),31+9*j,k*(37-j*1.4),9,1.6,2,j===2?red:steel);
    box(54*s,94,k*11,17,7,13,ink);
    tube(55*s,106,k*11,.82,21,white2,1,6);
    box(55*s,117,k*11,2,2,2,ruby,8);
   }
   box(s*117,8,47,49,9,7,slate);
   for(let i=0;i<7;i++)box(s*(98+i*6),9,51,4,1.6,1,amber,4);
   for(let i=0;i<8;i++){
    const x=s*(169+i*36),h=12+14*Math.sin(i*1.38)**2;
    box(x,h*.5-2,0,33,h+4,42,steel);box(x,h-1,0,34,3,47,white2);
    box(x,h*.58,22,25,3,1,ink);
    box(x,h*.58,23,13,.83,1,amber,3);
   }
  });
 }
 end('split north gate');
 // Elevated service spine described as a continuous cubic in world space.
 const bridge=new T.CubicBezierCurve3(V(40,94,-534),V(34,269,-517),V(-290,192,-166),V(-355,134,336));
 for(let section=0;section<4;section++){
  begin();
  for(let j=section*12;j<(section+1)*12;j++){
   const a=bridge.getPointAt(j/48),b=bridge.getPointAt((j+1)/48);
   const tangent=b.clone().sub(a).normalize(),side=V().crossVectors(tangent,V(0,1,0)).normalize(),up=V().crossVectors(side,tangent);
   const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(side,up,tangent.clone().negate()));
   const l=a.distanceTo(b);
   local(...a.lerp(b,.5).toArray(),q,0,0,()=>{
    box(0,0,0,15,8,l+.3,slate);
    box(0,5.7,0,4,.74,l*.75,ivory);
    box(0,-5.6,0,3,1.2,l*.47,j%3?steel:amber,j%3?0:4);
    box(0,-3,0,10,4.5,l+.15,ink);
    box(0,4.5,0,9,2,l*.83,armour);
    for(const s of [-1,1]){
     box(s*7,2.7,0,2.3,2.54,l*.96,ivory);
     box(s*8.9,-1.5,0,1.1,.6,l*.95,ochre);
     girder([s*8,-2,-l*.43],[s*8,2.3,l*.36],1.2,steel);
     box(s*7,-2,0,2.26,1.45,l*1.02,steel);
     box(s*8,.54,0,.73,.72,l*.75,j%4?iron:ochre);
     box(s*4.5,-5.1,0,1.1,.3,l*.73,j%3?ochre:amber,j%3?0:4);
     if(j%3===0)box(s*8,0,0,2.7,9,3.5,armour);
     if(j%4===0)box(s*8,-3,1.9,2,.69,1,amber,4);
    }
   });
  }
  end('orbital ring '+section);
 }
 begin();
 // One dorsal fin, a recessed habitation band, twin drive pods.
 loft(steel,[[0,33,9],[2.5,51,11],[5.5,42,10],[7,31,8]]);
 box(2,4,0,57,3,8,armour);
 box(2,3,0,53,1.1,10,black);box(1,5.8,0,39,2,11,ivory);
 box(-13,8,0,11,3,6,steel);box(-12,9.75,0,8,1.45,6,white2);
 for(const s of [-1,1]){
  box(-18,3,s*5,14,5,4,iron);
  box(-25,3,s*5,1,2.5,2,cool,4);
  for(let i=0;i<14;i++)box(-16+i*2.8,3,s*5.08,1.65,.42,.49,i%4?amber:cool,3);
 }
 const ferry=end('orbital transport'),fleet=[];
 for(let j=0;j<6;j++){
  const ship=j?ferry.clone():ferry;
  const scale=[1.13,.21,.16,.76,.32,.31][j];
  ship.scale.setScalar(scale);ship.rotation.y=.26+j*.16;
  if(j)base.add(ship);
  fleet.push(ship);
 }
 const vents=deckVents(base,material);
 return (show,t)=>{
  base.visible=show;
  if(!show)return;
  const drift=38*Math.sin(t*.022);
  for(const [i,ship] of fleet.entries()){
   const b=i<3?1:-1,o=i%3;
   ship.position.set(b*(63+drift+o*38),121-o*13+b*11,b*(-297+o*38)+12*Math.sin(t*.027));
  }
  vents.visible=uniforms.atmo.value>0;
 };
}
function deckVents(group,material){
 const plume=material(`
 void main(){
  vec2 uv=uvp.xy;
  vec2 center=uv-vec2(.49,.16);
  vec2 q=uv*vec2(.43,.37)+vec2(.1*code-tm*.017,-tm*.027);
  float drift=cloud(q+.095*cloud(q*1.95+code));
  float w=cloud(q*2.57+.15*drift);
  float density=smoothstep(.27,.75,.63*drift+.37*w);
  float falloff=1.-smoothstep(.03,1.,dot(center*center,vec2(4.4,1.58)));
  float fade=smoothstep(.0,.12,uv.y)*(1.-smoothstep(.6,.96,uv.y));
  vec3 c=mix(vec3(.14,.19,.36),vec3(.94,.83,.76),smoothstep(.22,.72,drift));
  gl_FragColor=vec4(c,density*falloff*fade*.46);
 }`);
 plume.transparent=true;plume.depthWrite=false;
 begin();
 for(let k=0;k<33;k++){
  const x=-296+8*Math.cos(k*43.),z=-482+k*30,h=13+34*Math.sin(k*5.)**4;
  face([V(x+8,-2,z-32),V(x-6,-2,z+32),V(x+8,h,z+32),V(x+19,h,z-32)],white,k+12);
 }
 return finish('Dawn / vent mist',group,plume);
}
