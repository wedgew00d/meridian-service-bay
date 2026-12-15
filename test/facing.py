"""Check heading, camera independence and the comparison control on the standalone deck."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os, math
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':1280,'height':720},has_touch=True)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda msg:errors.append(msg.text[:250]) if msg.type=='error' else None)
 p.set_default_timeout(180000)
 p.goto(Path(os.getenv('APP','motion.html')).resolve().as_uri()+'?test=1')
 run=p.evaluate;k=p.keyboard
 run('meridian.pilot.enter()')
 def step(t=0):return run('t=>pilotStep(t)',t)
 def angle(s):return math.degrees(math.remainder(s['bodyYaw']-s['yaw'],2*math.pi))
 def shot(name):
  if os.getenv('SHOTS'):
   run('pilotRender()');p.screenshot(path='../shots/'+name+'.png')
 assert step()['ratio']==1.16
 k.press('l');assert step()['ratio']==1
 k.press('l')
 assert step()['ratio']==1.16
 for key,want in [('a',90),('d',-90),('s',180)]:
  k.press('r');k.down(key);k.down('x');s=step(.41)
  assert abs(math.remainder(angle(s)-want,360))<1 and s['focus']==0 and s['facing']=='auto',s
  assert not p.locator('#kiteScope.edge').count()
  shot('boost-'+key)
  k.press('n');s=step(.42)
  assert s['facing']=='guard' and abs(angle(s))<1
  k.up('x');k.up(key)
  p.tap('#pilotFacing');assert step(.05)['facing']=='fixed'
  k.press('n');assert step(.04)['facing']=='auto'
 k.press('r');k.press('t')
 k.down('d');k.press('z');s=step(.22);assert abs(angle(s))<.1
 s=step(.36);assert s['autoJet'] and abs(angle(s)+90)<.3
 k.press('t');s=step(.39);assert s['focus']==0 and abs(angle(s))<1
 k.up('d');k.press('r')
 print('Keyboard and touch modes, free step to boost, reacquisition OK',flush=True)
 run("""()=>{const d=window.ds={id:'Wireless Controller (054c)',connected:true,index:0,mapping:'standard',
 axes:[0,1,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
 d.buttons[7].pressed=true;Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[d]})}""")
 s=step(.38);assert abs(abs(angle(s))-180)<1,s
 run('ds.axes[1]=0;ds.axes[0]=-1');s=step(.66)
 assert abs(angle(s)-90)<1 and s['gamepad']=='DS4'
 run('ds.buttons[7].pressed=false;ds.axes[0]=0');step(1)
 for w,h in [(1280,720),(1024,768),(844,390),(667,375),(568,320),(390,844),(320,568)]:
  p.set_viewport_size(dict(width=w,height=h))
  k.press('r');step(.2)
  rack=p.locator('#kiteRack').bounding_box()
  assert rack and rack['x']+rack['width']<=w and rack['y']+rack['height']<=h,(w,h,rack)
  radar=p.locator('#courseBox').bounding_box()
  assert radar['x']>=rack['x']+rack['width'] or radar['y']+radar['height']<=rack['y'],(w,h,rack,radar)
  for control in ('pilotAir','pilotAux','pilotPose','pilotDemo'):
   visible=p.locator('#'+control)
   assert visible.is_visible()
   prev=visible.get_attribute('aria-pressed')
   p.tap('#'+control);step(.01)
   assert visible.get_attribute('aria-pressed')!=prev
   p.tap('#'+control);step(.01)
   assert visible.get_attribute('aria-pressed')==prev
  if w in (390,844):shot('facing-'+str(w))
 k.press('b');assert not step()['field'] and not p.locator('#pilotFacing').is_visible()
 assert not errors,errors
 print('Virtual DS4 R2 rear and left, 7 viewport widths, lane OK')
 b.close()
