"""Sample the real replay at 120 Hz; only retain frames requested for the edit."""
import base64,json,os,time
from pathlib import Path as P
from playwright.sync_api import sync_playwright
eclipse=os.getenv('ECLIPSE')=='1'
sky=os.getenv('SKYWAY')=='1'
rush=os.getenv('RUSH')=='1'
out=P(os.environ.get('OUT','../take1261' if sky else '../take125' if rush else '../take1241'))
out.mkdir(exist_ok=True)
fps=int(os.getenv('FPS','24'))
assert 120%fps==0
frames=list(range(0,(6840 if sky else 3300 if rush else 3960),120//fps))
cuts=[(0,2),(9.5,11.5),(14,15),(26.75,28.75),(34,35),(40.25,43.25),(54,57)] if sky else [(0,2.5),(3.75,6.25),(6.75,10.5),(12.75,14.5),(24,27.5)] if rush else [(0,3.5),(6,8.5),(13.5,16),(17,21),(26.5,33)]
if os.getenv('REEL')=='1':
 frames=[i for i in frames if any(a*120<=i<b*120 for a,b in cuts)]
if os.getenv('GALLERY')=='1':frames=[175,1345,1745,3310,4140,5025,6620] if sky else [0,130,215,655,1040,1645,3085] if rush else [0,210,825,1795,2340,3420,3870]
dawn=os.getenv('DAWN')=='1'
if dawn:
 import runpy
 frames=runpy.run_path('test/eclipse-film.py' if eclipse else 'test/wing-film.py' if os.getenv('MIXED')=='1' else 'test/yard-film.py' if os.getenv('YARD')=='1' else 'test/skyway-film.py')['frames']()
if os.getenv('COLLAPSE')=='1':frames=list(range(2190,2795,5))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 w,h=map(int,os.getenv('RES','768x432').split('x'))
 p=b.new_page(viewport={'width':w,'height':h})
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda m:errors.append(m.text[:800]) if m.type=='error' else None)
 p.set_default_timeout(120000)
 p.goto(P(os.getenv('APP','motion.html')).resolve().as_uri()+'?test=1&course='+('eclipse' if eclipse else ('skyway' if os.getenv('MIXED')=='1' else 'skyway&formation=classic') if sky else 'rush' if rush else 'mission')+('&breakup=classic' if os.getenv('BREAKUP')=='classic' else '')+('' if eclipse else '&entry=classic'))
 p.evaluate("""()=>{let q=document.querySelector('#quality');q.value='mid';q.onchange();meridian.pilot.enter()}""")
 # The waypoint is a DOM overlay. Include it in transit shots at its
 # live bearing and distance, keeping the rest of the reel unobstructed.
 if sky:
  p.add_style_tag(content='body *{visibility:hidden!important}#view,#skyGuide,#skyGuide *{visibility:visible!important}')
 start=time.monotonic()
 for n,i in enumerate(frames):
  if not int(os.getenv("FIRST","0"))<=i<int(os.getenv("STOP","8000")):continue
  target=out/f'mission{i:04d}.jpg'
  if target.exists() and target.with_suffix('.json').exists():continue
  data,s=p.evaluate("""t=>{pilotTake(t/120,'mission');let a=meridian.pilot.info();return [document.getElementById('view').toDataURL('image/jpeg',.975),{t:a.t,mission:a.mission,duel:a.duel,rival:a.rival}]}""",i)
  assert not errors,errors
  if i==frames[-1] and not eclipse and not os.getenv('GALLERY'):assert s['mission']['report']['win']
  if sky and not dawn and s['mission']['phase']=='transit' and s['mission']['group']==0:
   assert p.locator('#skyGuide').is_visible()
   p.screenshot(path=str(target),quality=97)
  else:target.write_bytes(base64.b64decode(data.split(',')[1]))
  target.with_suffix('.json').write_text(json.dumps(s))
  if n%12==0:print(i,round(time.monotonic()-start,2),s['mission']['phase'],flush=True)
 b.close()
