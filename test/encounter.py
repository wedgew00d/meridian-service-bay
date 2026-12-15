"""Directly test the flight entry. Use the app's fixed-time API for input events."""
import os
from pathlib import Path as P
from playwright.sync_api import sync_playwright
mock=P('test/pulse.py').read_text().split('mock="""')[1].split('"""')[0]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':1120,'height':630},has_touch=True)
 p.set_default_timeout(120000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text[:390]) if m.type=='error' else None)
 p.route('https://**',lambda r:r.abort())
 url=P(os.getenv('APP','motion.html')).resolve().as_uri()
 p.goto(url+'?test=1&ai=0')
 run=p.evaluate
 run('meridian.pilot.enter()')
 def step(dt=0):return run('dt=>pilotStep(dt)',dt)
 k=p.keyboard;m=p.mouse
 a=step()
 assert a['skin']==118 and a['rig']=='AT-12 S' and a['arena']['units'][0]['hp']==72
 # Use mouse and real keyboard timing to charge at 34 m and close in.
 m.move(792,314);m.down();step(1.32);k.down('w');k.down('x')
 a=step(.415);assert a['attackKind']=='pulse' and a['near']==0 and a['charge']==1,a
 assert p.locator('#cutCue').inner_text()=='離して斬る'
 assert p.locator('#pulseHit').inner_text()=='BREAK'
 m.up();k.up('x');k.up('w')
 a=step(.33);assert a['chargedCuts']==a['cutHits']==a['arena']['kills']==1,a
 assert a['focus']==-1 and p.locator('#blip0').is_hidden() and p.locator('#pick0').is_hidden()
 step(.08);assert p.locator('#killNote').is_visible()
 k.press('c');still=step()
 assert step(1)['arena']==still['arena']
 k.press('c');a=step(1.0)
 assert a['focus']>0 and a['arena']['units'][0]['state']=='out'
 k.press('y');assert step()['focus']>0
 # Allow a full automatic rebuild. The other two were never hit.
 a=step(5.7);u=a['arena']['units'][0]
 assert u['life']==1 and u['hp']==72 and a['arena']['kills']==1 and not p.locator('#blip0').is_hidden()
 print('Mouse + keyboard / hit, pause, acquisition, radar, respawn OK',flush=True)
 for w,h in [(1120,630),(844,390),(390,844),(320,568),(568,320)]:
  p.set_viewport_size({'width':w,'height':h})
  p.select_option('#pilotCourse','field')
  assert p.locator('#pilotCourse').is_visible()
  assert p.locator('#integrity').is_visible()
  p.tap('#pilotDemo')
  if step()['reel']!='break':k.press('4')
  a=step(1.6)
  assert a['arena']['breaks']==1 and a['demo'] and a['focus']==0
  assert step(.62)['arena']['kills']==1
  a=step(.64)
  assert a['arena']['units'][0]['state']=='out'
  if w in (1120,390):run('pilotRender()')
  p.tap('#pilotReel');a=step(2.32)
  assert a['reel']=='burn' and a['arena']['kills']==1 and a['beamSlide'] and a['beamHits']==1,a
  p.tap('#pilotDemo');assert not step()['demo']
  p.select_option('#pilotCourse','training')
  assert not step()['arena'] and p.locator('#integrity').is_hidden()
  k.press('r');assert not step()['arena']
  p.select_option('#pilotCourse','replay')
  assert step()['reel']=='break'
  p.tap('#pilotDemo')
  print(w,h,'tap / both tapes + takeover / training OK',flush=True)
 p.set_viewport_size({'width':960,'height':540})
 run(mock)
 def pad(t,buttons=(),y=0):return run('x=>input(x)',[buttons,[0,y,0,0],t])
 k.press('r');pad(.2);pad(1.32,[2]);a=pad(.417,[2,7],-1)
 assert a['charge']==1 and a['near']==0 and a['attackKind']=='pulse',a
 a=pad(.34)
 assert a['chargedCuts']==1 and a['arena']['kills']==1,a
 pad(.02,[11]);a=pad(1.1)
 assert a['focus']!=0
 print('DS4 standard Gamepad mock / held Square + R2, charged cut, R3 OK',flush=True)
 assert not errors,errors
 b.close()
