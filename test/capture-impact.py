"""Render the same 120 Hz flight inputs as the live v1.23.0 duel."""
from pathlib import Path
from impact_frames import indices,legacy,tactical
import base64,os,time,json
from playwright.sync_api import sync_playwright
out=Path(os.getenv('OUT','../air123' if tactical else '../impact122' if legacy else '../blast1221'));out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 w,h=map(int,os.getenv('RES','864x486').split('x'))
 p=b.new_page(viewport={'width':w,'height':h})
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda m:errors.append(m.text[:580]) if m.type=='error' else None)
 p.set_default_timeout(150000)
 p.goto(Path(os.getenv('APP','motion.html')).resolve().as_uri()+'?test=1'+('' if tactical else '&ai=base')+('&blast=base' if legacy else ''))
 p.evaluate("""()=>{let q=document.querySelector('#quality');q.value='mid';q.onchange();meridian.pilot.enter()}""")
 start=time.monotonic()
 # Always simulate omitted intervals. Slow motion is part of the game clock.
 for i in indices:
  if not int(os.getenv("FIRST","0"))<=i<int(os.getenv("STOP","999")):continue
  target=out/f'rival{i:03d}.jpg'
  if target.is_file() and target.with_suffix('.json').exists():continue
  data,s=p.evaluate('''t=>{pilotTake(t/120,'rival');return [document.getElementById('view').toDataURL('image/jpeg',.987),meridian.pilot.info()]}''',i*5)
  assert not errors,errors
  assert s['skin']==118 and s['t']-i/24<1e-6 and s['impact']['enabled'] and s['rival']
  if i==indices[-1]:
   assert s['rival']['result']=='win' and s['rival']['counters']==2 and s['duel']['cuts']==(4 if tactical else 3),s
  target.with_suffix('.json').write_text(json.dumps({'t':s['t'],'impact':s['impact'],'state':s['duel'],'rival':s['rival'],'energy':s['energy'],'speed':s['velocity']}))
  target.write_bytes(base64.b64decode(data.split(',')[1]))
  if i%10==0 or i==indices[-1]:print(i,round(time.monotonic()-start,2),flush=True)
 b.close()
