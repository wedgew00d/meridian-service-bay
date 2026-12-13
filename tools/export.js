// Standalone asset handoff. Retain metric scale. Replace screen-space and
// procedural materials with a base color and ORM bake plus a separate decal atlas.
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
const scene=new T.Scene(),surface=new T.MeshStandardMaterial(),model=buildAtlas();
model.root.rotation.y=0;
model.root.name='Meridian_AT12';
model.root.userData={version:'0.3.0',heightUnits:'meters',pose:'service'};
model.head.name='SensorPivot';
model.skins.name='DetachablePanels';
const materials=new Map(),labels=labelMap();
const layout=layOut(model.root);
console.log('Atlas '+JSON.stringify(layout));
const [albedoMap,orm]=printSurface(model.root);
labels.colorSpace=T.SRGBColorSpace;
materials.set('In service',new T.MeshStandardMaterial({name:'AT12 | Worn enamel and frame',color:0xffffff,
  metalness:1,roughness:1,map:albedoMap,metalnessMap:orm,roughnessMap:orm,aoMap:orm,aoMapIntensity:.65,side:T.DoubleSide}));
function convert(mesh){
 const src=mesh.geometry,at=src.attributes,order=new Map(),list=[];
 const origin=V(),du=V(),dv=V(),n=V();
 for(let i=0;i<src.index.count;i+=3){
  const a=src.index.getX(i);let b=src.index.getX(i+1),c=src.index.getX(i+2);
  const k=at.kind.getX(a);
  const color=new T.Color().fromBufferAttribute(at.tint,a);
  const id=mesh.printed[a]?'In service':k+'_'+color.getHexString();
  if(!materials.has(id)){
    const m=new T.MeshStandardMaterial({name:id,color:color,roughness:k===2?.24:k===1?.414:.42,metalness:k===2?.93:k===1?.63:.02,side:T.DoubleSide});
    if(k===14){m.map=labels;m.alphaTest=.43;m.roughness=.563}
    if(k>=3&&k<=9){m.emissive=color.clone();m.emissiveIntensity=(k-2)*2.2}
    materials.set(id,m);
  }
  // Mirroring at build time preserves shading normals but reverses winding.
  origin.fromBufferAttribute(at.position,a);n.fromBufferAttribute(at.normal,a);
  du.fromBufferAttribute(at.position,b).sub(origin);
  dv.fromBufferAttribute(at.position,c).sub(origin);
  if(du.cross(dv).dot(n)<0)[b,c]=[c,b];
  if(!order.has(id))order.set(id,[]);
  order.get(id).push(a,b,c);
 }
 let indices=[];src.clearGroups();
 for(let [id,ids] of order){
  src.addGroup(indices.length,ids.length,list.length);
  list.push(materials.get(id));indices=indices.concat(ids);
 }
 src.setIndex(indices);
 for(let i=0;i<at.kind.count;i++)if(at.kind.getX(i)===14)at.uv.setXY(i,at.panel.getX(i),at.panel.getY(i));
 src.setAttribute('normal',at.form);
 for(const key of ['tint','kind','panel','stock','form'])src.deleteAttribute(key);
 mesh.material=list;
}
model.root.traverse(obj=>{if(obj.isMesh)convert(obj)});
window.serializeUnit=async()=>{
 let file=await new GLTFExporter().parseAsync(model.root,{binary:true,onlyVisible:true});
 // Load the actual GLB, sum triangles and compare bounds before returning bytes.
 let loaded=await new GLTFLoader().parseAsync(file,'');
 let count=0, decals=0, packed=0;
 loaded.scene.traverse(o=>{if(o.isMesh){count+=o.geometry.index.count/3;if(o.material.alphaTest>.1)decals++;if(o.material.roughnessMap)packed++}});
 let size=new T.Box3().setFromObject(loaded.scene,true).getSize(V()).toArray();
 if(!packed||count!==61250||Math.abs(size[1]-11.921)>.02||!decals||!loaded.scene.getObjectByName('DetachablePanels'))throw Error(JSON.stringify({count,size,decals}));
 let blob=new Blob([file]),reader=new FileReader();
 const data=await new Promise((res,rej)=>{reader.onload=()=>res(reader.result.split(',')[1]);reader.onerror=rej;reader.readAsDataURL(blob)});
 return {count,size,decals,packed,...layout,data}
}
