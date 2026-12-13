"""Render the A/B and detail cuts to image sequences. Set CHROME as for check.py."""
from pathlib import Path
import os,base64,time
from playwright.sync_api import sync_playwright
p=sync_playwright().start()
b=p.chromium.launch(executable_path=os.environ.get("CHROME","/tmp/chromium"),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
page=b.new_page(viewport={'width':960,'height':540})
page.set_default_timeout(90000)
page.on('pageerror',lambda e:print('Error',e,flush=True))
page.on('console',lambda m:print(m.text,flush=True) if m.type=='error' else None)
page.goto(Path(os.environ.get('APP','index.html')).resolve().as_uri()+'?test=1')
out=Path('../capture070');out.mkdir(exist_ok=True)
start=time.time()
def capture(cmd,name):
 data=page.evaluate(cmd+';document.getElementById("view").toDataURL("image/jpeg",.99).split(",")[1]')
 (out/(name+'.jpg')).write_bytes(base64.b64decode(data))

# The camera, simulation, noise and exposure are locked through each lens test.
for n in (25,27,0,11,26):
 for state in ['prev','now']:
  capture(f"meridian.cinema({str(state=='now').lower()});snap({n},0)",str(n)+'-'+state)
 print('fixed',n,time.time()-start,flush=True)
 if n not in (11,26):continue
 j=int(n==26)
 z0=page.evaluate('meridian.stats().focus')
 z1=9.8 if j else 6.8
 for i in range(76):
  x=max(0,min(1,(i-4)/30,(70-i)/21))
  u=x*x*(3-2*x)
  d=1./((1-u)/z0+u/z1)
  dst=out/('cut%d-%03d.jpg'%(j,i))
  if x in (0,1):ref=out/(str(n)+'-now.jpg' if x==0 else 'cut%d-034.jpg'%j)
  if x in (0,1) and ref!=dst:dst.write_bytes(ref.read_bytes())
  else:capture(f'refocus({d})',dst.stem)
  if i%15==0:print('focus',j,i,time.time()-start,flush=True)
b.close();p.stop()
