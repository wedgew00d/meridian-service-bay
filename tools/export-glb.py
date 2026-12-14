from pathlib import Path
import subprocess,os,base64
from playwright.sync_api import sync_playwright
build='import * as T from "three";\n'+'\n'.join(Path('src/'+f+'.js').read_text() for f in ['ignition','geometry','panels','atlas','arms','legs','stock','coating','illumination','deck','light'])+'\nfunction textureNoise(){'+Path('src/render.js').read_text().split('function textureNoise(){')[1].split('const capture=')[0]+'\n'+Path('tools/atlasUV.js').read_text()+'\n'+Path('tools/export.js').read_text()
cmd='bin/esbuild' if Path('bin/esbuild').exists() else ('node_modules/.bin/esbuild.cmd' if os.name=='nt' else 'node_modules/.bin/esbuild')
js=subprocess.check_output([cmd,'--bundle','--minify','--target=es2020'],input=build.encode()).decode()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 page=b.new_page()
 page.on('pageerror',lambda e:print(e,flush=True))
 page.set_default_timeout(180000)
 page.on('console',lambda m:print(m.text,flush=True))
 page.add_script_tag(content=js)
 result=page.evaluate('serializeUnit()')
 binary=base64.b64decode(result.pop('data'))
 assert binary[:4]==b'glTF' and len(binary)==int.from_bytes(binary[8:12],'little')
 out=Path('model');out.mkdir(exist_ok=True)
 (out/'Meridian-AT12-v030.glb').write_bytes(binary)
 print(result,len(binary))
 b.close()
