// Catenary in the plane of gravity and the current two sockets. For a horizontal
// span b, solve sinh(q)/q = sqrt(L²-dy²)/b and a = b/2q. Using arc length as
// parameter keeps the metal ferrules in the same place along the hose.
function slack(shape,A,B,L){
 const dx=B.x-A.x,dz=B.z-A.z,dy=B.y-A.y;
 const b=Math.max(1e-5,Math.hypot(dx,dz));
 const l=Math.max(L,Math.hypot(dy,b)+.00001);
 let h=Math.sqrt(l*l-dy*dy)/b,lo=0,hi=17;
 for(let j=0;j<23;j++){
  const q=(lo+hi)*.5;
  if(Math.sinh(q)<q*h)lo=q;else hi=q
 }
 const q=(lo+hi)*.5,a=b/(q*2),u=Math.atanh(dy/l)-q;
 const k=Math.sinh(u),r=Math.cosh(u),cs=dx/b,sn=dz/b;
 for(let i=0;i<shape.length;i++){
  const slope=k+shape[i].t*l/a,f=Math.hypot(1,slope);
  const x=(Math.asinh(slope)-u)*a;
  const point=shape[i];
  point.p.set(A.x+cs*x,A.y+a*(f-r),A.z+sn*x);
  point.v.set(-cs*slope/f,1/f,-sn*slope/f);
  point.w.set(-sn,0,cs)
 }
}
function umbilicals(bay){
 const cords=[];
 for(const {jib,gondola,boom} of bay.arms){
  for(let j=0;j<4;j++){
   cords.push({source:jib,tail:gondola,a:V(-.11-j*.147,-.44,.139),
    b:V(.131-.19*j,-1.596,.078),L:[4.57,5.21,5.59,4.844][j],
    r:[.039,.047,.029,.032][j],c:j===2?0x853c20:0x13191f})
  }
  for(let j=0;j<2;j++)cords.push({source:boom,tail:jib,
    a:V(.52-j*.121,.285,.59),b:V(.317-.124*j,-.286,.665),L:4.08+j*.263,r:.041,c:j?bayGraphite:soot})
 }
 const n=7,segments=28;
 begin();
 for(const line of cords){
  line.first=geo.s.length;
  line.shape=[];
  for(let j=0;j<=segments;j++){
   const t=j/segments;
   const sleeve=j<=1||j>=segments-1,wrap=j===5||j===segments-4;
   const tint=new T.Color(sleeve?zinc:wrap?safety:line.c);
   line.shape.push({p:V(),v:V(),w:V(),t,r:line.r*(sleeve?1.67:wrap?1.27:1)});
   let start=geo.s.length;
   for(let i=0;i<n;i++){
    geo.s.push(sleeve?2:1);geo.c.push(tint.r,tint.g,tint.b);
    geo.u.push(0,0,0,0);geo.n.push(0,0,1);geo.p.push(0,0,0);
    let a=start+i,b=start+(i+1)%n;
    if(j)geo.i.push(a-n,b-n,a,a,b-n,b)
   }
  }
 }
 const obj=finish('works:umbilicals'),g=obj.geometry;
 obj.frustumCulled=false;
 const p=g.attributes.position,normal=g.attributes.normal,v=V(),a=V(),b=V();
 p.setUsage(T.DynamicDrawUsage);normal.setUsage(T.DynamicDrawUsage);
 const rot=Array.from({length:n},(_,i)=>[Math.cos(i*tau/n),Math.sin(i*tau/n)]);
 function update(){
  for(const line of cords){
   line.source.localToWorld(a.copy(line.a));line.tail.localToWorld(b.copy(line.b));
   slack(line.shape,a,b,line.L);
   let i=line.first;
   for(const point of line.shape)for(const [c,s] of rot){
    v.copy(point.v).multiplyScalar(c).addScaledVector(point.w,s);
    normal.setXYZ(i,v.x,v.y,v.z);
    v.multiplyScalar(point.r).add(point.p);p.setXYZ(i++,v.x,v.y,v.z);
   }
  }
  p.needsUpdate=normal.needsUpdate=true
 }
 return {obj,update,cords}
}
function movingWorks(bay,group){
 const part=(name,parent,draw)=>{begin();draw();group.push(finish('works:'+name,parent))};
 // Terminations for the original cable loops. These are small fittings on
 // the rig, included in live shadows and floor reflections with the hoists.
 part('cable anchors',scene,()=>{
  for(let s of [-1,1]){
   for(let [x,y,z,foot] of [[11.85,6.21,-5.01,2.12],[10.21,5.84,-9.14,0]]){
    x*=s;
    box(x,y,z,.39,.434,.421,navy,1,true);
    box(x,y+.232,z,.49,.073,.491,steel,1);
    box(x,y-.23,z,.355,.12,.33,bayCopper,2);
    box(x,y,z+.224,.24,.091,.048,safety,10);
    for(let t of [-1,1])box(x+t*.137,(y+foot)*.5,z-.161,.057,y-foot,.113,zinc,1);
    box(x,(y+foot)*.5,z-.142,.254,y-foot,.098,iron,1);
    box(x,foot+.157,z-.099,.451,.315,.439,bayGraphite,1);
    for(let j=0;j<3;j++)box(x,y-.549-.854*j,z-.126,.347,.084,.226,steel,1);
   }
   // End of each high cable run is strain-relieved on the overhead truss.
   box(s*8.593,18.701,10,1.61,.317,.451,iron,1,true);
   for(let j of [-1,1])beam([s*8.59+j*.647,18.74,10],[s*8.59+j*.647,20.203,11],.113,.14,steel);
   box(s*12.04,15.642,-6.074,.54,.627,.612,iron,1,true);
   beam([s*11.77,15.66,-6.04],[s*11.78,14.949,-7.268],.172,.204,iron);
  }
  for(let [x,y,z,t] of [[-7.334,16.177,-.38,-1],[-11.72,17,3.3,5]]){
   box(x,y,z,.532,.458,.566,iron,1,true);
   box(x,y-.181,z,.576,.118,.601,steel,1);
   for(let j of [-1,1])beam([x+j*.18,y,z],[x+j*.18,20.2,t],.084,.12,steel)
  }
  box(14.779,6.071,-.175,.214,12.142,.228,iron,1);
  for(let h of [2.37,4.73,6.93,9.38]){
   box(15.48,h,-.093,1.756,.131,.171,steel,1);
  }
 });
 part('trolley',bay.crane,()=>{
  box(0,14.718,1.792,2.12,1.049,.141,0xd88a26,0,true);
  placard(0,14.741,1.869,.863,.63,0,soot);
  for(let s of [-1,1]){
   box(s*1.518,14.629,1.689,.394,1.582,.103,iron,1,true);
   box(s*1.518,14.417,1.746,.243,.732,.042,safety,10);
   box(s*1.522,15.284,1.693,.661,.182,.284,ink,1);
   box(s*1.534,15.427,1.692,.126,.123,.112,ruby,4);
   grille(s*.836,14.655,1.844,.431,.59,5);
   box(s*.488,13.492,.113,.285,.801,.748,steel,1,true);
   bar([s*.389,13.227,.098],[s*.389,13.227,.574],.342,iron,1,12);
   bar([s*.389,13.227,.575],[s*.389,13.227,.609],.22,zinc,2,10);
   bar([s*.388,13.171,.45],[s*.199,10.663,.168],.029,steel,2,6);
   box(s*.375,10.537,0,.094,.522,.51,steel,2)
  }
  bar([0,10.568,.193],[0,10.568,.263],.217,iron,1,12);
  bar([0,10.568,.251],[0,10.568,.299],.119,zinc,2,8);
  tube(0,10.068,0,.144,.192,silver,2);
  box(0,13.544,.18,1.931,.175,1.156,bayGraphite,1);
  for(let i=0;i<4;i++)pipeRun([[1.57,15.37,.906],[1.398,16.15+i*.101,.257],[.801,16.09+i*.089,-.582],[.514,15.519,-.92]],.038,black,1,10,6)
 });
 for(const {s,boom,jib,gondola} of bay.arms){
  part('yoke',boom,()=>{
   along([0,0,.44],[-1.304,3.188,.44],h=>{
    for(let x of [-.298,.302]){
     bar([x,.393,.105],[x,h-.393,.105],.045,zinc,2);
     for(let t of [.238,.68])box(x,t*h,.102,.137,.139,.107,bayGraphite,1);
    }
    box(0,1.249,.131,.444,.488,.123,iron,1,true);
    grille(0,1.255,.195,.366,.399,4);
    for(let t of [.259,.764])box(0,h*t,.081,.613,.091,.091,steel,2);
    box(0,2.529,.092,.489,.183,.043,safety,10)
   });
   box(.456,.277,.478,.422,.346,.324,navy,1,true);
   for(let j of [0,1])bar([.52-j*.121,.285,.402],[.52-j*.121,.285,.628],.078,bayCopper,2)
  });
  part('jib',jib,()=>{
   box(-.064,-.318,.389,1.216,.243,.667,iron,1,true);
   for(let j=0;j<4;j++)tube(-.11-j*.147,-.475,.139,.074,.15,bayCopper,2,8);
   for(let j=0;j<4;j++)bar([-.11-j*.147,-.281,.534],[-.11-j*.147,-.281,.729],.069,bayCopper,2);
   for(let i of [0,1]){
    let d=.151*i;
    pipeRun([[-.302,.17-d,.43],[-.51,.219-d,.49],[-1.673,-.088-d,.48],[-1.988,-.313-d,.468]],.044,i?bayCopper:zinc,2,9,7)
   }
   for(let x of [-.591,-1.572]){
    box(x,x*.25+.154,.476,.108,.392,.128,iron,1);
    box(x,x*.25+.189,.547,.047,.043,.014,silver,2)
   }
   box(-1.016,-.421,.417,.602,.191,.074,bayGraphite,1);
   box(-1.016,-.432,.464,.428,.057,.026,0xf2c08b,3);
   bar([0,0,.706],[0,0,.755],.222,steel,2,12);
   bar([0,0,.756],[0,0,.803],.122,ink,1,10);
   bar([0,0,.804],[0,0,.816],.071,ochre,0,8)
  });
  part('basket',gondola,()=>{
   const x=-.261,y=-1.098;
   box(x,y-.401,.02,1.453,.218,1.141,iron,1,true);
   box(x,y-.486,.57,1.222,.139,.207,ink,1);
   for(let j=0;j<4;j++)tube(.131-.19*j,y-.474,.078,.073,.19,zinc,2,8);
   for(let t of [-1,1]){
    box(x+t*.773,y-.197,.743,.168,.346,.155,iron,1);
    box(x+t*.773,y-.17,.824,.128,.193,.027,safety,10);
    box(x+t*.841,y-.031,.712,.152,.109,.127,ruby,4);
    box(x+t*.346,y+.351,.662,.03,.612,.039,safety);
    bar([x+t*.68,y-.461,-.46],[x+t*.61,y-.789,.07],.051,zinc,2,7);
    box(x+t*.609,y-.801,.062,.313,.153,.324,bayGraphite,1);
    box(x+t*.61,y-.834,.232,.203,.062,.025,lamp,4)
   }
   box(x,y+.191,.7,1.619,.254,.057,steel,1,true);
   box(x,y+.199,.74,1.11,.211,.031,ink,1);
   local(x,y+.196,.761,0,0,0,()=>side(s,()=>placard(0,0,0,.887,.149,s<0?5:3)));
   box(x,y+.893,.664,.632,.313,.23,iron,1,true);
   box(x,y+.915,.792,.393,.173,.035,0x346072,2);
   for(let j=0;j<3;j++)box(x-.128+.12*j,y+.923,.813,.065,.045,.016,j===0?led:lamp,3);
   for(let i=0;i<3;i++)box(x-.597+i*.587,y-.316,-.337,.093,.279,.833,zinc,2)
  })
 }
 part('carrier',bay.cart,()=>{
  for(let s of [-1,1]){
   box(.602*s,.821,0,.059,.19,1.47,safety,10);
   box(.761*s,.443,0,.093,.134,.781,bayGraphite,1);
   box(.819*s,.445,0,.041,.073,.368,lamp,3);
  }
  box(0,.652,1.213,1.121,.123,.341,iron,1);
  for(let i=-1;i<=1;i++)box(i*.339,.73,1.232,.236,.053,.161,steel,2)
 });
 const bundle=umbilicals(bay);group.push(bundle.obj);return bundle
}
function fitout(bay){
 const lists=staticWorks(scene),bundle=movingWorks(bay,lists[2]);
 const current=[uniforms.bounceTex.value,uniforms.shineTex.value];
 let old;
 const profile={mask:7,lists,bundle,apply(mask){
  mask&=7;
  if(!old&&!mask){let f=lightField(true);old=[f.bounceTex,f.shineTex]}
  [uniforms.bounceTex.value,uniforms.shineTex.value]=mask?current:old;
  for(let i=0;i<3;i++)for(const mesh of lists[i])mesh.visible=!!(mask&(1<<i));
  bay.oldCrates.visible=!mask;uniforms.fullBay.value=Number(!!mask);this.mask=mask;lastShadow=-1000;dirty=true
 }};
 return profile
}
