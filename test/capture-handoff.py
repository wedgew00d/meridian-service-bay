"""A/B capture of the same real inputs. Pass an offline motion.html and output directory."""
from pathlib import Path
import os, sys, base64, json
from playwright.sync_api import sync_playwright

app=Path(sys.argv[1]).resolve()
out=Path(sys.argv[2])
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':640,'height':360})
 p.set_default_timeout(100000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text[:420]) if m.type=='error' else None)
 p.goto(app.as_uri()+'?test=1&course=mission')
 js=p.evaluate
 js("""()=>{const q=document.getElementById('quality');q.value='mid';q.onchange();meridian.pilot.enter()}""")
 p.keyboard.press('Enter')
 p.mouse.move(330,140);p.mouse.down()
 prev=0
 frames=[]
 # t=1712 at 120 Hz is the ninth KITE kill. Boost to the right immediately.
 # Keep 120 Hz around acquisition for a true quarter-speed replay.
 ticks=sorted(set(range(1640,2168,4))|set(range(1988,2108)))
 for frame,t in enumerate(ticks):
  s=js("n=>pilotStep(n/120)",t-prev);prev=t
  if t in (1640,1712,2060):
   print(t,s['t'],s['mission'],s['yaw'],flush=True)
  if t==1712:
   assert s['mission']['phase']=='alarm' and abs(s['mission']['entry']-t/120)<1e-6
   p.keyboard.down('d');p.keyboard.down('x')
  if t==2060: assert s['mission']['phase']=='boss'
  frames.append([t,s['mission']['phase'],s['focus'],s['x'],s['z'],s['height'],s['yaw'],s['velocity'],s['mission']['kills']])
  target=out/(f'{(t-1640)//4:03d}.jpg' if t%4==0 else f't{t}.jpg')
  if target.exists(): continue
  raw=js("""()=>{pilotRender();return document.getElementById('view').toDataURL('image/jpeg',.968)}""")
  target.write_bytes(base64.b64decode(raw.split(',')[1]))
  if frame%24==0: print('frame',frame,flush=True)
  assert not errors, errors
 (out/'frames.json').write_text(json.dumps(frames))
 b.close()
