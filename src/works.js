// MERIDIAN 0.5.0 — distances in metres. These batches share the bay material.
// No random calls here. The original model and reference capture keep their seed.
const zinc=0x9babb4, enamel=0xd5d1bc, bayGraphite=0x252c31, navy=0x364658,
      soot=0x15191e, bayCopper=0xb97240, vermilion=0xba421c, safety=0xe5a031;
const stair={x:-7.93,front:1.07,top:-2.29,height:2.171,width:1.34,count:12,back:-3.56};
function placard(x,y,z,w,h,row,c=enamel){
 // front-facing transfer, row 0 at top. U and V are in the label atlas.
 const i=geo.u.length;
 face([V(x-w/2,y-h/2,z),V(x+w/2,y-h/2,z),V(x+w/2,y+h/2,z),V(x-w/2,y+h/2,z)],c,15);
 for(let j=i;j<i+16;j+=4){geo.u[j+1]=(7-row+geo.u[j+1])*.125;}
}
function serviceInk(){
 const e=document.createElement('canvas');e.width=1024;e.height=2048;
 const g=e.getContext('2d');
 g.fillStyle='white';g.textAlign='center';g.textBaseline='middle';
 ['01','ACCESS   01','BAY    01','LIFT    02','▲   SERVICE','LIFT    01','A   12','07'].forEach((label,i)=>{
  g.font='900 216px Arial,sans-serif';g.save();g.translate(512,256*i+143);
  g.scale(938/g.measureText(label).width,1.29);g.fillText(label,0,0);g.restore()
 });
 const t=new T.CanvasTexture(e);t.anisotropy=4;return t
}
// A pipe with analytic normals around bends. Rings share vertices along each run.
function pipeRun(points,r,c,k=2,steps=12,sides=10){
 const curve=new T.CatmullRomCurve3(points.map(vec)),F=curve.computeFrenetFrames(steps,false);
 const tint=new T.Color(c),n=V(),v=V(),g=geo;
 for(let j=0;j<=steps;j++){
  const p=curve.getPointAt(j/steps);
  let a=g.s.length;
  for(let i=0;i<sides;i++){
   let f=i*tau/sides;
   n.copy(F.normals[j]).multiplyScalar(Math.cos(f)).addScaledVector(F.binormals[j],Math.sin(f));
   v.copy(p).addScaledVector(n,r).applyMatrix4(matrix);n.applyMatrix3(mm).normalize();
   g.p.push(v.x,v.y,v.z);g.n.push(n.x,n.y,n.z);g.c.push(tint.r,tint.g,tint.b);g.s.push(k);g.u.push(0,0,0,0);
   if(j){let b=a+i,d=a+(i+1)%sides;g.i.push(b-sides,d-sides,b,b,d-sides,d)}
  }
 }
}
function collar(x,y,z,r,band=bayGraphite,bolts=false){
 tube(x,y,z,r*1.21,r*.85,band,1,12);
 for(let s of [-1,1])tube(x,y+s*r*.39,z,r*1.28,r*.16,zinc,2,12);
 if(bolts)for(let s of [-1,1]){
  box(x+s*1.28*r,y,z,r*.39,r*.84,r*.74,steel,2);
  bar([x+s*r*1.32,y-r*.145,z],[x+s*r*1.32,y-r*.145,z+.52*r],r*.12,silver,2,6)
 }
}
function valve(x,y,z,r){
 local(x,y,z,0,0,0,()=>{
  bar([0,0,-1.6*r],[0,0,.22*r],r*.16,zinc,2);
  bar([0,0,-1.23*r],[0,0,-.58*r],r*.55,bayGraphite,1);
  for(let i=0;i<4;i++){
   let a=i*tau/4+.16;
   bar([0,0,-.132*r],[Math.cos(a)*r,Math.sin(a)*r,0],.072*r,vermilion,0,5)
  }
  const loop=Array.from({length:19},(_,i)=>[r*Math.cos(i*tau/18),r*Math.sin(i*tau/18),0]);
  pipeRun(loop,.098*r,0xe05422,0,18,6)
 })
}
function riserBank(x,z,dir,h){
 // Horizontal headers turn into a clamped vertical trunk.
 local(x,0,z,0,0,0,()=>{
  for(let j=0;j<4;j++){
   let X=[0,-.57,-.94,.456][j],r=[.295,.151,.098,.083][j],y=h-j*.49;
   let c=[zinc,steel,bayCopper,silver][j];
   tube(X,.26,0,r*1.24,.52,bayGraphite,1,10);
   bar([X,.19,0],[X,y-1,0],r,c,2,14);
   pipeRun([[X,y-1,0],[X,y-.49,0],[X,y-.163,.14*dir],[X,y,.53*dir],[X,y,1.18*dir]],r,c,2,10,12);
   bar([X,y,1.17*dir],[X,y,dir*10.16],r,c,2,12);
   for(let t of [1.33,3.85,6.82,9.83])local(X,y,dir*t,Math.PI/2,0,0,()=>collar(0,0,0,r));
   for(let t of [.65,2.37,4.73,6.93,9.38,12.41])if(t<y-1)collar(X,t+.086*j,0,r,j===1?vermilion:bayGraphite,j===0);
   for(let yy of [3.11,8.07])if(yy<y-.65){
    tube(X,yy,0,r*1.022,.189,j%2?ochre:vermilion,0,14);
    tube(X,yy+.164,0,r*1.022,.046,white2,0,14)
   }
  }
  for(let t of [2.37,4.73,6.93,9.38,12.41])if(t<h){
   box(-.32,t,-.331,2.51,.16,.19,iron,1);box(-1.05,t,-.16,.15,.34,.6,steel,1);
   box(-.04,t-.319,-.25,.22,.57,.17,bayGraphite,1);
  }
  for(let h1 of [2.72,4.438,6.65]){
   box(-.282,h1,-.58,1.461,.139,.101,steel,1);
   box(-.12,h1,-.74,1.32,.11,.251,iron,1)
  }
  box(-.18,1.48,-.459,1.964,2.96,.418,navy,1,true);
  box(-.154,.186,0,1.97,.372,.942,iron,1,true);
  for(let j of [-1,1])box(-.154+j*.823,.397,.362,.147,.159,.195,safety,10);
  grille(-.783,.692,.51,.513,.366,5);
  box(.432,2.172,.162,.345,.406,.242,navy,1,true);
  bar([.432,2.172,.274],[.432,2.172,.349],.157,bayGraphite,1,16);
  bar([.432,2.172,.349],[.432,2.172,.357],.127,enamel,0,16);
  beam([.414,2.144,.367],[.503,2.243,.367],.013,.015,vermilion);
  box(.126,2.852,.161,1.527,.107,.621,iron,1);
  box(.126,2.793,.446,1.229,.043,.069,0xffc179,3);
  valve(0,1.46,.536,.283);valve(-.571,1.76,.314,.185);
  bar([0,1.501,.1],[0,1.501,.415],.17,steel,2,12);
  box(.414,1.39,.059,.25,.585,.19,iron,1,true);
  box(.414,1.498,.16,.154,.078,.04,0x6edecd,3)
 })
}
function pipeWorks(){
 riserBank(-10.81,2.63,-1,13.31);
 riserBank(14.53,.41,1,12.63);
 for(let j of [-1,1]){
   let x=j<0?-10.99:14.21,z=j<0?-7.63:10.76;
   box(x,12.61,z,1.795,3.28,.68,iron,1,true);
   for(let i=0;i<3;i++)box(x,12.007+.432*i,z,.19,.136,1.15,steel,1);
   for(let n of [1,2]){
    box(x,14.01,z-j*3.29*n,2.36,.12,.233,steel,1);
    for(let u of [-1,1])box(x+u*.898,12.65,z-j*3.29*n,.077,2.78,.137,steel,1);
    box(x,11.287,z-j*3.29*n,1.85,.08,.13,iron,1)
   }
 }
 // High coolant headers following the crane runway.
 for(let s of [-1,1]){
  for(let j=0;j<3;j++){
   let x=s*(10.62+j*.52),y=15.86-j*.32,r=j===0?.296:.153;
   bar([x,y,-21.31],[x,y,23.44],r,j===1?bayCopper:steel,2,12);
   for(let i=-20;i<23;i+=3.75)local(x,y,i,Math.PI/2,0,0,()=>collar(0,0,0,r))
  }
  for(let i=-20;i<23;i+=3.75){
   box(s*11.24,15.01,i,2.07,.136,.22,iron,1);
   for(let u of [10.19,12.19])bar([s*u,15.02,i],[s*u,20.22,i],.044,steel,2,6)
  }
  // Multiple service runs on the far wall, then dog-leg into the upper walkway.
  for(let j=0;j<4;j++){
   let x=s*(9.83+j*.48),z=-19.5-.066*j,y=12.17+j*.45,r=j%2?.117:.191;
   bar([x,.12,z],[x,y-1,z],r,j===1?ochre:zinc,2,10);
   pipeRun([[x,y-1,z],[x,y-.5,z],[x+s*.17,y-.15,z],[x+s*.55,y,z],[s*16,y,z]],r,steel,2,14);
   for(let h of [2.9,5.72,8.48,10.02])collar(x,h, z,r);
  }
  // Service drops in front of the flight-door jambs.
  for(let j=0;j<3;j++){
    let x=15.84-.175*j,z=-8+s*(9.36+.18*j);
    bar([x,.1,z],[x,17.91,z],j===0?.18:.085,j===1?bayCopper:zinc,2,10);
    for(let t=1;t<18;t+=3.12)tube(x,t,z,.247-.057*j,.186,bayGraphite,1,10)
  }
 }
 // Flexible wiring under the gallery, with periodic anchors.
 for(let k=0;k<3;k++){
  const y=5.79-k*.106;
  for(let i=-17;i<18;i+=5.85){
   pipeRun([[-11.68,y,i],[-11.53,y-.38-k*.08,i+1.51],[-11.58,y-.47-k*.12,i+3.82],[-11.68,y,i+5.85]],k===0?.055:.03,k===2?bayCopper:soot,1,10,6);
   if(!k)box(-11.67,y-.1,i,.19,.65,.14,steel,1)
  }
 }
}
// Steel stair with two stringers, open risers and a separate yellow nosing.
function stairs(width,run,height,n,near=true){
 let d=run/n,h=height/n;
 for(let i=0;i<n;i++){
  let z=run-(i+.5)*d,y=(i+1)*h;
  box(0,y-.036,z,width,.072,d+.008,steel,16);
  box(0,y-.041,z+d*.5,width,.082,.041,i%4===0?safety:bayGraphite,1);
  if(near)box(0,y+.001,z+d*.5-.027,width*.99,.009,.067,safety);
 }
 for(let s of [-1,1]){
  let x=s*width*.5;
  beam([x,-.05,run],[x,height-.05,0],.099,.21,iron);
  for(let j=0;j<=4;j++){
   let u=j*.25,y=height*u;
   bar([x,y-.1,run*(1-u)],[x,y+1.01,run*(1-u)],.028,safety,0,6);
   box(x,y+.028,run*(1-u),.109,.199,.136,steel,1)
  }
  for(let y of [.51,1.018])bar([x,y,run],[x,y+height,0],.033,safety,0,8);
  if(near){
   box(x,.074,run,.229,.145,.25,iron,1);
   box(x,.21,run+.079,.083,.063,.045,lamp,4)
  }
 }
}
function footway(){
 const {x,top,front,width,height:y,count}=stair;
 local(x,0,top,0,0,0,()=>stairs(width,front-top,y,count));
 box(x,y-.101,-2.925,1.413,.202,1.27,iron,16);
 box(x,y-.166,-2.288,1.462,.211,.066,ochre,10);
 local(x+.681,y,-2.925,0,Math.PI/2,0,()=>rails(0,0,0,1.27));
 rails(x,y,-3.55,1.364);
 for(let z of [-3.47,-2.41]){
  box(x+.57,y*.5,z,.158,y,.16,iron,1);
  box(x+.57,.081,z,.35,.162,.352,steel,1);
  beam([x+.57,.24,z],[x-.59,y-.125,z],.114,.097,steel)
 }
 // Right pedestal has an access ladder with a return at the top.
 for(let s of [-1,1]){
  bar([9.49+s*.31,.14,-2.11],[9.49+s*.31,3.19,-2.11],.041,safety,0);
  for(let y of [.25,1.91,2.89])box(9.49+s*.31,y,-2.235,.084,.074,.283,steel,1)
 }
 for(let i=0;i<8;i++)bar([9.18,.205+.282*i,-2.108],[9.8,.205+.282*i,-2.108],.032,zinc,2);
 for(let s of [-1,1]){
   let x=s*10.29;
   for(let j of [-1,1]){
    box(x+j*1.363,.941,-2.615,.279,1.831,.291,steel,1,true);
    box(x+j*1.363,.183,-2.615,.502,.366,.511,bayGraphite,1);
    box(x+j*1.363,1.258,-2.459,.177,.555,.05,ochre,10);
    box(x+j*1.26,1.715,-2.37,.21,.087,.109,lamp,4)
   }
   box(x,1.97,-2.251,1.21,.288,.064,navy,1);
   placard(x,1.982,-2.214,1,.207,s<0?5:3);
 }
}
function bollard(x,z){
 tube(x,.058,z,.193,.116,ink,1,8);
 tube(x,.444,z,.103,.882,safety,0,10);
 for(let i=0;i<3;i++)tube(x,.291+i*.179,z,.108,.083,black,1,10);
 tube(x,.918,z,.113,.1,bayGraphite,1,10);
 tube(x,.961,z,.097,.048,lamp,3,10)
}
function airlock(id){
 shell(0,1.431,0,3.19,2.862,1.13,navy,1,.14);
 for(let s of [-1,1]){
  box(s*1.324,1.338,.593,.264,2.68,.214,zinc,1,true);
  box(s*1.324,.7,.712,.13,.77,.059,ochre,10);
  box(s*1.292,2.28,.731,.057,.239,.04,lamp,4);
  box(.867*s,1.183,.607,.116,2.36,.32,soot,1);
  box(.86*s,1.188,.797,.058,2.36,.052,safety,0);
  box(s*.388,1.096,.61,.765,2.192,.101,steel,1,true);
  box(s*.39,1.578,.67,.536,.542,.043,soot,1);
  box(s*.39,1.58,.698,.451,.44,.021,0x43677a,2);
  box(s*.39,1.743,.714,.393,.022,.009,0xffcf8b,3);
  box(s*.154,1.035,.707,.045,.352,.065,bayGraphite,1);
  grille(s*.39,.372,.681,.473,.323,4)
 }
 box(.992,1.367,.737,.193,.364,.142,ink,1);
 box(.992,1.428,.814,.099,.061,.021,led,3);
 box(0,2.339,.649,1.744,.234,.164,ink,1);
 placard(0,2.338,.737,1.118,.156,1);
 box(0,2.64,.854,2.56,.141,.61,bayGraphite,1);
 box(0,2.59,1.148,1.896,.061,.058,0xffc991,3);
 box(0,.028,.966,1.862,.056,.741,steel,16);
 box(0,.046,1.344,1.83,.057,.046,safety);
 for(let a of [-1,1])bollard(a*1.425,1.13);
 if(id){
   // The entrance feeds a pressure module with a vented roof and cable tray.
   shell(0,1.52,-1.351,3.227,3.04,2.46,navy,1,.17);
   box(0,2.921,-.314,3.412,.258,2.143,iron,1,true);
   for(let i of [-1,1]){
    box(i*1.554,1.461,.428,.272,2.946,.614,bayGraphite,1,true);
    box(i*1.553,.321,.511,.381,.643,.733,steel,1,true);
    for(let z of [-.491,-1.761])box(i*1.575,1.451,z,.211,2.94,.247,steel,1);
    pipeRun([[i*1.534,1.191,.835],[i*1.631,2.787,.636],[i*1.312,3.176,.399],[i*1.124,3.25,-1.687]],.055,bayCopper,2,13,8)
   }
   box(-.07,3.243,-.424,1.886,.544,1.291,steel,1,true);
   grille(-.07,3.215,.233,1.699,.425,4);
   for(let a=-2;a<=2;a++)box(a*.372,3.306,-.382,.082,.515,1.433,bayGraphite,1);
 }
}
function reel(x,y,z,r){
 local(x,y,z,Math.PI/2,0,0,()=>{
  tube(0,0,0,r*.84,.52,black,1,16);
  for(let i=-3;i<=3;i++)tube(0,i*.067,0,r*.887,.041,soot,1,14);
  for(let s of [-1,1]){
   tube(0,s*.275,0,r,.065,safety,0,16);
   tube(0,s*.318,0,r*.802,.034,iron,1,16);
   tube(0,s*.356,0,r*.335,.053,zinc,2,10);
   tube(0,s*.388,0,r*.171,.016,black,1,8);
  }
 })
}
function toolChest(x,z){
 local(x,0,z,0,-.12,0,()=>{
  for(let s of [-1,1])for(let t of [-1,1])bar([s*.48,.12,t*.2],[s*.48,.12,t*.3],.119,black,1,10);
  shell(0,.621,0,1.255,.879,.72,vermilion,0,.045);
  for(let i=0;i<5;i++){
   box(0,.326+i*.146,.376,1.082,.121,.053,bayGraphite,1);
   box(0,.359+i*.146,.412,.856,.027,.04,zinc,2)
  }
  box(0,1.102,0,1.34,.082,.812,steel,2);
  for(let i=0;i<3;i++)box(-.29+i*.19,1.243,-.138,.13,.202,.112,i===1?safety:iron,1)
 })
}
function galleries(){
 // Paired fire stairs on rear wall. Service lifts and landings above.
 for(let s of [-1,1]){
  for(let j=0;j<2;j++){
   let bottom=4.2+j*5.27,sign=s*(j===0?1:-1);
   local(s*6.88,bottom,-19.753,0,-sign*Math.PI*.5,0,()=>{
    local(0,0,-3.74,0,0,0,()=>stairs(1.158,7.48,5.27,30,false))
   });
   for(let u of [-1,1]){
    let x=s*6.88+u*3.74;
    box(x,bottom-.147,-19.61,1.53,.292,2.457,iron,1);
    box(x,bottom-.229,-18.37,1.53,.113,.11,steel,1);
    rails(x,bottom,-18.41,1.5);
    box(x-.58,bottom-.177,-18.55,.078,.088,.09,lamp,4)
   }
  }
  for(let x of [3.16,10.61]){
    box(s*x,9.24,-18.62,.149,11.22,.194,steel,1);
    box(s*x,14.63,-19.69,1.57,.206,2.411,iron,1)
  }
  for(let x of [5.1,13.6]){
   for(let y of [4.2,9.47,14.74])local(s*x,y,-21.84,0,0,0,()=>{
    box(0,1.213,0,2.3,2.436,.72,iron,1,true);
    box(0,1.098,.39,1.64,2.198,.1,soot,1);
    for(let i=0;i<8;i++)box(0,.139+i*.263,.449,1.51,.235,.03,steel,1);
    box(0,2.319,.441,1.522,.069,.056,0xffc488,3)
   })
  }
 }
 // Elevated control cabin, seen through the opening between the shins.
 for(let k=-1;k<=1;k++){
  let x=k*1.469;
  box(x,5.381,-21.76,1.434,2.29,1.732,navy,1,true);
  box(x,5.585,-20.843,1.289,1.204,.15,bayGraphite,1);
  box(x,5.635,-20.753,1.157,.961,.043,0x365062,2);
  box(x,5.97,-20.721,1.054,.061,.046,0xffdea3,3);
  box(x,5.193,-20.718,.792,.04,.023,0x5187ac,3);
  box(x,6.501,-20.91,1.462,.128,.711,steel,1)
 }
 // Cable trays, slender secondary braces and lit alcoves.
 for(let y of [4.2,9.47,14.74]){
  for(let x=-15;x<16;x+=3){
   beam([x,y-.421,-20.618],[x+.633,y-1.141,-22.63],.063,.09,zinc);
   for(let q=0;q<2;q++)box(x,y-.533-.122*q,-20.977,3,.068,.154,q?bayCopper:ink,1);
   box(x,y-.627,-20.972,.084,.417,.351,steel,1);
  }
 }
 local(0,0,-17.53,0,0,0,()=>airlock(false));
}
function accessWorks(){
 footway();galleries();
 local(9.587,0,1.25,0,-.243,0,()=>airlock(true));
 toolChest(-9.378,2.105);toolChest(7.02,1.884);
 reel(7.564,.578,.441,.527);reel(-9.615,.488,.741,.446);
 for(let x of [7.564,-9.615])for(let s of [-1,1])box(x+.35*s,.192,x>0?.461:.754,.117,.384,.413,iron,1);
 for(let s of [-1,1]){
  let x=s*7.34;
  if(s<0){
   pipeRun([[-9.92,.52,.729],[-10.261,.049,1.178],[-10.313,.041,1.986],[-10.47,.042,2.581],[-10.189,.184,2.611]],.035,soot,1,14,7);
   continue
  }
  pipeRun([[x,.12,.64],[x-s*.38,.052,.944],[x-s*.87,.044,1.735],[x-s*.94,.042,2.512],[x-s*.64,.04,2.913],[x+s*.49,.04,3.144],[x+s*1.091,.041,3.713],[x+s*.26,.042,4.158],[x-s*.53,.043,3.73],[x-s*.45,.041,3.314],[x+s*.911,.042,2.58],[x+s*.276,.159,1.974]],.033,soot,1,30,6)
 }
 for(let s of [-1,1]){
  let z=-8.61;
  for(let j=0;j<3;j++){
   let x=s*(9.42+j*.644);
   tube(x,1.02,z,.287,1.82,j===2?bayCopper:steel,2,12,.262);
   tube(x,1.99,z,.26,.123,zinc,2,10,.131);
   tube(x,2.162,z,.09,.231,bayGraphite,1,8);
   tube(x,1.48,z,.313,.186,ochre,0,12);
  }
  for(let y of [.17,1.24,2.31])box(s*10.07,y,z+.287,2.046,.092,.12,bayGraphite,1);
  for(let j of [-1,1])box(s*10.07+.981*j,1.21,z+.287,.088,2.311,.11,iron,1)
 }
}
function overheadWorks(){
 // Bolted splice plates, a lower service rail and festoon cable on the fixed bridge.
 for(let s of [-1,1]){
  for(let i=0;i<6;i++){
   let x=s*(1.91+i*2);
   box(x,14.471,-6.462,.388,1.155,.138,0xa86121,1,true);
   for(let v of [-1,1])for(let u of [-1,1])
    bar([x+v*.111,14.46+u*.437,-6.388],[x+v*.111,14.46+u*.437,-6.336],.049,iron,2,6)
  }
  box(s*9.63,13.327,-7.286,13.22,.141,.305,ink,1);
  for(let j=0;j<7;j++){
   let x=s*(3.2+j*1.77);
   box(x,13.517,-7.29,.098,.42,.22,zinc,1);
   box(x,13.213,-7.29,.182,.177,.362,steel,1);
   for(let k=0;k<2;k++){
    let a=.54+.21*Math.sin(j*1.672)+.136*k;
    if(s>0&&j<4)a*=.41;
    pipeRun([[x,13.23,-7.242],[x+s*.27,13.07-a*.75,-7.261],[x+s*.876,13.045-a,-7.283],[x+s*1.5,13.07-a*.69,-7.21],[x+s*1.77,13.217,-7.242]],.03,black,1,10,6)
   }
  }
  for(let j=0;j<8;j++){
   let x=s*(.252+j*.962);
   box(x,15.683,-6.553,.036,1.047,.051,steel,1)
  }
  if(s===1)box(s*11.62,14.446,-6.289,2.133,1.12,.19,iron,1,true);
  if(s===1)placard(s*11.62,14.44,-6.189,1.628,.576,2);
  for(let i=0;i<3;i++)box(s*(10.61+i*.259),13.872,-6.237,.17,.065,.04,lamp,3);
 }
 for(let y of [13.973,14.97]){
  box(0,y,-6.391,20.47,.051,.054,bayGraphite,1);
  for(let j=-9;j<=9;j+=2)box(j,y,-6.341,.081,.14,.081,steel,2)
 }
}
function trussWorks(){
 for(let x of [-5,0,5]){
  for(let s of [-1,1]){
   box(x,18.06,-7+s*1.11,4.128,.149,.134,zinc,2);
   box(x+s*1.971,18.02,-7,.108,.169,2.21,iron,1)
  }
 }
 // Bus bars and insulators attached to the gallery.
 for(let y of [6.33,10.32]){
  for(let j=-19;j<18;j+=3.02){
   box(-11.515,y-.31,j,.27,.31,.333,iron,1);
   box(-11.278,y-.316,j,.225,.159,.189,steel,1);
   for(let k of [-1,1])box(-11.342,y-.343+k*.094,j+.84,.143,.061,1.43,k===1?bayCopper:bayGraphite,1)
  }
 }
}
function staticWorks(scene){
 const lists=[[],[],[]];
 function batch(n,name,fn){
  begin();fn();lists[n].push(finish('works:'+name,scene))
 }
 batch(0,'pipe',pipeWorks);batch(1,'access',accessWorks);batch(2,'bridge',overheadWorks);batch(2,'trusses',trussWorks);
 return lists;
}
