"""Default replay, comparisons and hands-on input on the standalone flight deck."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),
  args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':1120,'height':630},has_touch=True)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text[:300]) if m.type=='error' else None)
 p.set_default_timeout(120000)
 url=Path(os.getenv('APP','motion.html')).resolve().as_uri()
 p.goto(url+'?test=1&ai=0&demo=fan')
 run=p.evaluate
 run('meridian.pilot.enter()')
 def step(dt=0):return run('dt=>pilotStep(dt)',dt)
 def snap(label):
  if os.getenv('SHOTS'):
   run('pilotRender()')
   p.screenshot(path='../shots/'+label+'.png')
 def label():return p.locator('#pilotFire').get_attribute('data-link')
 k=p.keyboard
 assert step()['fullMotion'] and not step()['demo']
 k.press('i');a=step(.7)
 assert a['demo'] and a['focus']==2 and a['auxShots']==6 and label()=='fan',a
 snap('fan')
 k.press('k');b0=step(.7)
 assert not b0['fullMotion'] and b0['demo']
 for key in ['height','velocity','distance','auxShots','shots','charge']:assert a[key]==b0[key],key
 p.tap('#pilotPose');s=step(2.28)
 assert s['fullMotion'] and s['fanHits']==6 and s['beamHits']==1 and s['echoHits']==0 and label()=='echo',s
 snap('echo')
 s=step(.85)
 assert s['echoHits']==4 and s['auxHits']==10 and s['shots']==s['hits']==23,s
 p.tap('#pilotDemo');s=step(.1);assert not s['demo']
 k.press('r');k.press('y');k.press('y');s=step(.42)
 assert s['focus']==2 and s['distance']>=72
 p.mouse.move(890,365);p.mouse.down();s=step(.64)
 assert s['attackHeld'] and s['auxShots']==6 and label()=='fan'
 step(.9);p.mouse.up();s=step(1.5)
 # In the live drill the third echo finishes the target. The final
 # trail runs out without registering another hit against the wreck.
 assert s['echoHits']==3 and s['fanHits']==6 and s['beamHits']==1,s
 assert s['arena']['kills']==1 and s['arena']['units'][2]['hp']==0 and s['auxShots']==10
 p.select_option('#pilotCourse','training')
 assert not step()['arena']
 k.press('r');k.press('y');k.press('y');s=step(.42)
 assert s['focus']==2 and s['distance']>=72
 p.mouse.move(890,365);p.mouse.down();s=step(.64)
 assert s['attackHeld'] and s['auxShots']==6 and label()=='fan'
 step(.9);p.mouse.up();s=step(1.5)
 assert s['echoHits']==4 and s['fanHits']==6 and s['beamHits']==1,s
 for w,h in [(844,390),(390,844),(320,568)]:
  p.set_viewport_size(dict(width=w,height=h))
  p.tap('#pilotDemo');s=step(.7)
  assert s['demo'] and s['auxKind']=='fan'
  snap('demo-'+str(w))
  p.tap('#pilotPose');s=step(.70);assert not s['fullMotion'] and s['demo']
  p.tap('#pilotPose');s=step(3.2)
  assert s['fullMotion'] and s['fanHits']==6 and s['echoHits']==4
  p.tap('#pilotDemo');assert not step()['demo']
 assert not errors,errors
 print('New/old pose, touch replay takeover, default 6+4 hits, manual mouse charge and KITE 03 OK')
 b.close()
