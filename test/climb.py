"""Check the camera in Chromium with real keyboard, touch and virtual DS4 inputs."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':960,'height':540},has_touch=True)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda e:errors.append(e.text[:270]) if e.type=='error' else None)
 p.set_default_timeout(180000)
 p.goto(Path('motion.html').resolve().as_uri()+'?test=1')
 run=p.evaluate;k=p.keyboard
 run('meridian.pilot.enter()')
 def step(t=0):return run('t=>pilotStep(t)',t)
 def observe(w,h,close):
  p.set_viewport_size({'width':w,'height':h})
  k.press('r')
  if close:
   k.down('w');k.down('x');step(1.25);k.up('w');k.up('x');step(.25)
  k.down('Space')
  for tick in range(21):
   s=step(.1)
   assert s['focus']==0 and (not close or s['distance']>12.95)
   assert run("""()=>{
    const scope=document.getElementById('kiteScope'),r=scope.getBoundingClientRect();
    return !scope.hidden&&!scope.classList.contains('edge')&&r.left>0&&r.right<=innerWidth&&r.top>0&&r.bottom<innerHeight;
   }"""),(w,h,close,tick,s['height'])
  assert s['height']==28 and s['vy']==0
  assert 'MAX' in p.locator('#verticalRate').inner_text()
  if os.getenv('SHOTS') and w in (390,960) and close:
   run('pilotRender()');p.screenshot(path=f'../shots/top{w}.png')
  k.up('Space');s=step(.55)
  assert s['vy']<0 and s['height']>19
  assert '↓' in p.locator('#verticalRate').inner_text()
  k.down('Space');s=step(.5);k.up('Space');assert s['vy']>0
  s=step(2.8);assert s['height']==0 and s['landings']==1 and not p.locator('#climbInfo').is_visible()
  print('Lock, HUD, rise, free fall, relight and landing OK',w,h,close,flush=True)
 for w,h in [(960,540),(390,844),(844,390),(320,568)]:
  for close in (False,True):observe(w,h,close)
 assert not errors,errors
 b.close()
