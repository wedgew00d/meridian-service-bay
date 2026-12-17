"""Match the same touch gesture in two CITY FRONT launches, destruction enabled / disabled."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url=Path(os.getenv('APP','city-front.html')).resolve().as_uri()
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),
    args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 trajectories=[]
 for active in [0,1]:
  p=browser.new_page(viewport={'width':844,'height':390},has_touch=True,is_mobile=True)
  p.set_default_timeout(120000)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('console',lambda m:errors.append(m.text[:500]) if m.type=='error' else None)
  p.goto(url+f'?test=1&course=breach&damage={active}&openExternalBrowser=1')
  p.evaluate('meridian.pilot.enter()')
  def advance(t):
   return p.evaluate('(t)=>pilotStep(t)',t)
  def photo(name):
   p.evaluate('pilotRender()')
   if os.getenv('SHOTS'):p.screenshot(path=os.getenv('SHOTS')+f'/{name}-{active}.jpg',quality=93)
  initial=advance(.25)
  assert initial['street']['breach'] and initial['street']['damage']==bool(active)
  photo('start')
  fire=p.locator('#pilotFire').bounding_box()
  assert fire and fire['width']>0
  c=p.context.new_cdp_session(p)
  c.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[dict(x=fire['x']+.5*fire['width'],y=fire['y']+.5*fire['height'])]))
  during=advance(1.75)
  c.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
  blast=advance(.5)
  assert during['shots']>=16 and blast['beams']==1
  assert blast['street']['falling']==active
  end=advance(3.5)
  assert end['street']['demolished']==active
  assert bool(end['street']['props'])==bool(active)
  photo('street')
  states=[(s['x'],s['z'],s['yaw'],s['t'],s['shots'],s['beams']) for s in [initial,during,blast,end]]
  trajectories.append(states)
  print('Touch attack / damage',active,during['shots'],end['street'],flush=True)
  assert not errors,errors
  p.close()
 assert trajectories[0]==trajectories[1]
 print('Matching input, timing and viewpoint OK')
 browser.close()
