"""Render the A/B and detail cuts to image sequences. Set CHROME as for check.py."""
from pathlib import Path
import os,base64,time
from playwright.sync_api import sync_playwright
p=sync_playwright().start()
b=p.chromium.launch(executable_path=os.environ.get("CHROME","/tmp/chromium"),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
page=b.new_page(viewport={'width':768,'height':432})
page.set_default_timeout(90000)
page.on('pageerror',lambda e:print('Error',e,flush=True))
page.on('console',lambda m:print(m.text,flush=True) if m.type=='error' else None)
page.goto(Path(os.environ.get('APP','index.html')).resolve().as_uri()+'?test=1')
out=Path('../capture060');out.mkdir(exist_ok=True)
start=time.time()
def capture(n,t,state,name):
  data=page.evaluate("""([n,t,state])=>{
  meridian.air(state==="now");meridian.select(n);draw(t,0);
  return document.querySelector("canvas").toDataURL("image/jpeg",.98).split(",")[1]}""",[n,t,state])
  (out/(name+'.jpg')).write_bytes(base64.b64decode(data))
for n in (0,23,22):
 for state in ['prev','now']:
  capture(n,0,state,str(n)+'-'+state)
 print('fixed shot',n,time.time()-start,flush=True)
for j,(n,length) in enumerate([(22,38),(0,24)]):
 for i in range(length):
  if i==0:(out/('cut%d-%03d.jpg'%(j,i))).write_bytes((out/(str(n)+'-now.jpg')).read_bytes())
  else:capture(n,i/15,'now','cut%d-%03d'%(j,i))
  if i%6==0:print('motion',j,i,time.time()-start,flush=True)
b.close();p.stop()
