// Parts are authored once in local space. One batch per independently moving
// link, shared geometry on the two sides. Use the AT-12 paint and metal pass.
function kitBatch(parent,name,draw,accessory=true){
 begin();draw();
 if(accessory)for(let i=0;i<geo.s.length;i++)geo.s[i]+=20;
 const part=finish(name,parent);
 part.layers.enable(1);
 return part;
}
function kitDrum(z,r,d,color,k=1,n=12,outer=r){
 local(0,0,z,Math.PI/2,0,0,()=>tube(0,0,0,r,d,color,k,n,outer));
}
function kitSpine(color,sections,k=0){
 local(0,0,0,Math.PI/2,0,0,()=>loft(color,sections,k));
}
function kitCore(){
 kitSpine(graphite,[[-1.43,.68,.65],[-1.06,1.01,1.15],[.18,.95,1.08],[1.31,.79,.79],[2.03,.61,.69]],1);
 shell(-.505,0,-.18,.64,.74,1.48,ink,1);
 for(let j of [-1,1]){
  shell(-.578,0,j*.56,.54,.93,.206,steel,2);
  bar([.32,j*.328,-1.03],[.32,j*.328,1.68],.104,nickel,2);
  box(.481,j*.164,.08,.088,.057,2.22,0x0aabc8,3);
 }
 // Dark blue well down the outside, with a separate travelling light.
 box(.475,0,.175,.099,.328,2.62,0x102633,1);
 box(.536,0,.214,.046,.099,2.44,0x3ad4e3,3);
 for(let i=0;i<6;i++)box(.54,0,-.83+i*.34,.068,.21,.034,iron,1);
 kitDrum(1.689,.512,.34,ink,1,8);
 kitDrum(1.89,.517,.097,nickel,2,8,.461);
 kitDrum(2.13,.446,.412,graphite,1,8,.432);
 kitDrum(2.369,.431,.096,black,1,8,.401);
 kitDrum(2.427,.349,.034,0x55efff,4,8);
 kitDrum(2.45,.295,.02,0x08121d,1,8);
 for(let j=0;j<3;j++)shell(.07,0,-1.41-j*.047,.5-j*.066,.677-j*.083,.05,j===1?oxide:iron,1);
 for(const s of [-1,1])box(.09,.22*s,-1.52,.249,.043,.08,led,3);
}
function kitCheek(){
 // Substantial ivory shells on either side of the emissive rail.
 kitSpine([ash,ceramic,ceramic,ash,ash,shale,iron,ash],
  [[-1.39,.512,.22,-.397,.08],[-.92,1.12,.604,-.509,.07],[-.13,1.157,.629,-.485,.087],
   [1.32,.982,.45,-.438,.098],[2.219,.64,.199,-.389,.057]]);
 local(.655,0,0,0,Math.PI*.5,0,()=>{
  plate([[-2.219,.271],[-1.946,.482],[-.713,.71],[.07,.806],[.36,.71],[-.071,.405],[-1.317,.248]],-.018,.232,ceramic,.035);
  plate([[-.066,.391],[.426,.731],[.81,.832],[1.452,.422],[1.162,.23],[.267,.17]],.053,.267,ceramic,.034);
  plate([[.05,.539],[.414,.79],[.814,.862],[1.013,.731],[.713,.678],[.095,.47]],.062,.087,oxide,.016);
  plate([[-2.06,.358],[-1.832,.498],[-1.229,.569],[-1.469,.408]],-.004,.053,oxide,.013);
  studs(.059,[[.964,.409],[.528,.294]],.029);
  slit(.646,.389,.062,.302,.047,.521);
 });
 for(let i=0;i<4;i++)box(-.22,.80,-.88+.148*i,.391,.057,.08,ink,1);
 box(-.341,.632,.756,.116,.106,.809,oxide,0,true);
 bar([.085,.365,-1.26],[.085,.365,1.789],.094,iron,1);
}
function kitRing(){
 for(let i=0;i<8;i++)local(0,0,0,0,0,i*tau/8,()=>{
   box(0,.445,2.153,.157,.093,.323,i%2===0?nickel:iron,2);
   box(0,.502,2.102,.081,.036,.156,i%2?0x12acca:oxide,i%2?3:0);
 });
}
function kitHilt(){
 kitDrum(-.024,.157,2.161,ink,1);
 for(let i=-6;i<=6;i++)kitDrum(i*.112,.178,.054,graphite,1,10);
 for(let s of [-1,1]){
  kitDrum(.652*s,.207,.078,copper,2);
  kitDrum(.854*s,.19,.338,ceramic,0,8,.213);
  kitDrum(1.03*s,.228,.091,ink,1,10);
  kitDrum(1.09*s,.173,.039,led,3,10);
  box(.17,0,.894*s,.08,.104,.19,oxide);
 }
 kitDrum(1.176,.21,.107,nickel,2,8,.16);
 kitDrum(1.23,.127,.02,led,5);
}
function kitHip(){
 kitSpine(ink,[[-.935,.516,.54],[-.354,.853,.688],[.739,.68,.659],[1.24,.588,.59]],1);
 kitSpine(ceramic,[[-1.039,.48,.308,-.046],[-.479,.944,.619,-.146],[.637,.846,.517,-.17],[1.053,.687,.33,-.18]]);
 local(.467,0,0,0,Math.PI*.5,0,()=>{
  plate([[-.996,.145],[-.68,.374],[.434,.444],[.994,.164],[.647,-.184],[-.332,-.181]],.023,.211,ash,.036);
  slit(-.039,.159,.031,.933,.156,.068);
  box(-.021,.161,.053,.646,.064,.021,lamp,4);
  stamp(.436,.007,.033,.257,6);
 });
 for(let i=0;i<4;i++)box(.017,.45,-.445+i*.152,.481,.047,.07,graphite,1);
 box(.015,.165,-.934,.294,.057,.13,lamp,3);
 kitDrum(1.24,.333,.337,iron,1,8);
 kitDrum(1.396,.32,.08,black,1,10);
 kitDrum(1.449,.24,.033,0xff9832,3,8);
 kitDrum(1.48,.194,.02,ink,1,8);
}
function kitPod(){
 kitSpine(graphite,[[-1.265,.46,.642],[-1.04,.661,.869],[.643,.687,.843],[1.003,.618,.725]],1);
 kitDrum(-.97,.32,.53,iron,1,8);
 for(let i of [-1,1]){
  local(0,.201*i,0,0,0,0,()=>{
   kitDrum(1.023,.199,.129,nickel,2,8);kitDrum(1.089,.161,.073,black,1,8);
   kitDrum(1.115,.102,.047,lamp,4,10,.079);
  });
  box(.137*i,0,-1.262,.055,.446,.052,0xff9024,3);
 }
 for(let j=0;j<5;j++)box(0,-.414,-.61+j*.163,.512,.102,.085,steel,2);
}
function kitLid(){
 kitSpine(ceramic,[[-1.342,.39,.331,-.107],[-.73,.68,.744,-.067],[.81,.674,.694,-.064],[1.191,.616,.342,-.22]]);
 // Recessed intrados and a conspicuous orange reveal line.
 box(0,-.281,.071,.546,.066,1.726,iron,1);
 box(0,-.318,.474,.491,.038,.222,oxide);
 box(0,.428,-.532,.44,.024,.119,oxide);
 for(let j=0;j<3;j++)box(0,.429,-.251+j*.158,.343,.031,.07,ink,1);
 for(const s of [-1,1])local(.327*s,0,0,0,s*Math.PI*.5,0,()=>{
  plate([[-.696,.221],[-.487,.384],[.29,.421],[.884,.068],[.373,-.179],[-.526,-.158]],.007,.106,ash,.031);
  slit(-.218,.204,.016,.547,.052);
  studs(.012,[[-.429,-.014],[.333,.065]],.023);
 });
}
function kitVane(){
 // A tapered spar, milled on both faces. The aft face remains legible in chase view.
 bar([-.12,0,0],[1.759,.069,0],.153,iron,1,10,.11);
 bar([.04,0,-.236],[.04,0,.236],.239,graphite,1,10);
 for(const side of [-1,1])local(0,0,0,side<0?Math.PI:0,0,0,()=>{
  const plateSide=(points,z,d,col,b,k=0)=>plate(points.map(([x,y])=>[x,y*side]),z,d,col,b,k);
  plateSide([[.18,.081],[.82,.162],[1.21,.087],[2.42,.319],[4.07,.354],[5.315,.16],[3.772,-.058],[1.938,-.257],[1.098,-.124],[.487,-.185]],.092,.122,graphite,.022,1);
  plateSide([[1.06,.103],[2.057,.355],[3.747,.452],[4.856,.321],[5.46,.154],[4.18,.207],[2.288,.171],[1.472,.024]],.124,.179,ceramic,.024);
  plateSide([[1.398,-.012],[2.298,.119],[4.759,.166],[4.122,.068],[2.183,-.008],[1.708,-.13]],.122,.051,0x38cedf,.009,3);
  plateSide([[.302,.109],[.682,.264],[1.392,.183],[1.15,-.154],[.674,-.262],[.352,-.193]],.161,.18,iron,.023,1);
  plateSide([[.52,.079],[.752,.213],[1.271,.154],[1.214,.018],[.765,-.087]],.174,.073,ash,.016);
  local(.04,0,0,0,0,0,()=>{
   kitDrum(.247,.141,.053,nickel,2,8);kitDrum(.285,.084,.032,copper,2,8);
  });
 });
 box(5.275,.163,0,.151,.045,.148,0x79ffff,4);
}
function makeLoadout(source=null){
 const root=new T.Group();
 // A second pilot shares the exact geometry but has its own pivots and shutters.
 function batch(id,draw){
  if(!source)return kitBatch(root,id,draw);
  const ref=source.root.children[root.children.length];
  if(ref.name!==id)throw Error('Loadout order '+id);
  const copy=ref.clone();copy.position.set(0,0,0);copy.quaternion.identity();copy.scale.setScalar(1);
  root.add(copy);return copy;
 }
 root.name='AT-12 / flight equipment';tracking=true;
 const core=batch('pulse / shroud',kitCore),cheek=batch('pulse / petals',kitCheek);
 const twin=part=>{const obj=part.clone();root.add(obj);return obj};
 const left=twin(cheek);left.scale.y=-1;
 const ring=batch('pulse / rotor',kitRing),hilt=batch('arc / grip',kitHilt);
 const line=batch('arc / pilot light',()=>{kitDrum(.5,.046,1,led,5,10,.019)});
 const inner=batch('pulse / induction plates',()=>{
  for(const s of [-1,1]){
   box(.155,.381*s,.134,.611,.293,2.649,ink,1);
   for(let j=0;j<8;j++){
    const z=-.928+.282*j;
    box(.498,.391*s,z,.078,.276,.156,iron,2);
    box(.556,.391*s,z,.042,.226,.069,0x19cbe8,4);
    box(.158,.545*s,z,.46,.082,.134,copper,2);
    box(.178,.594*s,z,.409,.037,.055,0x1bccf8,4);
   }
  }
 });
 const light=batch('pulse / charge spine',()=>{
  box(.582,0,.22,.031,.109,2.473,0x81faff,6);
  for(const s of [-1,1])box(.571,s*.155,.196,.035,.038,2.326,0x49e6ff,5);
 });
 const mount=batch('chassis / support',()=>both(s=>{
   beam([.72,9.983,-1.12],[2.11,11.396,-1.884],.362,.425,iron);
   beam([1.09,10.274,-1.239],[2.165,10.154,-2.522],.632,.397,graphite);
   shell(1.821,10.232,-2.226,.638,1.337,.753,ash,0,.108);
   for(let j=0;j<3;j++)box(1.816,9.953+.257*j,-2.612,.377,.081,.04,ink,1);
   box(1.816,10.633,-2.612,.22,.047,.045,lamp,3);
   bar([1.125,10.139,-1.287],[1.751,11.325,-1.886],.107,nickel,2,10);
 }));
 const pair=batch('pelvis / rails',()=>both(()=>{
   beam([.724,6.774,-.096],[1.916,6.753,.04],.348,.441,graphite);
   bar([1.2,6.815,.046],[1.783,6.759,.103],.139,nickel,2);
 }));
 function repeat(n,draw,id){
  const base=batch(id,draw);return Array.from({length:n},(_,i)=>i===0?base:twin(base))
 }
 const hips=repeat(2,kitHip,'link / side shell'),pods=repeat(4,kitPod,'link / cells');
 const struts=repeat(2,()=>{
  bar([0,0,0],[0,0,1],.147,nickel,2,10);
  bar([0,0,.04],[0,0,.51],.186,graphite,1,10);
  bar([0,0,.46],[0,0,.54],.195,ash,0,10);
 },'link / telescopic support');
 const lids=repeat(4,kitLid,'link / shutters'),fans=repeat(6,kitVane,'fan / foil');
 tracking=false;
 function locate(part,m,flip=1){
  part.position.copy(m.pos);part.quaternion.copy(m.rot);part.scale.x=flip;
 }
 function link(obj,frame,dy){
  obj.position.set(0,dy,0).applyMatrix4(frame);
  obj.quaternion.setFromRotationMatrix(frame);
 }
 function sync(p,r){
  const k=p.kit;
  root.visible=!!k&&!p.hideGear;
  if(!root.visible)return;
  root.rotation.y=bodyYaw(p);
  const gun=armMount(p,r),grip=hiltMount(p,r),gap=gaitEase(k.open);
  locate(core,gun);locate(ring,gun);ring.rotateZ(k.spin);
  inner.visible=gap>.04;
  if(inner.visible){locate(inner,gun);inner.scale.y=.75+.51*gap;}
  light.visible=k.charge>.06;
  if(light.visible){
   locate(light,gun);
   light.scale.z=k.charge;light.translateZ(-(1-k.charge)*1.015);
  }
  locate(hilt,grip);
  for(const [i,part] of [[1,cheek],[-1,left]]){
   locate(part,gun);
   part.translateY(i*(.022+.395*gap));part.translateZ(-gap*.316);
   part.rotateX(-.091*i*gap);
  }
  // Running charge is a growing filament. The sampled ribbon takes over on contact.
  const f=p.combat;
  line.visible=!!p.displayBlade||(!f.blade&&f.kind==='blade'&&f.chargeTicks>6);
  if(line.visible){
   line.position.copy(grip.tip);line.quaternion.copy(grip.rot);
   line.scale.z=p.displayBlade||(.72+4.73*gaitEase(f.chargeTicks/chargeLimit));
  }
  link(mount,r.transforms.waist,r.profile.dy);link(pair,r.transforms.pelvis,r.profile.dy);
  for(const [j,s] of [[0,-1],[1,1]]){
   const hip=hipMount(p,s,r);
   locate(hips[j],hip,s);
   const rail=struts[j];
   rail.position.set(s*1.51,6.752+r.profile.dy,.04).applyMatrix4(r.transforms.pelvis);
   const span=hip.pos.clone().sub(rail.position);
   rail.scale.z=span.length();
   rail.quaternion.setFromUnitVectors(V(0,0,1),span.normalize());
   for(let n=0;n<2;n++){
    const i=2*j+n,pod=podMount(r,s,n);
    locate(pods[i],pod,s);locate(lids[i],pod,s);
    const h=gaitEase(k.bays[n]);
    lids[i].translateY(.491);lids[i].translateZ(-1.01);
    lids[i].rotateX(-1.06*h);
    lids[i].translateZ(1.01);
    lids[i].translateY(.112*h);
   }
   for(let n=0;n<3;n++)locate(fans[3*j+n],wingMount(p,s,r,n),s);
  }
 }
 return {root,sync,core,hilt,fans,pods,hips};
}
