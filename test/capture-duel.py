"""Render the same 120 Hz flight inputs as the two live v1.20.1 demos."""
from pathlib import Path
import base64,os,time,json
from playwright.sync_api import sync_playwright
out=Path(os.getenv('OUT','../duel1201'));out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 w,h=map(int,os.getenv('RES','864x486').split('x'))
 p=b.new_page(viewport={'width':w,'height':h})
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda m:errors.append(m.text[:580]) if m.type=='error' else None)
 p.set_default_timeout(150000)
 p.goto(Path('motion.html').resolve().as_uri()+'?test=1')
 p.evaluate("""()=>{let q=document.querySelector('#quality');q.value='mid';q.onchange();meridian.pilot.enter()}""")
 start=time.monotonic()
 for clip in os.getenv('CLIPS','dodge guard').split():
  # One frame every 5 fixed ticks, both angles in real time.
  last=143 if clip=='dodge' else 195
  for i in range(last+1):
   target=out/f'{clip}{i:03d}.jpg'
   if target.exists() and i not in (0,last):continue
   data,s=p.evaluate("""([t,name])=>{pilotTake(t/120,name);return [document.getElementById('view').toDataURL('image/jpeg',.987),meridian.pilot.info()]}""",[i*5,clip])
   assert not errors,errors
   assert s['skin']==118 and abs(s['t']-i/24)<1e-6 and s['arena']
   if i==last:
    assert s['duel']['cuts']==1 and s['duel']['shield']==60 and s['duel']['hp']==120,s
    if clip=='dodge':assert s['arena']['kills']==1 and s['focus']>0 and s['duel']['hits']==0,s
    else:assert s['duel']['hits']==2,s
   target.with_suffix('.json').write_text(json.dumps({'t':s['t'],'state':s['duel'],'kills':s['arena']['kills'],'breaks':s['arena']['breaks']}))
   target.write_bytes(base64.b64decode(data.split(',')[1]))
   if i%10==0 or i==last:print(clip,i,round(time.monotonic()-start,2),flush=True)
 b.close()
