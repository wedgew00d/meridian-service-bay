"""Render the A/B and detail cuts to image sequences. Set CHROME as for check.py."""
from pathlib import Path
import os,base64,time
from playwright.sync_api import sync_playwright
p=sync_playwright().start()
b=p.chromium.launch(executable_path=os.environ.get("CHROME","/tmp/chromium"),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
page=b.new_page(viewport={'width':1024,'height':576})
page.set_default_timeout(90000)
page.on('pageerror',lambda e:print('Error',e,flush=True))
page.on('console',lambda m:print(m.text,flush=True) if m.type=='error' else None)
page.goto(Path(os.environ.get('APP','index.html')).resolve().as_uri()+'?test=1')
out=Path('../capture050');out.mkdir(exist_ok=True)
start=time.time()
def capture(n,t,l,state,name):
  data=page.evaluate('''([n,t,l,state])=>{meridian.equipment(state==="now"?7:0);shot(n,t,l);return document.querySelector("canvas").toDataURL("image/jpeg",.97).split(",")[1]}''',[n,t,l,state])
  (out/(name+'.jpg')).write_bytes(base64.b64decode(data))
for n in (0,18,19,20,21):
 for state in ['prev','now']:
  capture(n,0,0,state,str(n)+'-'+state)
 print('fixed shot',n,time.time()-start,flush=True)
for j,(n,l,length) in enumerate([(19,0,23),(17,0,34),(16,0,19)]):
 for i in range(length):capture(n,i/15,l,'now','cut%d-%03d'%(j,i))
 print('shot',j,time.time()-start,flush=True)
b.close();p.stop()
