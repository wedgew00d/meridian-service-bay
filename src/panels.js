// A plate is a milled polygon in its own XY plane. The two insets describe
// the bevel and the narrow exposed metal seam all the way around a concavity.
const ceramic=0xe2ded5, ash=0xc6c3bb, shale=0x959695, oxide=0xdd5019,
  graphite=0x242830, nickel=0x858d94, copper=0xbe7131, chrome=0xd2d5d4;
function contour(points){
 let path=points.map(([x,y])=>new T.Vector2(x,y));
 if(T.ShapeUtils.isClockWise(path))path.reverse();
 return path;
}
function inset(path,t){
 return path.map((p,j)=>{
  let a=path[(j+path.length-1)%path.length],b=path[(j+1)%path.length];
  let u=p.clone().sub(a).normalize(),v=b.clone().sub(p).normalize();
  let f=Math.min(2.6,1/Math.max(.03,1+u.dot(v)))*t;
  return p.clone().add(new T.Vector2(-u.y-v.y,u.x+v.x).multiplyScalar(f));
 });
}
function plate(poly,z,d,c=ceramic,b=.034,k=0,seam=true){
 const path=contour(poly),N=path.length;
 b=Math.min(b,.42*d);
 const pts=(t,h)=>inset(path,t).map(p=>V(p.x,p.y,h));
 const skirt=pts(b*.51,z-d),heel=pts(0,z-d+b*.54),lip=pts(0,z-b),cap=pts(b,z);
 if(tracking){
   const row={poly:path,z,b,matrix:matrix.clone(),geo,bolts:[]};
   outlines.push(row);activeSheet={id:outlines.length,z};
 }
 function join(a,h,col,mat){
  for(let i=0;i<N;i++){let j=(i+1)%N;face([a[i],a[j],h[j],h[i]],col,mat)}
 }
 function fill(a,flip=false){
  let f=T.ShapeUtils.triangulateShape(a.map(p=>new T.Vector2(p.x,p.y)),[]);
  for(let tri of f)face(tri.map(i=>a[i]),c,k,false,flip);
 }
 fill(skirt,true);join(skirt,heel,c,k);join(heel,lip,c,k);join(lip,cap,c,k);
 if(seam&&b>=.021){
  const groove=pts(b+.008,z-.006),insetLip=pts(b+.013,z);
  join(cap,groove,iron,1);join(groove,insetLip,nickel,2);fill(insetLip);
 }else fill(cap)
 activeSheet=null;
}
function studs(z,points,r=.024){
 for(let [x,y] of points){
  if(tracking)screws.push({world:V(x,y,z).applyMatrix4(matrix),r,geo});
  bar([x,y,z-.005],[x,y,z+.003],r*1.12,ink,1,8);
  bar([x,y,z+.002],[x,y,z+.008],r*.74,nickel,2,6);
  if(r>.029)box(x,y,z+.009,r*.93,r*.185,.003,black);
 }
}
function slit(x,y,z,w,h,r=0){
 local(x,y,z,0,0,r,()=>{
  box(0,0,0,w,h,.014,ink,1);
  box(0,-h*.46,.006,w*.92,h*.12,.009,nickel,2)
 });
}
function labelMap(){
 const cn=document.createElement('canvas');cn.width=1024;cn.height=1024;
 const g=cn.getContext('2d');
 function text(str,x,y,size,c){
  g.fillStyle=c;g.font='900 '+size+'px Arial,sans-serif';g.fillText(str,x,y);
 }
 function fill(c,...points){
  g.fillStyle=c;g.beginPath();for(let [x,y] of points)g.lineTo(x,y);g.closePath();g.fill();
 }
 const dark='#20242b',orange='#e25b17',pale='#efebe1';
 // Two columns by four rows. Aspect ratio 2:1, generous gutters at cell bounds.
 fill(orange,[256,13],[384,233],[128,233]);
 fill(dark,[256,57],[344,211],[168,211]);fill(orange,[256,76],[330,204],[182,204]);
 text('!',233,192,120,dark);
 for(let j=0;j<3;j++){let x=546+j*144;fill(orange,[x,206],[x+70,45],[x+170,45],[x+100,206])}
 g.save();g.translate(0,256);text('A T',23,89,81,dark);text('12',176,204,247,dark);
 text('LIFT',23,153,45,dark);text('02',23,201,45,dark);g.restore();
 g.save();g.translate(512,256);text('SERVICE',33,100,91,dark);
 g.fillRect(36,118,421,10);text('DISCONNECT',35,189,57,dark);g.restore();
 g.save();g.translate(0,512);text('01',52,218,251,pale);text('B',352,123,116,pale);
 for(let j=0;j<8;j++)g.fillRect(353+12*j,158,4,55);g.restore();
 g.save();g.translate(512,512);
 fill(dark,[40,190],[128,36],[195,36],[105,190]);fill(dark,[132,190],[218,36],[262,116],[219,190]);
 fill(orange,[239,190],[277,124],[315,190]);text('MR',306,187,66,dark);
 g.restore();
 g.save();g.translate(0,768);text('CAUTION',38,92,80,orange);
 g.fillStyle=dark;for(let i=0;i<4;i++){g.fillRect(43,121+i*23,398-(i%3)*51,10);g.fillRect(450,121+i*23,22,10)}
 g.restore();
 g.save();g.translate(512,768);text('AT–12',29,132,135,pale);text('M E R I D I A N',34,202,49,pale);g.restore();
 const m=new T.CanvasTexture(cn);m.anisotropy=4;return m;
}
function stamp(x,y,z,w,id,angle=0,h=w*.5){
 local(x,y,z,0,0,angle,()=>{
  const pos=geo.u.length;
  face([V(-w/2,-h/2,0),V(w/2,-h/2,0),V(w/2,h/2,0),V(-w/2,h/2,0)],white,14);
  const flip=matrix.determinant()<0&&[2,3,4,6,7].includes(id);
  for(let i=pos;i<geo.u.length;i+=4){
   const u=flip?1-geo.u[i]:geo.u[i],v=geo.u[i+1];
   geo.u[i]=((id%2)+u*.99+.005)/2;geo.u[i+1]=(3-Math.floor(id/2)+v*.99+.005)/4;
  }
 });
}
// Dual plated sleeve, rod, split collars and end sockets.
function ram(a,b,r=.11,accent=copper){
 along(a,b,l=>{
  tube(0,l*.5,0,r*.71,l,chrome,2,12);
  tube(0,l*.276,0,r*1.17,l*.55,charcoal,1,12);
  for(let [t,k,col] of [[.057,1,iron],[.17,2,nickel],[.455,2,accent],[.532,2,nickel],[.89,2,accent],[.956,1,graphite]])
   tube(0,l*t,0,r*(t<.8?1.31:1.16),r*.57,col,k,12);
  tube(0,l*.59,0,r*.911,r*.51,black,1);
 });
}
function conduit(a,b,count,r=.06){
 along(a,b,l=>{
   tube(0,l*.5,0,r,l,black,1,8);
   for(let j=0;j<count;j++)tube(0,l*(.5+j)/count,0,r*1.08,l/count*.62,j%4?iron:nickel,1,8);
 })
}
function rack(x,y,z,w,h,slots){
 box(x,y,z,w,h,.091,black,1);
 for(let i=0;i<slots;i++)local(x,y+(i+.5-slots*.5)*(h/slots),z+.056,.48,0,0,
  ()=>box(0,0,0,w-.041,h/slots*.47,.071,0x495058,1));
 for(let s of [-1,1])box(x+s*(w*.5-.014),y,z+.04,.032,h,.082,graphite,1)
}
