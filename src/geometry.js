// Local CAD-like primitives. Distances are metres. A batch is baked per moving link.
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), vec=a=>V(...a);
let seed=19786;
const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const tau=Math.PI*2;
const iron=0x36404b, steel=0x737d84, ink=0x141b24, black=0x0f141b, charcoal=0x242d38,
 silver=0xb4b8b7, white=0xe6e3da, white2=0xb7b8b4, obs=0x1e2224, red=0xd95519, ochre=0xd48a25,
 gold=0xffaa2e, cool=0xc2e4ff, led=0x62efff, lamp=0xff9935, ruby=0xff2820;
// surface codes: 0 enamel, 1 dark metal, 2 bright metal, 3+ emitter strength,
// 10 hazard stripes, 11 glass, 12 planet, 13 floor
const surfaces=new Map();
let geo, matrix, mm, tracking=false;
const outlines=[], screws=[];
let activeSheet=null;
function begin(){
 geo={tag:[],sn:[],p:[],n:[],c:[],u:[],s:[],i:[]}; matrix=new T.Matrix4(); mm=new T.Matrix3();
}
// Retain link boundaries while baking a single indexed rest mesh for export.
function hinge(key,p=[0,0,0]){
 if(!tracking)return;
 (geo.ranges??=[]).push({key,start:geo.i.length,basis:matrix.clone().multiply(new T.Matrix4().makeTranslation(...p))});
}
function finish(name,parent=scene,material=surface){
 const m=new T.BufferGeometry();m.userData.ranges=geo.ranges||[];
 for(const [key,attr,num] of [['p','position',3],['n','normal',3],['c','tint',3],['u','panel',4],['s','kind',1]])
   m.setAttribute(attr,new T.Float32BufferAttribute(geo[key],num));
 if(tracking){
   m.setAttribute('stock',new T.Float32BufferAttribute(geo.tag,4));
   m.setAttribute('form',new T.Float32BufferAttribute(geo.sn,3));
 }
 m.setIndex(geo.i); m.computeBoundingSphere();
 let obj=new T.Mesh(m,material); obj.name=name;parent.add(obj);geo=null;return obj;
}
function local(x,y,z,rx,ry,rz,fn,mx=1){
 const old=matrix;
 const q=rx?.isQuaternion?rx:new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ'));
 matrix=old.clone().multiply(new T.Matrix4().compose(V(x,y,z),q,V(mx,1,1)));
 mm.getNormalMatrix(matrix); fn(); matrix=old; mm.getNormalMatrix(matrix);
}
function side(sign,fn){ local(0,0,0,0,0,0,fn,sign) }
function both(fn){for(const i of [-1,1])side(i,()=>fn(i))}
function along(a,b,fn){
 const d=vec(b).sub(vec(a)),l=d.length(),q=new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize());
 local(...a,q,0,0,()=>fn(l));
}
const _v=V(),_n=V(),_e=V();
function face(A,col,k=0,details=false,flip=false){
 let c=surfaces.get(col);
 if(!c){c=new T.Color(col);surfaces.set(col,c)}
 const g=geo, start=g.p.length/3, m=A.length;
 let w=details?A[0].distanceTo(A[1]):0,h=details?A[0].distanceTo(A[m-1]):0;
 let n=_n.subVectors(A[1],A[0]).cross(_e.subVectors(A[m-1],A[0])).normalize().applyMatrix3(mm).normalize();
 if(flip)n.negate();
 for(let j=0;j<m;j++){
   const p=_v.copy(A[j]).applyMatrix4(matrix);
   g.p.push(p.x,p.y,p.z); g.c.push(c.r,c.g,c.b);g.n.push(n.x,n.y,n.z); g.s.push(k);
   if(tracking){
     g.sn.push(n.x,n.y,n.z);
     if(activeSheet)g.tag.push(A[j].x,A[j].y,activeSheet.id,A[j].z-activeSheet.z);
     else if(k===0&&m===4){
       const x=A[0].distanceTo(A[1]),y=A[0].distanceTo(A[3]);
       g.tag.push((j===1||j===2?1:0)*x,(j>=2?1:0)*y,-10-x,y);
     }else g.tag.push(0,0,0,0);
   }
   g.u.push(j===1||j===2?1:0,j>=2?1:0,w,h);
   if(j>1)g.i.push(start,start+j-1,start+j);
 }
}
// sections [height,width,depth,forward offset,lateral offset,corner cut,front height offset]
function ring([y,w,d,z=0,x=0,r=.19,f=0]){
 const a=w/2,b=d/2,c=Math.min(w,d)*r;
 return [[-a+c,b],[a-c,b],[a,b-c],[a,-b+c],[a-c,-b],[-a+c,-b],[-a,-b+c],[-a,b-c]]
  .map(([u,v])=>V(x+u,y+f*(v/d+.5),v+z));
}
function loft(cols,sections,k=0,detail=true){
 let rs=sections.map(ring);
 for(let j=1;j<rs.length;j++){
   let a=rs[j-1],b=rs[j];
   for(let i=0;i<8;i++){
    let q=(i+1)%8;face([a[i],a[q],b[q],b[i]],Array.isArray(cols)?cols[i%cols.length]:cols,k,detail);
   }
 }
 let col=Array.isArray(cols)?cols[0]:cols;
 face(rs[0],col,k,false,true);face(rs.at(-1),col,k);
}
function box(x,y,z,w,h,d,c,k=0,panel=false){
 const a=w/2,b=h/2,e=d/2;
 const v=[[-a,-b,e],[a,-b,e],[a,b,e],[-a,b,e],[-a,-b,-e],[a,-b,-e],[a,b,-e],[-a,b,-e]].map(([u,v,t])=>V(x+u,y+v,z+t));
 for(const i of [[0,1,2,3],[5,4,7,6],[1,5,6,2],[4,0,3,7],[3,2,6,7],[4,5,1,0]])face(i.map(j=>v[j]),c,k,panel);
}
function shell(x,y,z,w,h,d,c,k=0,b=.08){
 b=Math.min(b,w*.23,h*.22,d*.23);
 loft(c,[[y-h*.5,w-b*1.6,d-b*1.6,z,x,.11],[y-h*.5+b,w,d,z,x,.15],[y+h*.5-b,w,d,z,x,.15],[y+h*.5,w-b*1.6,d-b*1.6,z,x,.11]],k);
}
function tube(x,y,z,r,h,c,k=1,n=12,r1=r){
 let a=[],b=[];
 for(let j=0;j<n;j++){let s=Math.sin(j/n*tau),t=Math.cos(j/n*tau);a.push(V(x+s*r,y-h/2,z+t*r));b.push(V(x+s*r1,y+h/2,z+t*r1))}
 for(let j=0;j<n;j++){let t=(j+1)%n;face([a[j],a[t],b[t],b[j]],c,k);
   if(tracking && (k===2||k===1) && n>=10){
     // Separate the normal of a turned surface from its flat end stops.
     for(let i=0;i<4;i++){
       const f=(j+(i===1||i===2?1:0))/n;
       const normal=V(Math.sin(f*tau),(r-r1)/h,Math.cos(f*tau)).normalize().applyMatrix3(mm).normalize();
       normal.toArray(geo.sn,geo.sn.length-12+i*3);
       const u=geo.tag.length-16+i*4;
       geo.tag[u]=f*tau*r;geo.tag[u+1]=i<2?0:h;geo.tag[u+2]=-4;geo.tag[u+3]=h;
     }
   }
 }
 face(a,c,k,false,true);face(b,c,k);
}
function bar(a,b,r,c,k=1,n=8,r1=r){along(a,b,l=>tube(0,l/2,0,r,l,c,k,n,r1))}
function beam(a,b,w,d,c,k=1,p=false){along(a,b,l=>box(0,l*.5,0,w,l,d,c,k,p))}
function cable(points,r,c=black,segments=16){
 const path=new T.CatmullRomCurve3(points.map(vec)),frames=path.computeFrenetFrames(segments,false);let prev;
 for(let j=0;j<=segments;j++){
  const p=path.getPointAt(j/segments),cur=[];
  for(let i=0;i<6;i++)cur.push(p.clone().addScaledVector(frames.normals[j],Math.sin(i*tau/6)*r).addScaledVector(frames.binormals[j],Math.cos(i*tau/6)*r));
  if(prev)for(let i=0;i<6;i++){let t=(i+1)%6;face([prev[i],prev[t],cur[t],cur[i]],c,1,false,true)} prev=cur;
 }
}
function piston(a,b,r=.1){
 along(a,b,l=>{
  tube(0,l*.53,0,r*.73,l*.92,silver,2);tube(0,l*.28,0,r*1.26,l*.55,iron);
  for(let [t,k] of [[.04,2],[.49,2],[.55,1],[.92,2],[.98,1]])tube(0,l*t,0,r*1.36,r*.55,k===1?ink:ochre,k);
 });
}
function hub(x,y,z,r,w,axis='x'){
 local(x,y,z,axis==='z'?Math.PI*.5:0,0,axis==='x'?-Math.PI*.5:0,()=>{
   tube(0,0,0,r,w,ink,1,16);
   for(let s of [-1,1]){
    let h=w*.5*s;
    tube(0,h,0,r*.87,r*.17,steel,2,16);
    tube(0,h*1.01+s*r*.08,0,r*.72,r*.13,iron,1,16);
    tube(0,h+s*r*.15,0,r*.43,r*.1,ink,1,12);
    tube(0,h+s*r*.2,0,r*.29,r*.06,steel,2,8);
    for(let j=0;j<6;j++)tube(Math.sin(tau*j/6)*r*.58,h+s*r*.162,Math.cos(tau*j/6)*r*.58,r*.05,r*.065,silver,2,5);
   }
 });
}
function grille(x,y,z,w,h,n=7){
 box(x,y,z,w,h,.05,black,1);
 for(let j=0;j<n;j++)box(x,y-h/2+(j+.5)*h/n,z+.035,w*.88,h/n*.36,.075,iron,2)
}
