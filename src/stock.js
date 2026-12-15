// Match each screw to a plate in its own metric coordinates. Gutter, bevel
// and face share one ID so no wear follows the ear-clipping diagonals.
function pressTools(){
 const width=32,rows=outlines.length+1,buffer=new Float32Array(4*width*rows);
 for(const [i,sheet] of outlines.entries()){
   const {poly,z,b,bolts}=sheet;
   const inverse=sheet.matrix.clone().invert();
   const up=V(0,1,0).transformDirection(inverse);
   const write=(x,...v)=>buffer.set(v,((i+1)*width+x)*4);
   const inside=p=>{
     let hit=false;
     for(let j=0;j<poly.length;j++){
       const a=poly[j],b=poly[(j+1)%poly.length];
       if((a.y>p.y)!==(b.y>p.y)&&p.x<a.x+(p.y-a.y)*(b.x-a.x)/(b.y-a.y))hit=!hit;
     }
     return hit;
   };
   for(const screw of screws){
     if(screw.geo!==sheet.geo)continue;
     const p=screw.world.clone().applyMatrix4(inverse);
     if(Math.abs(p.z-z)>.023||!inside(p))continue;
     bolts.push([p.x,p.y,screw.r,.47+.53*Math.abs(Math.sin(p.x*377+p.y*197))]);
   }
   if(poly.length>16||bolts.length>14)throw Error('Sheet record overflow');
   write(0,poly.length,bolts.length,b,Math.sin(i*131.177));
   write(1,up.x,up.y,up.z,0);
   poly.forEach((a,j)=>{let b=poly[(j+1)%poly.length];write(2+j,a.x,a.y,b.x-a.x,b.y-a.y)});
   bolts.forEach((p,j)=>write(18+j,...p));
 }
 const tex=new T.DataTexture(buffer,width,rows,T.RGBAFormat,T.FloatType);
 tex.needsUpdate=true;
 outlines.length=screws.length=0;
 return tex;
}
// An object-space proximity field sampled above the surface, at two radii.
// R,G = full machine; B,A = exposed frame. Generated once, no readback.
function proximity(unit,skin){
 const X=144,Y=192,Z=80,plane=X*Y,size=plane*Z;
 const near=new Uint8Array(size),bare=new Uint8Array(size),data=new Uint8Array(4*size);
 const a=V(),b=V(),c=V();
 const raster=m=>{
   if(!m.isMesh||m.userData.poseLink)return;
   const ranges=skin&&(m.parent===unit.skins||skin.slim&&m.parent===unit.root)?m.geometry.userData.ranges:null;
   let part=0;
   const {attributes:at,index}=m.geometry;
   const frame=m.parent!==unit.skins&&(m.parent!==skin?.root||m.userData.structure);
   function project(v,i){
     v.fromBufferAttribute(at.position,i);
     if(m.parent===unit.head){
       // Authored coordinates only. Entering the viewer in mid-air must
       // not bake the current height or head turn into the cached field.
       if(skin?.slim)v.set(v.x*.742,11.113+v.y*.818,.34+v.z*.81);
       else if(skin)v.set(v.x*.819,11.003+v.y*.926,.232+v.z*.865);
       else v.multiply(unit.head.scale).add(unit.head.position);
     }
     v.multiplyScalar(14);v.x+=72;v.y+=10;v.z+=40;
   }
   for(let q=0;q<index.count;q+=3){
     if(ranges?.length){
      while(part+1<ranges.length&&q>=ranges[part+1].start)part++;
      if((m.parent===unit.skins?skin.replace:slimCoreLink)(ranges[part].key))continue;
     }
     const i=index.getX(q);
     if(at.kind.getX(i)>2)continue;
     project(a,i);project(b,index.getX(q+1));project(c,index.getX(q+2));
     const n=Math.ceil(1.63*Math.max(a.distanceTo(b),b.distanceTo(c),a.distanceTo(c)))||1;
     b.sub(a).multiplyScalar(1/n);c.sub(a).multiplyScalar(1/n);
     for(let v=0;v<=n;v++){
       let x=a.x+c.x*v,y=a.y+c.y*v,z=a.z+c.z*v;
       for(let u=0;u<=n-v;u++,x+=b.x,y+=b.y,z+=b.z){
         const j=(x|0)+(y|0)*X+(z|0)*plane;
         near[j]=255;if(frame)bare[j]=255;
       }
     }
   }
 };
 unit.root.traverse(raster);
 if(skin)skin.root.traverse(raster);
 const tmp=new Uint8Array(size);
 function blur(src,stride,dst){
   const step=stride*2;
   for(let i=step;i<size-step;i++)dst[i]=(src[i-step]+src[i+step]+4*(src[i-stride]+src[i+stride])+6*src[i]+8)>>4;
 }
 for(let layer=0;layer<2;layer++){
   let field=layer===0?near:bare;
   for(let pass=0;pass<2;pass++){
     let by=1+pass;
     blur(field,by,tmp);blur(tmp,X*by,field);blur(field,plane*by,tmp);
     for(let i=0;i<size;i++)data[i*4+2*layer+pass]=tmp[i];
     field.set(tmp);
   }
 }
 const tex=new T.Data3DTexture(data,X,Y,Z);
 tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;return tex;
}
// Metric, mip-filtered scoring. No consumption of the hangar's RNG stream.
function abrasion(){
 let state=1394132;
 const rr=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
 const c=document.createElement('canvas');c.width=c.height=1024;
 const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,1024,1024);g.globalCompositeOperation='lighter';
 for(let i=0;i<840;i++){
  let x=rr()*1024,y=rr()*1024,d=(i%3?rr()*3.14:rr()*.29-.12),m=Math.pow(rr(),4);
  const count=1+Math.floor(Math.pow(rr(),3)*6),length=6+130*m;
  for(let j=0;j<count;j++){
    const a=d+(rr()-.5)*.12,L=length*(.38+.62*rr()),k=.1+.9*Math.pow(rr(),2);
    let bx=x+rr()*17,by=y+rr()*12;
    g.lineWidth=.38+1.7*rr()*rr();g.strokeStyle='rgba(255,0,0,'+k+')';
    const dx=L*Math.cos(a),dy=L*Math.sin(a),bend=(rr()-.5)*L*.18;
    for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++){
      let px=bx+1024*u,py=by+1024*v;if(px< -145||py< -145||px>1169||py>1169)continue;
      g.beginPath();g.moveTo(px,py);g.quadraticCurveTo(px+.5*dx-bend*Math.sin(a),py+.5*dy+bend*Math.cos(a),px+dx,py+dy);g.stroke();
    }
  }
 }
 const tex=new T.CanvasTexture(c);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;return tex;
}
