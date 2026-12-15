"""Render the same 120 Hz flight inputs as the two live v1.19.0 demos."""
from pathlib import Path
import base64,os,time
from playwright.sync_api import sync_playwright
out=Path(os.getenv('OUT','../drill119'));out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 w,h=map(int,os.getenv('RES','864x486').split('x'))
 p=b.new_page(viewport={'width':w,'height':h})
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda m:errors.append(m.text[:580]) if m.type=='error' else None)
 p.set_default_timeout(150000)
 p.goto(Path('motion.html').resolve().as_uri()+'?test=1')
 p.evaluate("""()=>{let q=document.querySelector('#quality');q.value='mid';q.onchange();meridian.pilot.enter()}""")
 start=time.monotonic()
 for clip in os.getenv('CLIPS','break burn').split():
  # One frame every 5 fixed ticks, both angles in real time.
  for i in range(115):
   target=out/f'{clip}{i:03d}.jpg'
   if target.exists() and i not in (0,114):continue
   data,s=p.evaluate("""([t,name])=>{pilotTake(t/120,name);return [document.getElementById('view').toDataURL('image/jpeg',.987),meridian.pilot.info()]}""",[i*5,clip])
   assert not errors,errors
   assert s['skin']==118 and abs(s['t']-i/24)<1e-6 and s['arena']
   if i==114:
    assert s['arena']['kills']==1 and s['focus']>0,s
    assert s['arena']['units'][0]['hit']==('heavy' if clip=='break' else 'beam'),s
   target.write_bytes(base64.b64decode(data.split(',')[1]))
   if i%10==0 or i==114:print(clip,i,round(time.monotonic()-start,2),flush=True)
 b.close()
