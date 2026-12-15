// DCC inspection only. Baked, separate meshes. No shader graph, bones or effects.
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
window.exportFlight=async()=>{
 window.meridian.pilot.enter();
 window.fitTake(0,0);
 scene.updateMatrixWorld(true);
 const out=new T.Group(),palette=new Map();
 out.name='Meridian_AT12L';
 out.userData={version:'1.17.0',units:'m',forward:'+Z',pose:'exhibition',legRatio:lab.ratio};
 const markings=uniforms.transfers.value;
 markings.colorSpace=T.SRGBColorSpace;
 const inverse=new T.Matrix4().makeRotationY(-model.root.rotation.y);
 function standard(k,col){
  const key='AT12_'+k+'_'+col.getHexString();
  if(!palette.has(key)){
   const mat=new T.MeshStandardMaterial({name:key,color:col,roughness:k===2?.31:k===0?.39:.49,
     metalness:k===2?.87:k===1?.61:k===0?.09:.04,side:T.DoubleSide});
   if(k>=3&&k<=9){mat.emissive.copy(col);mat.emissiveIntensity=Math.min(3,k-2)}
   if(k===14){mat.map=markings;mat.alphaTest=.4;mat.color.set(0xffffff)}
   palette.set(key,mat);
  }
  return palette.get(key);
 }
 let parts=0,triangles=0;
 // Only gather vertices in each visible draw range. Most links share a
 // single source buffer, with negative determinants on the mirrored side.
 function convert(m,parent){
  if(!m.isMesh)return;
  const g=m.geometry,a=g.attributes,r=g.drawRange,first=r.start,last=Math.min(first+r.count,g.index.count);
  const M=inverse.clone().multiply(m.matrixWorld),N=new T.Matrix3().getNormalMatrix(M);
  const v=V(),n=V(),p=V(),b=V(),c=V(),groups=new Map(),map=new Map(),pos=[],norm=[],uv=[];
  function index(i){
   if(!map.has(i)){
    v.fromBufferAttribute(a.position,i).applyMatrix4(M);
    n.fromBufferAttribute(a.form||a.normal,i).applyMatrix3(N).normalize();
    if(Math.round(a.kind.getX(i))%20===14)uv.push(a.panel.getX(i),a.panel.getY(i));
    else uv.push(0,0);
    map.set(i,pos.length/3);pos.push(v.x,v.y,v.z);norm.push(n.x,n.y,n.z);
   }
   return map.get(i);
  }
  for(let j=first;j<last;j+=3){
   const id=g.index.getX(j),mat=standard(Math.round(a.kind.getX(id))%20,new T.Color().fromBufferAttribute(a.tint,id));
   const u=index(id),x=index(g.index.getX(j+1)),y=index(g.index.getX(j+2));
   p.fromArray(pos,3*u);b.fromArray(pos,3*x).sub(p);c.fromArray(pos,3*y).sub(p);
   n.fromArray(norm,3*u);
   if(!groups.has(mat))groups.set(mat,[]);
   const ids=groups.get(mat);
   if(b.cross(c).dot(n)<0)ids.push(u,y,x);else ids.push(u,x,y);
  }
  if(!pos.length)return;
  const geo=new T.BufferGeometry(),mats=[],ids=[];
  for(const [mat,list] of groups){
   geo.addGroup(ids.length,list.length,mats.length);
   mats.push(mat);for(const i of list)ids.push(i);
  }
  geo.setIndex(ids);
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
  if(mats.some(m=>m.map))geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.computeBoundingBox();
  const item=new T.Mesh(geo,mats);
  geo.boundingBox.getCenter(item.position);geo.center();
  item.name=String(++parts).padStart(3,'0')+'_'+m.name.replace(/[^a-z0-9-]+/gi,'_');
  parent.add(item);
  triangles+=ids.length/3;
 }
 for(const [name,source] of [['Chassis',model.root],['FlightShell',flightSkin.root],['Equipment',flightKit.root]]){
  const parent=new T.Group();parent.name=name;out.add(parent);
  source.traverseVisible(m=>convert(m,parent));
  if(!parent.children.length)throw Error('Empty '+name);
 }
 const bounds=new T.Box3().setFromObject(out,true);
 const file=await new GLTFExporter().parseAsync(out,{binary:true,onlyVisible:true});
 const loaded=await new GLTFLoader().parseAsync(file,'');
 let count=0,decals=0;
 loaded.scene.traverse(o=>{if(o.isMesh){count+=o.geometry.index.count/3;if(o.material.map&&o.material.alphaTest)decals++}});
 const box=new T.Box3().setFromObject(loaded.scene,true),size=box.getSize(V()).toArray();
 if(!decals||count!==triangles||!size.every(Number.isFinite)||size[1]<12||size[1]>16||
    box.min.distanceTo(bounds.min)>.0001||box.max.distanceTo(bounds.max)>.0001)throw Error('Reload mismatch '+[count,triangles,size]);
 window.glbBytes=new Uint8Array(file);
 return {size,parts,triangles,decals,materials:palette.size,bytes:file.byteLength};
};
