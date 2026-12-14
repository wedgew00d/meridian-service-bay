// Optional DCC inspection asset. Use the live scene and transforms at time 0.
// The orbital backdrop and procedural lighting remain specific to the WebGL renderer.
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
const bayMaterials=new Map(),legendTex=uniforms.legend.value;
legendTex.colorSpace=T.SRGBColorSpace;
const hazard=document.createElement('canvas');hazard.width=256;hazard.height=256;
let brush=hazard.getContext('2d');
brush.fillStyle='#171e26';brush.fillRect(0,0,256,256);
brush.fillStyle='#ed8a24';
for(let i=-1;i<=1;i++){
 let u=i*256;brush.beginPath();brush.moveTo(u,0);brush.lineTo(u+123,0);
 brush.lineTo(u+379,256);brush.lineTo(u+256,256);brush.closePath();brush.fill();
}
let tape=new T.CanvasTexture(hazard);tape.wrapS=tape.wrapT=T.RepeatWrapping;tape.colorSpace=T.SRGBColorSpace;
function asStandard(mesh){
 let g=mesh.geometry,at=g.attributes,partitions=new Map();
 let uv=new T.BufferAttribute(new Float32Array(at.kind.count*2),2);
 let p=V(),q=V(),w=V(),n=V();
 for(let i=0;i<g.index.count;i+=3){
  let a=g.index.getX(i),b=g.index.getX(i+1),c=g.index.getX(i+2);
  let k=at.kind.getX(a),col=new T.Color().fromBufferAttribute(at.tint,a);
  let id='Bay_'+k+'_'+col.getHexString();
  if(!bayMaterials.has(id)){
    let m=new T.MeshStandardMaterial({name:id,color:col,metalness:k===2?.87:k===1?.52:k===13||k===16?.64:.06,
      roughness:k===13?.289:k===2?.318:k===0?.415:.498,side:T.DoubleSide});
    if(k>=3&&k<=9){m.emissive=col.clone();m.emissiveIntensity=(k-2)*1.46}
    if(k===10){m.map=tape;m.color.set(0xffffff)}
    if(k===15){m.map=legendTex;m.alphaTest=.45}
    bayMaterials.set(id,m)
  }
  p.fromBufferAttribute(at.position,a);n.fromBufferAttribute(at.normal,a);
  q.fromBufferAttribute(at.position,b).sub(p);w.fromBufferAttribute(at.position,c).sub(p);
  if(q.cross(w).dot(n)<0)[c,b]=[b,c];
  if(k===10||k===15)for(let v of [a,b,c]){
    if(k===15)uv.setXY(v,at.panel.getX(v),at.panel.getY(v));
    else{
      p.fromBufferAttribute(at.position,v);
      const u=Math.abs(n.x)>.7?p.z:p.x,t=Math.abs(n.y)>.7?p.z:p.y;
      uv.setXY(v,2.13*u,2.13*.72*t)
    }
  }
  if(!partitions.has(id))partitions.set(id,[]);
  partitions.get(id).push(a,b,c)
 }
 let order=[],mats=[];
 for(const [key,ind] of partitions){
  g.addGroup(order.length,ind.length,mats.length);
  order=order.concat(ind);mats.push(bayMaterials.get(key))
 }
 g.setIndex(order);
 for(const key of ['tint','panel','kind'])g.deleteAttribute(key);
 if(mats.some(m=>m.map))g.setAttribute('uv',uv);
 mesh.material=mats;
}
window.exportStation=async()=>{
 uniforms.volumeOn.value=0;uniforms.ops.value=0;animate(0);scene.updateMatrixWorld(true);
 const station=new T.Group();station.name='Meridian_Bay_01';
 station.userData={version:'1.0.0',units:'m',pose:'service at 0s',unitYawRadians:.414};
 for(const a of arms){
   let sign=a.s<0?'West':'East';
   a.boom.parent.name=sign+'Lift';a.boom.name=sign+'BoomPivot';a.jib.name=sign+'JibPivot';a.gondola.name=sign+'BasketPivot'
 }
 for(const child of scene.children.slice()){
  if(child===lamps||child===service.fx||child===model.root||child===legacyRoot||child===orbit||!child.visible)continue;
  station.add(child)
 }
 let expected=0;
 station.traverseVisible(m=>{if(m.isMesh){expected+=m.geometry.index.count/3;asStandard(m)}});
 const file=await new GLTFExporter().parseAsync(station,{binary:true,onlyVisible:true});
 const loaded=await new GLTFLoader().parseAsync(file,'');
 let count=0,lights=0,signs=0,parts=0;
 loaded.scene.traverse(o=>{
  if(!o.isMesh)return;
  count+=o.geometry.index.count/3;parts++;
  if(o.material.alphaTest>.1)signs++;
  if(o.material.emissive.r>0)lights++;
 });
 const bounds=new T.Box3().setFromObject(loaded.scene,true),size=bounds.getSize(V()).toArray();
 if(count!==expected||count<180000||!signs||!lights||size.some(x=>!Number.isFinite(x)||x<30||x>60))throw Error(JSON.stringify({count,expected,size,lights,signs}));
 for(const key of ['WestJibPivot','EastBasketPivot','hoist','deck'])if(!loaded.scene.getObjectByName(key))throw Error('Missing '+key);
 window.stationFile=new Uint8Array(file);
 window.getBlock=(i,n)=>{let s='';for(let a=i;a<i+n;a+=16384)s+=String.fromCharCode(...stationFile.subarray(a,Math.min(i+n,a+16384)));return btoa(s)};
 return {count,size,parts,signs,lights,bytes:file.byteLength}
};
