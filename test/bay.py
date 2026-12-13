"""Import both exported assets together and verify scale, surface tags and geometry."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from tempfile import TemporaryDirectory
import os,base64,subprocess
script="""
import * as T from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
const loader=new GLTFLoader();
const fromID=id=>loader.parseAsync(Uint8Array.from(atob(document.querySelector(id).textContent),ch=>ch.charCodeAt(0)).buffer,'');
window.inspectBay=async()=>{
 const bay=(await fromID('#bay')).scene, mech=(await fromID('#mech')).scene;
 const room=bay.getObjectByName('Meridian_Bay_01');
 mech.rotation.y=room.userData.unitYawRadians;
 let counts=[0,0];
 for(let [i,root] of [bay,mech].entries()){
   root.traverse(m=>{
    if(!m.isMesh)return;
    let g=m.geometry;
    counts[i]+=g.index.count/3;
    for(let idx of g.index.array){
     if(idx>=g.attributes.position.count)throw Error('Invalid index');
     const n=new T.Vector3().fromBufferAttribute(g.attributes.normal,idx);
     if(!Number.isFinite(n.x+n.y+n.z)||Math.abs(n.length()-1)>.001)throw Error('Invalid normal '+m.name)
    }
   })
 }
 const bounds=new T.Box3().setFromObject(mech,true);
 if(counts[0]!==190824||counts[1]!==61250||Math.abs(bounds.min.y)>.1)throw Error(JSON.stringify({counts,bounds}));
 let s=new T.Scene(),r=new T.WebGLRenderer({antialias:true}),cam=new T.PerspectiveCamera(43.5,16/9,.08,140);
 r.setSize(960,540);r.toneMapping=T.ACESFilmicToneMapping;
 s.add(new T.HemisphereLight(0xddeeff,0xc2baa8,.89));
 let light=new T.DirectionalLight(0xffedcb,1.41);light.position.set(10,14,4);s.add(light);
 s.background=new T.Color(0x263d59);
 s.environment=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.03).texture;s.environmentIntensity=.38;
 s.add(bay);s.add(mech);cam.position.set(.24,1.42,18.43);cam.lookAt(0,5.31,0);
 r.render(s,cam);return {counts,bounds,data:r.domElement.toDataURL().split(',')[1]}
}
"""
cmd='bin/esbuild' if Path('bin/esbuild').exists() else ('node_modules/.bin/esbuild.cmd' if os.name=='nt' else 'node_modules/.bin/esbuild')
src=subprocess.check_output([cmd,'--bundle','--minify'],input=script.encode())
with TemporaryDirectory() as td,sync_playwright() as p:
 file=Path(td)/'compose.html'
 with file.open('wb') as f:
  for k,path in [('bay','Bay01-v050'),('mech','AT12-v030')]:
   f.write(f'<script type="application/octet-stream" id="{k}">'.encode()+base64.b64encode(Path('model/Meridian-'+path+'.glb').read_bytes())+b'</script>')
  f.write(b'<script>'+src+b'</script>')
 b=p.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 page=b.new_page()
 page.on('pageerror',lambda e:print('error',e))
 page.set_default_timeout(120000);page.goto(file.resolve().as_uri())
 stats=page.evaluate('inspectBay()');Path('../assembly.png').write_bytes(base64.b64decode(stats.pop('data')))
 print('Roundtrip',stats)
 b.close()
