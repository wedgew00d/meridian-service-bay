"""Render the A/B and detail cuts to image sequences. Set CHROME as for check.py."""
from pathlib import Path
import os,base64,time
from playwright.sync_api import sync_playwright
p=sync_playwright().start()
b=p.chromium.launch(executable_path=os.environ.get("CHROME","/tmp/chromium"),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
page=b.new_page(viewport={'width':672,'height':378})
page.set_default_timeout(210000)
page.on('pageerror',lambda e:print('Error',e,flush=True))
page.on('console',lambda m:print(m.text,flush=True) if m.type=='error' else None)
page.goto(Path(os.environ.get('APP','index.html')).resolve().as_uri()+'?test=1')
out=Path('../capture0100');out.mkdir(exist_ok=True)
start=time.time()
def capture(cmd,name):
 data=page.evaluate(cmd+';document.getElementById("view").toDataURL("image/jpeg",.99).split(",")[1]')
 (out/(name+'.jpg')).write_bytes(base64.b64decode(data))

# Fixed-time samples of the real WebGL scene, with spatial AA and no MSAA.
shots=[(0,0.,9),(36,2.7,12),(7,4.,10),(38,.0,25),(39,2.,16)]
looks=[2,2,1,0,0]
index=0
for look,(view,t,n) in zip(looks,shots):
 if view==38:page.evaluate('meridian.select(38);meridian.gust(0)')
 if view==39:page.evaluate('meridian.quiet()')
 for k in range(n):
  if str(view) in os.getenv('REDRAW','').split(',') or not (out/f'{index:03d}.jpg').exists():
   capture(f"recordFrame({view},{t+k/10},{look})",f'{index:03d}')
   if not index%3:print('frame',index,time.time()-start,flush=True)
  index+=1
for i,((view,t,n),k) in enumerate(zip(shots,[2,2,6,14,5])):
 key=sum(s[-1] for s in shots[:i])+k
 (out/f'{view}-now.jpg').write_bytes((out/f'{key:03d}.jpg').read_bytes())
 capture(f"meridian.setStudy('volumeOn',0);meridian.setStudy('inkOn',0);recordFrame({view},{t+k/10},{looks[i]})",str(view)+'-prev')
 print('A/B',view,time.time()-start,flush=True)
b.close();p.stop()
