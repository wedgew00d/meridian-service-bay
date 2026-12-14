// Planar charts at different densities: prioritize the top faces, then enamel
// returns, then frame parts. The triangles on one polygon cap use a single UV
// chart. All other fans are private; mirroring cannot cause a UV collision.
const mapSize=3072,bleed=4;
function layOut(root){
 const charts=[];
 root.traverse(obj=>{
   if(!obj.isMesh)return;
   const g=obj.geometry,{index,attributes:a}=g;
   const uv=new T.BufferAttribute(new Float32Array(a.stock.count*2),2);
   const ids=new Uint8Array(a.stock.count);
   g.setAttribute('uv',uv);obj.printed=ids;
   const caps=new Map();
   for(let i=0;i<index.count;){
     const start=index.getX(i),k=a.kind.getX(start);
     let last=start;
     do{last=Math.max(last,index.getX(i+1),index.getX(i+2));i+=3}
     while(i<index.count&&index.getX(i)===start);
     // Leave the separate decal UVs degenerate during the surface bake.
     // The lettering uses the whole unit square and would cross all charts.
     if(k>2)continue;
     const row=a.stock.getZ(start);
     let cap=row>0;
     for(let j=start;j<=last;j++)cap=cap&&a.stock.getW(start)===a.stock.getW(j);
     const key=row+'_'+a.stock.getW(start);
     if(cap&&caps.has(key)){
       const c=caps.get(key);
       for(let j=start;j<=last;j++)c.points.push([j,a.stock.getX(j),a.stock.getY(j)]);
       continue;
     }
     const points=[],v=V(),du=V(),origin=V().fromBufferAttribute(a.position,start);
     let len=0;
     for(let j=start;j<=last;j++){
       v.fromBufferAttribute(a.position,j).sub(V().fromBufferAttribute(a.position,j===last?start:j+1));
       if(v.lengthSq()>len){len=v.lengthSq();du.copy(v)}
     }
     du.normalize();
     const dv=V().fromBufferAttribute(a.normal,start).cross(du).normalize();
     for(let j=start;j<=last;j++){
       v.fromBufferAttribute(a.position,j).sub(origin);
       points.push(cap?[j,a.stock.getX(j),a.stock.getY(j)]:[j,v.dot(du),v.dot(dv)]);
     }
     const scale=k===0?(cap&&a.stock.getW(start)===0?1:row>0?.53:.41):k===2?.357:.246;
     const chart={points,uv,ids,scale,keep:cap||k===0};
     if(cap)caps.set(key,chart);
     charts.push(chart);
   }
 });
 const retained=[];
 for(const c of charts){
   const x=c.points.map(p=>p[1]),y=c.points.map(p=>p[2]);
   const x0=Math.min(...x),y0=Math.min(...y);
   c.sx=Math.max(...x)-x0;c.sy=Math.max(...y)-y0;
   if(Math.min(c.sx,c.sy)<.001)continue;
   if(!c.keep&&(c.sx*c.sy<.018||Math.min(c.sx,c.sy)<.026))continue;
   for(const p of c.points){
     p[1]=(p[1]-x0)/c.sx;p[2]=(p[2]-y0)/c.sy;
     if(c.sx<c.sy)[p[1],p[2]]=[p[2],p[1]];
   }
   if(c.sx<c.sy)[c.sx,c.sy]=[c.sy,c.sx];
   retained.push(c);
 }
 retained.sort((a,b)=>b.sy*b.scale-a.sy*a.scale);
 function pack(r){
   let x=0,y=0,rh=0;
   for(const c of retained){
     c.w=Math.max(4,Math.ceil(c.sx*c.scale*r));
     c.h=Math.max(4,Math.ceil(c.sy*c.scale*r));
     const w=c.w+bleed*2,h=c.h+bleed*2;
     if(w>mapSize)return false;
     if(x+w>mapSize){x=0;y+=rh;rh=0}
     c.x=x+bleed;c.y=y+bleed;
     rh=Math.max(rh,h);x+=w;
     if(y+rh>mapSize)return false;
   }
   return true;
 }
 let lo=1,hi=800;
 while(lo<hi-1){let mid=(lo+hi)>>1;if(pack(mid))lo=mid;else hi=mid}
 if(!pack(lo))throw Error('Chart atlas overrun');
 for(const c of retained)for(const [j,x,y] of c.points){
   c.uv.setXY(j,(c.x+x*c.w)/mapSize,(c.y+y*c.h)/mapSize);c.ids[j]=1;
 }
 return {charts:retained.length,pxPerM:lo};
}
function dilate(data,n){
 // One pixel per pass from already covered neighbours. Use alpha as a
 // distance label, then discard the temporary coverage channel.
 const src=new Uint32Array(data.buffer);
 for(let b=0;b<bleed;b++){
   for(let y=1;y<n-1;y++)for(let x=1;x<n-1;x++){
     const i=y*n+x;if(src[i])continue;
     const j=src[i-1]||src[i+1]||src[i-n]||src[i+n];
     if((j>>>24)>=255-b)src[i]=(j&0xffffff)|((254-b)<<24);
   }
 }
 for(let i=0;i<src.length;i++)src[i]|=0xff000000;
}
function printSurface(root){
 const uniforms={};
 for(const [key,value] of Object.entries({noiseMap:textureNoise(),outlineMap:pressTools(),scores:abrasion(),
  shellField:proximity(model),useLevel:1,strip:0,diagnostic:0,ao:1,look:0,transfers:labels,
  startClock:-1,inRestPose:new T.Matrix4()}))uniforms[key]={value};
 const shader=new T.ShaderMaterial({uniforms,vertexShader:unitVS,
    fragmentShader:frag.split('void main(){')[0]+unitFS,defines:{PRINT_MAPS:1},
    side:T.DoubleSide,depthTest:false,depthWrite:false});
 const rdr=new T.WebGLRenderer({alpha:true});
 rdr.debug.onShaderError=(gl,program,v,f)=>{throw Error(gl.getShaderInfoLog(v)+' '+gl.getShaderInfoLog(f))};
 const target=new T.WebGLRenderTarget(mapSize,mapSize,{depthBuffer:false});
 const camera=new T.OrthographicCamera(-1,1,1,-1,.01,100);
 camera.position.set(0,6,20);
 root.traverse(m=>{if(m.isMesh){m.frustumCulled=false;m.material=shader}});
 rdr.setRenderTarget(target);
 const maps=[];
 for(let i=0;i<2;i++){
   uniforms.diagnostic.value=i;
   rdr.render(scene,camera);
   const img=new ImageData(mapSize,mapSize);
   const bytes=new Uint8Array(img.data.buffer);
   rdr.readRenderTargetPixels(target,0,0,mapSize,mapSize,bytes);
   const covered=new Uint32Array(img.data.buffer).reduce((n,v)=>n+Number((v>>>24)>0),0);
   if(covered<mapSize*mapSize*.2)throw Error('Missing surface pixels: '+covered);
   dilate(bytes,mapSize);
   const c=document.createElement('canvas');c.width=c.height=mapSize;
   c.getContext('2d').putImageData(img,0,0);
   const texture=new T.CanvasTexture(c);texture.flipY=false;
   texture.name=i===0?'AT12_Enamel_BaseColor':'AT12_AO_Roughness_Metallic';
   if(i===0)texture.colorSpace=T.SRGBColorSpace;
   maps.push(texture);
 }
 rdr.setRenderTarget(null);target.dispose();rdr.dispose();
 return maps;
}
