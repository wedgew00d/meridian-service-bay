from pathlib import Path
from playwright.sync_api import sync_playwright
import os,subprocess,base64
js='''import * as T from "three";
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
window.view=async b=>{
  let gltf=await new GLTFLoader().parseAsync(Uint8Array.from(atob(b),c=>c.charCodeAt(0)).buffer,'');
  let r=new T.WebGLRenderer({antialias:true}),s=new T.Scene(),cam=new T.PerspectiveCamera(41,1,.1,50);
  r.setSize(960,960);r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=.58;s.background=new T.Color(0x233042);
  let l=new T.DirectionalLight(0xfff2d8,2);l.position.set(-7,16,6);s.add(l);
  let other=new T.DirectionalLight(0xb9d6ff,2.7);other.position.set(3,8,-6);s.add(other);
  s.add(new T.HemisphereLight(0xb9d8ff,0xffead8,1.27));
  cam.position.set(2.25,10.95,7.35);cam.lookAt(1.15,9.7,.6);
  s.environment=new T.PMREMGenerator(r).fromScene(new RoomEnvironment(),.035).texture;s.environmentIntensity=.57;s.add(gltf.scene);r.render(s,cam);
  return r.domElement.toDataURL().split(',')[1]
}'''
cmd='bin/esbuild' if Path('bin/esbuild').exists() else ('node_modules/.bin/esbuild.cmd' if os.name=='nt' else 'node_modules/.bin/esbuild')
src=subprocess.check_output([cmd,'--bundle','--minify'],input=js.encode()).decode()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 page=b.new_page()
 page.add_script_tag(content=src)
 out=page.evaluate('b=>view(b)',base64.b64encode(Path('model/Meridian-AT12-v030.glb').read_bytes()).decode())
 Path('../AT12-inspect.png').write_bytes(base64.b64decode(out));b.close()
