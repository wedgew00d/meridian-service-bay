// Structural bay. Walkable floor inset from cargo lanes.
function rails(x,y,z,w,h=1.02){
 for(let j=0;j<3;j++)box(x,y+.09+j*(h-.09)*.5,z,w,.043,.047,j?ochre:iron);
 let n=Math.ceil(w/1.52);
 for(let i=0;i<=n;i++)box(x-w*.5+w*i/n,y+h*.5,z,.051,h,.052,ochre)
}
function catwalk(x,y,z,w,d=1.6){
 box(x,y-.196,z,w,.385,d,iron,1,true);
 box(x,y-.06,z+d/2,w,.087,.11,steel,2);
 box(x,y-.382,z+d/2,w,.079,.08,charcoal);
 rails(x,y,z+d*.5,w);
 for(let i=-w/2+.82;i<w/2;i+=2.5){
   box(i+x,y-.271,z+d/2,.331,.23,.041,steel);
   box(i+x,y-.448,z,.2,.176,d,charcoal);
   if(rand()>.32){box(i+x,y-.517,z+.422,.91,.11,.26,ink);box(i+x,y-.551,z+.559,.747,.065,.026,lamp,5)}
 }
}
function frame(w){
 for(let i=0;i<=w;i+=6){
   let x=i-w*.5;
   box(x,20,.03,.67,40,.66,iron,1,true);
   box(x,20,.389,.871,40,.14,steel,1,true);
   for(let j=0;j<6;j++){
    let y=3+j*6.6;
    box(x,y,.474,1,.9,.193,iron,1,true);
    box(x+.01,y+.006,.582,.137,.152,.056,ruby,5);
    if(i>=w)continue;
    box(x+3,y-.807,-.78,5.99,6.56,.744,[charcoal,iron,0x303945][Math.floor(rand()*3)],1,true);
    for(let q=0;q<2;q++){
     box(x+1.66+q*2.74,y-.69,-.328,2.69,5.95,.13,rand()>.5?iron:charcoal,1,true);
     box(x+1.66+q*2.74,y-2.59,-.215,2.17,.95,.153,charcoal,1,true);
    }
    box(x+3,y-3.03,-.159,6,.236,.426,iron);
    if((i/6+j)%3!==0){
     for(let b=0;b<2;b++)beam([x+.39,y-2.99+b*6,-.08],[x+5.61,y+3-b*6,-.08],.263,.318,steel);
     box(x+3,y,.091,.68,.72,.15,iron,1,true);
    } else {
     for(let q=1;q<=3;q++)box(x+q*1.45,y+.14,-.179,.15,5.685,.233,steel);
     box(x+2.9,y+1,.193,2.3,.083,.12,cool,4)
    }
   }
   if(i%12===0){
    for(let a=0;a<3;a++){
     let r=a===0?.31:.14,X=x-.92-a*.43;
     bar([X,0,.233],[X,39,.233],r,steel,2,10);
     for(let j=0;j<8;j++)tube(X,1+4.86*j,.233,r+.056,.169,iron,1,10)
    }
   }
 }
 for(let y of [4.2,9.47,14.74,22,31]){
  catwalk(0,y,1.25,w,2.16);
  for(let i=-w*.5;i<=w*.5;i+=6)beam([i,y-2,.24],[i,y-.26,2.24],.18,.28,iron);
 }
}
function portal(){
 // local front faces inwards. Clear view to the orbital backdrop.
 for(let s of [-1,1]){
   let x=8.71*s;
   box(x,10,.01,1.316,20,1.97,steel,1,true);
   for(let i=0;i<6;i++){
    box(x,1.5+i*3.11,1.17,1.9,3.07,.658,iron,1,true);
    box(x,1.65+i*3.11,1.55,.33,1.716,.21,ink);
    box(x,1.65+i*3.11,1.681,.126,.88,.066,lamp,6);
   }
   box(x*.91,9,.891,.24,18,.57,silver,2,true);
   beam([x*.9,14.63,0],[x*.556,18.82,0],1.23,2.48,iron,1,true);
   beam([x*.91,3.66,.11],[x*.538,.04,.11],.88,2.62,iron,1,true);
   for(let i=0;i<4;i++)box(x*.97,9,-1.073-i*.375,.726,18,.21,steel,1,true)
 }
 box(0,29,0,18,22,1.2,iron,1,true);
 for(let y of [19.04,24.74,30])catwalk(0,y,1.04,19,2.49);
 for(let i=0;i<4;i++)box(0,18.22,-1.03+i*.576,16,1,.4,steel,1,true);
 box(0,.37,0,16,.74,2.23,iron);
 rails(0,.732,1,16)
}
function crate(x,y,z,w,h,c){
 box(x,y+h*.5,z,w,h,w*.823,c,1,true);
 for(let i of [-1,1]){
   box(x+i*w*.421,y+h*.49,z,.091,h*1.041,w*.922,ink,1);
   box(x,y+h*(.5+i*.402),z,w*1.031,.09,w*.87,steel,1)
 }
 box(x,y+.62*h,z+w*.418,.351,.134,.033,white2);
}
function construct(){
 begin();
 local(0,0,-23,0,0,0,()=>frame(36));
 local(0,0,26,0,Math.PI,0,()=>frame(36));
 local(-17.86,0,1,0,Math.PI*.5,0,()=>frame(48));
 local(17.86,0,1,0,-Math.PI*.5,0,()=>{
  local(-21,0,0,0,0,0,()=>frame(6));local(12,0,0,0,0,0,()=>frame(24));
  local(-9,0,0,0,0,0,portal)
 });
 for(let s of [-1,1])for(let i=-18;i<=21;i+=3){
  if(s===1&&i<7&&i>=-12)continue;
  crate(s*(13.63+rand()),0,i,1.44+rand()*.868,1.1+rand()*.68,rand()>.45?iron:red);
  if(rand()<.5)crate(s*12.8,0,i+1.328,1.18,.862,steel)
 }
 for(let x=-13;x<14;x+=3)crate(x,0,-19,2,1.8,x%2?iron:ochre);
 // suspended walkways and pipes near the entrance, cross braces
 both(s=>{
  for(let z of (s<0?[-14,-7,0,7.04,15.72,22]:[-18,10.4,16.7,22])){
   local(12.21,0,z,0,-Math.PI/2,0,()=>{
     for(let a of [-1,1])box(a*.63,18,0,.29,36,.801,iron,1,true);
     for(let j=0;j<10;j++){
       beam([-.64,j*3.61,0],[.64,(j+1)*3.61,0],.185,.6,steel);
       beam([.64,j*3.61,0],[-.64,(j+1)*3.61,0],.185,.6,steel);
       box(0,1.81+j*3.61,.333,.44,.698,.191,iron,1,true);
       box(0,j*3.61,0,1.58,.32,1,iron);
     }
     box(.649,2.9,.416,.315,4.23,.072,ochre,10);
     box(-.635,4,.488,.132,.192,.116,ruby,5);
     for(let j=0;j<2;j++){
      bar([1.12+j*.358,0,-.32],[1.12+j*.358,38,-.32],.16,steel,2);
      for(let a=1;a<29;a+=2.5)tube(1.12+j*.358,a,-.32,.185,.099,iron);
     }
   })
  }
  for(let y of [6.33,10.32,18.72,25]){
   if(s<0)local(12.74,y,1,0,-Math.PI*.5,0,()=>catwalk(0,0,0,46,2.43));
   else local(12.74,y,17.49,0,-Math.PI*.5,0,()=>catwalk(0,0,0,14.44,2.43))
  }
  for(let j=0;j<5;j++){
   let x=11.1-j*.51,y=16.31+j*.44;
   cable([[x,y-2.39,-20],[x,y,-14],[x,y,-3],[x,y,8],[x,y-3.071,14],[x,y-3.18,26]],j===0?.48:.22,steel,22);
   cable([[12,15.6,-6],[11,12.78+j*.32,-1],[10,12.8+j*.32,4],[8+j*.29,18.68,10]],.051+j*.008,black,20);
  }
 });
 finish('bay walls');
 begin();
 // Crane bridge
 box(0,14.48,-7.62,33,1.43,1.99,0xdb8423,0,true);
 for(let y of [13.78,15.13]){
   box(0,y,-7.62,33,.181,2.36,iron);
   box(0,y,-6.42,33,.093,.12,ochre)
 }
 for(let i=-16;i<=16;i+=2){
   box(i,14.45,-6.579,.088,1.266,.12,0x99541a,1);
   if(i%4===0)box(i,13.656,-6.568,.76,.1,.29,lamp,4)
 }
 rails(0,15.24,-6.51,32);
 const bridge=finish('gantry');
 begin();
 // Service trusses high overhead. A clear slot opens to the skylights.
 for(let z=-19;z<26;z+=6){
  for(let y of [20.2,22.38])box(0,y,z,36,.35,.73,iron);
  for(let x=-18;x<18;x+=2)beam([x,20.23+Math.abs(x%4),z],[x+2,22.24-Math.abs(x%4),z],.21,.4,steel);
 }
 for(let s of [-1,1])for(let z=-18;z<24;z+=6){
   if(z===0||z===6)continue;box(s*6.82,19.33,z,6,.241,2.484,ink);
   for(let i=0;i<5;i++)box(s*(4.71+i*1.043),19.151,z,.881,.083,2.23,cool,6);
 }
 for(let y of [4.17,9.46,14.73]){
    for(let x=-16;x<17;x+=1.51){
     box(x,y-.19,-20.69,.177,.119,.068,rand()>.35?lamp:cool,5);
     if(rand()<.63)box(x+.24,y-.19,-20.69,.115,.082,.078,ochre,4);
    }
 }
 for(let x of [-14.8,-12,-7.86,4.61,12,16]){
  for(let j=0;j<3;j++){
   box(x+.28*j,11,-20.317,.2,22,.214,iron);box(x+.28*j,4.39,-20.19,.102,.189,.082,lamp,4);
  }
 }
 for(let i=0;i<5;i++){
   cable([[-11.72,17,3.3],[-10.33,12.1,2.1],[-9.63,9.2+i*.31,1.81],[-8.13,11.34+i*.131,.41],[-7.334,16.177,-.38]],.053,black);
   for(let s of [-1,1])cable([[s*11.85,6.21,-5.01],[s*11.62,3.96-i*.126,-5.74],[s*10.37,3.81-i*.124,-7.12],[s*10.21,5.84,-9.14]],.031,ink);
 }
 finish('bay');
 begin();
 for(let j=0;j<4;j++)crate(-10.77+j*.47,0,3.21-j*.918,1.104,.76+rand()*.61,j%2?red:steel);
 const oldCrates=finish('original crates');oldCrates.visible=false;
 begin();box(0,40,0,38,1,54,charcoal);for(let j=0;j<9;j++)box(0,39,-20+5*j,29,.2,1,cool,5);
 const ceiling=finish('roof');
 begin();
 for(let z of [-13,-7,9,15]){
   for(let x of [-5,0,5]){
    box(x,18.43,z,3.76,.31,2.282,charcoal);
    for(let n=0;n<4;n++)box(x-1.335+n*.89,18.24,z,.754,.071,2,cool,5)
   }
 }
 const sun=finish('skyPanels');
 begin();
 box(0,-.115,0,38,.23,53,charcoal,13);
 const deck=finish('deck');
 begin();
 for(let s of [-1,1]){
  for(let i=-20;i<25;i+=2.21){
    let x=s*5.94;
    box(x,.017,i,.252,.036,.526,ink,1);
    box(x,.057,i,.141,.058,.314,lamp,7);
    if(i>4&&i<8)continue;
    box(s*11.81,.046,i,.195,.093,.284,ochre,1);
    box(s*11.81,.104,i,.141,.034,.197,lamp,4);
  }
 }
 finish('markers');
 begin();
 shell(0,14.754,0,3.52,2.12,3.33,ochre,1,.19);
 for(let i=-1;i<=1;i++)box(i*1.26,14.56,1.701,.12,1.76,.19,ink);
 for(let s of [-1,1]){
  box(s*.428,13.961,1.714,.56,.115,.17,lamp,6);
  for(let j=0;j<2;j++)bar([s*(.254+j*.14),13.81,0],[s*(.117+j*.083),10.74,0],.031,black,1,6);
 }
 shell(0,10.531,0,.782,.72,.438,ochre,10);
 cable([[0,10.44,0],[0,9.99,0],[-.221,9.611,0],[0,9.418,0],[.288,9.581,0],[.27,9.795,0]],.074,steel,19);
 const crane=finish('hoist');crane.position.set(8.48,0,-7.66);
 const arms=[];
 for(let s of [-1,1]){
   const root=new T.Group();root.scale.x=s;root.position.set(s*10.29,0,-3.85);scene.add(root);
   begin();
   tube(0,1.051,0,1.02,2.11,iron,1,12,.758);
   for(let y of [.1,.26,1.731,1.922,2.14])tube(0,y,0,1.155,.116,y>1?steel:ink,1);
   catwalk(0,2.171,0,3.344,3.12);
   shell(0,2.536,0,1.6,.86,1.625,steel,1);
   hub(0,3.348,0,.622,1.175,'z');
   finish('pedestal',root);
   const boom=new T.Group();root.add(boom);boom.position.y=3.348;
   begin();along([0,0,0],[-1.304,3.188,0],l=>{
    box(0,l/2,0,.67,l,.72,iron,1,true);
    shell(0,l/2,.374,.623,l*.723,.152,white2,1);
    box(0,l*.54,.484,.259,.298,.07,ochre,10);
    piston([-.64,0,.159],[-.47,l,.157],.163);
    piston([.54,0,.044],[.53,l*.763,.044],.116);
   });
   hub(-1.304,3.188,0,.487,1.27,'z');
   for(let j=0;j<3;j++)cable([[.491,.12,-.34],[.73,.02-j*.211,-.43],[.243,2.3,-.35],[-1.3,3.51,-.29]],.048,black);
   finish('service:yoke',boom);
   const jib=new T.Group();jib.position.set(-1.304,3.188,0);boom.add(jib);
   begin();
   beam([0,0,0],[-2.33,-.579,0],.571,.746,white2,1,true);
   piston([0,.321,.068],[-2.31,-.282,.066],.083);
   hub(-2.33,-.579,0,.376,.959,'z');
   for(let j=0;j<3;j++)cable([[-.16,.091,-.21],[-.764,-1.24-j*.221,-.23],[-1.52,-1.64-j*.32,.028],[-2.33,-.579,-.17]],.034,black);
   finish('service:boom',jib);
   const gondola=new T.Group();gondola.position.set(-2.33,-.579,0);jib.add(gondola);
   begin();box(0,-.55,0,.326,1,.643,iron);
   catwalk(-.261,-1.098,0,1.762,1.35);
   box(-.261,-1.317,.709,1.45,.1,.069,lamp,4);
   for(let a of [-1,1])local(-.261+a*.881,-1.098,0,0,Math.PI*.5,0,()=>rails(0,0,0,1.35));
   finish('service:deck',gondola);arms.push({boom,jib,gondola,s});
 }
 begin();
 shell(0,.341,0,1.552,.646,2.87,ochre,1,.18);shell(0,.734,0,1.19,.61,1.867,iron,1);
 for(let s of [-1,1]){
  for(let n of [-1,1])hub(s*.693,.283,n*.856,.274,.259);
  box(.514*s,.495,1.43,.281,.122,.037,cool,6);
  box(.514*s,.495,-1.43,.23,.071,.037,ruby,4)
 }
 tube(0,1.114,0,.151,.194,lamp,5);
 const cart=finish('AGV');
 return {bridge,crane,arms,cart,deck,ceiling,sun,oldCrates};
}
