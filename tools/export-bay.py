"""Generate and re-import the static hangar GLB. Run from the MERIDIAN project root."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import base64,os,subprocess,tempfile
P=Path
import zlib
names='packed ignition geometry panels atlas-v010 atlas arms legs bay works rigging stock coating illumination deck light plume air finish optics service render motion'.split()
source=('import * as T from "three";\n'
        'import {unzlibSync} from "three/examples/jsm/libs/fflate.module.js";\n')
source+='\n'.join(P('src/'+k+'.js').read_text() for k in names)+'\n'+P('tools/export-bay.js').read_text()
for key,name in [('BOUNCE_DATA','bounce.rgba'),('GLOSS_DATA','probes.rgba'),
                 ('GI_PREV','bounce040.rgba'),('ENV_PREV','probes040.rgba'),('PLUME_RLE','plume.rle')]:
 source=source.replace(key,base64.b64encode(zlib.compress(P('lighting',name).read_bytes())).decode())
cmd='bin/esbuild' if P('bin/esbuild').exists() else ('node_modules/.bin/esbuild.cmd' if os.name=='nt' else 'node_modules/.bin/esbuild')
js=subprocess.check_output([cmd,'--bundle','--minify','--target=es2020'],input=source.encode())
with sync_playwright() as p,tempfile.TemporaryDirectory() as d:
 pagefile=P(d)/'export.html'
 pagefile.write_bytes(b'<!doctype html><meta charset=utf-8><canvas id="view"></canvas><script>'+js.replace(b'</script',b'<\\/script')+b'</script>')
 b=p.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 page=b.new_page()
 page.set_default_timeout(240000)
 page.on('pageerror',lambda err:print(err,flush=True))
 page.on('console',lambda m:print(m.text[:360],flush=True) if m.type=='error' else None)
 page.goto(pagefile.resolve().as_uri())
 stats=page.evaluate('exportStation()')
 print(stats,flush=True)
 k=2097152
 data=b''.join(base64.b64decode(page.evaluate('([a,b])=>getBlock(a,b)',[i,min(k,stats['bytes']-i)])) for i in range(0,stats['bytes'],k))
 assert data[:4]==b'glTF' and len(data)==stats['bytes']==int.from_bytes(data[8:12],'little')
 P('model').mkdir(exist_ok=True)
 P('model/Meridian-Bay01-v100.glb').write_bytes(data)
 print('PASS binary and roundtrip')
 b.close()
