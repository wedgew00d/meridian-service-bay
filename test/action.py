"""Action replay, lock cue, in-place comparison and keyboard/touch takeover."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 p=b.new_page(viewport=dict(width=1120,height=630),has_touch=True)
 p.set_default_timeout(120000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text[:200]) if m.type=='error' else None)
 p.goto(Path(os.getenv('APP','motion.html')).resolve().as_uri()+'?test=1&ai=0&demo=action')
 run=p.evaluate
 run('meridian.pilot.enter()')
 k=p.keyboard
 def step(t=0):return run('dt=>pilotStep(dt)',t)
 def cue():return p.locator('#cutCue').text_content()
 def snap(name):
  if os.getenv('SHOTS'):
   run('pilotRender()')
   p.screenshot(path='../shots/'+name+'.png')
 for w,h in [(1120,630),(844,390),(390,844),(320,568)]:
  p.set_viewport_size(dict(width=w,height=h))
  if w>1000:k.press('i')
  else:p.tap('#pilotDemo')
  a=step(.49);assert a['demo'] and a['focus']==-1 and a['fullMotion'] and not cue()
  snap('free'+str(w))
  a=step(1.13)
  assert a['focus']==0 and a['state']=='quick' and a['height']>4 and a['velocity']>45,a
  k.press('c');p.tap('#pilotPose');prev=step(.26)
  assert prev['paused'] and not prev['fullMotion'] and prev['demo']
  for key in ['t','x','z','height','velocity','energy','distance','charge']:assert prev[key]==a[key],key
  k.press('k');assert step()['fullMotion'] and step()['paused']
  k.press('c');a=step(1.025)
  assert a['cutHits']==2 and a['cutStage']==3 and cue()=='3 / 3',a
  snap('overhead'+str(w))
  a=step(1.4)
  assert a['charge']==1 and a['cutHits']==3 and cue()=='離して斬る',a
  k.press('c');k.press('k');k.press('k');assert step()['charge']==1
  k.press('c')
  a=step(.43)
  assert a['cutHits']==4 and a['chargedCuts']==1 and a['cancels']==0 and a['heavyCut'],a
  snap('charged'+str(w))
  # Switch the demo from the touch rack. Preserve the timing and the
  # simulated trajectory through a paused switch during a reversal.
  assert p.locator('#pilotReel').is_visible() and not p.locator('#pilotRate').is_visible()
  p.tap('#pilotReel');a=step(.48)
  assert a['reel']=='inertia' and a['demo'] and a['state']=='brake',a
  a=step(1.68);assert a['steps']==2 and a['height']>2,a
  k.press('c');k.press('k');other=step()
  for key in ['t','x','z','height','velocity','energy','distance']:assert other[key]==a[key]
  k.press('k');k.press('c')
  a=step(2.38);assert a['landings']==2,a
  k.press('1');assert step(.12)['reel']=='action'
  if w>1000:k.press('a')
  else:p.tap('#pilotDemo')
  assert not step()['demo']
  k.press('r')
 k.down('w');p.mouse.move(147,240);p.mouse.down();s=step(1.35)
 assert s['near']==0 and not s['swings'] and cue()=='再入力で格闘',s
 s=step(.2);assert cue()=='離して斬る' and s['charge']==1
 p.mouse.up();k.up('w');s=step(.38)
 assert s['chargedCuts']==1 and s['cutHits']==1,s
 assert not errors,errors
 print('Rear guard, airtime, paused pose comparison, four live hits, charge on release and manual takeover passed at four sizes.')
 b.close()
