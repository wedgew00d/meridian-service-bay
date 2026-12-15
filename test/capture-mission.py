"""Sample the real replay at 120 Hz; only retain frames requested for the edit."""
import base64,json,os,time
from pathlib import Path as P
from playwright.sync_api import sync_playwright
out=P(os.environ.get('OUT','../take1241'))
out.mkdir(exist_ok=True)
fps=int(os.getenv('FPS','24'))
assert 120%fps==0
frames=list(range(0,33*120,120//fps))
if os.getenv('REEL')=='1':
 frames=[i for i in frames if any(a*120<=i<b*120 for a,b in [(0,3.5),(6,8.5),(13.5,16),(17,21),(26.5,33)])]
if os.getenv('GALLERY')=='1':frames=[0,210,825,1795,2340,3420,3870]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 w,h=map(int,os.getenv('RES','768x432').split('x'))
 p=b.new_page(viewport={'width':w,'height':h})
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda m:errors.append(m.text[:800]) if m.type=='error' else None)
 p.set_default_timeout(120000)
 p.goto(P('motion.html').resolve().as_uri()+'?test=1&course=mission')
 p.evaluate("""()=>{let q=document.querySelector('#quality');q.value='mid';q.onchange();meridian.pilot.enter()}""")
 start=time.monotonic()
 for n,i in enumerate(frames):
  if not int(os.getenv("FIRST","0"))<=i<int(os.getenv("STOP","4000")):continue
  target=out/f'mission{i:04d}.jpg'
  if target.exists() and target.with_suffix('.json').exists():continue
  data,s=p.evaluate("""t=>{pilotTake(t/120,'mission');let a=meridian.pilot.info();return [document.getElementById('view').toDataURL('image/jpeg',.975),{t:a.t,mission:a.mission,duel:a.duel,rival:a.rival}]}""",i)
  assert not errors,errors
  if i==frames[-1] and not os.getenv('GALLERY'):assert s['mission']['report']['win']
  target.write_bytes(base64.b64decode(data.split(',')[1]))
  target.with_suffix('.json').write_text(json.dumps(s))
  if n%12==0:print(i,round(time.monotonic()-start,2),s['mission']['phase'],flush=True)
 b.close()
