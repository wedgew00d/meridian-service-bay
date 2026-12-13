"""Render the A/B and detail cuts to image sequences. Set CHROME as for check.py."""
from pathlib import Path
import os,base64,time
from playwright.sync_api import sync_playwright
p=sync_playwright().start()
b=p.chromium.launch(executable_path=os.environ.get("CHROME","/tmp/chromium"),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
page=b.new_page(viewport={'width':960,'height':540})
page.set_default_timeout(210000)
page.on('pageerror',lambda e:print('Error',e,flush=True))
page.on('console',lambda m:print(m.text,flush=True) if m.type=='error' else None)
page.goto(Path(os.environ.get('APP','index.html')).resolve().as_uri()+'?test=1')
out=Path('../capture080');out.mkdir(exist_ok=True)
start=time.time()
def capture(cmd,name):
 data=page.evaluate(cmd+';document.getElementById("view").toDataURL("image/jpeg",.99).split(",")[1]')
 (out/(name+'.jpg')).write_bytes(base64.b64decode(data))

# Unchanged time, camera, lighting and post-processing on both sides.
for n in (0,28,29,30,31):
 for state in ['prev','now']:
  capture(f"meridian.floorGain('wetPower',1);meridian.floorFinish({str(state=='now').lower()});snap({n},0)",str(n)+'-'+state)
 if n in [28,29,30]:
  for tag,level in [('dry',0),('wet',1.75)]:
   capture(f"meridian.floorGain('wetPower',{level});snap({n},0)",str(n)+'-'+tag)
 print('fixed shot',n,time.time()-start,flush=True)
b.close();p.stop()
