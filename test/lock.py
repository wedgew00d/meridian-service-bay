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
 p.goto(Path('motion.html').resolve().as_uri()+'?test=1&ai=0')
 run=p.evaluate;k=p.keyboard
 run('meridian.pilot.enter()')
 def step(t=0):return run('t=>pilotStep(t)',t)
 def scope():
  return run("""()=>{const a=document.getElementById('kiteScope'),r=a.getBoundingClientRect();
    return !a.hidden&&!a.classList.contains('edge')&&r.x>0&&r.right<=innerWidth&&r.top>0&&r.bottom<innerHeight}""")
 def snap(name):
  if os.getenv('SHOTS'):
   run('pilotRender()')
   p.screenshot(path='../shots/'+name+'.png')
 assert step()['focus']==0 and abs(step()['distance']-34)<.001 and scope()
 k.down('d');k.down('x')
 for i in range(54):
  s=step(.05);assert scope()
  assert s['focus']==0 and abs(s['distance']-34)<.02
 k.up('x');k.up('d')
 assert s['sustained'] and s['yaw']>5
 k.press('t');s=step()
 assert s['focus']==-1 and not scope()
 k.down('q');before=step()['yaw'];assert step(.7)['yaw']>before+1
 k.up('q');k.press('t')
 assert step(1.1)['focus']==0 and scope()
 for idx in [1,2,0]:
  k.press('y')
  a=step(1.2);assert a['focus']==idx and scope(),a
  assert p.locator('#kiteName').inner_text()=='KITE 0'+str(idx+1)
  if idx==1:snap('moving')
 k.press('f');assert step(.2)['view']==1 and step()['focus']==-1
 k.press('t');assert step(.9)['view']==0 and scope()
 k.press('r');k.down('w');k.down('x');s=step(1.25)
 assert 12.95<s['distance']<13.03 and scope(),s
 k.up('w');k.up('x')
 snap('near')
 print('Default orbit, release, look, switch, close approach and sight OK',flush=True)
 k.press('r')
 run("""()=>{const d=window.ds={id:'Wireless Controller (054c)',connected:true,index:0,mapping:'standard',
 axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
 Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[d]})}""")
 def press(key):
  run(f'ds.buttons[{key}].pressed=true')
  a=step(.09);assert a['focus']==step(.28)['focus']
  run(f'ds.buttons[{key}].pressed=false')
  step(.05)
  return a
 assert press(10)['focus']==1
 assert press(11)['focus']==-1
 assert press(10)['focus']==-1
 assert press(11)['focus']==1
 assert p.locator('#kiteLock kbd').text_content()=='R3'
 assert p.locator('#kiteCycle kbd').text_content()=='L3'
 for expected in (2,0,1):assert press(10)['focus']==expected
 run("ds.mapping='';ds.axes=[0,0,0,-1,-1,0]")
 assert press(11)['focus']==-1 and press(11)['focus']==1
 assert press(10)['focus']==2
 run("ds.mapping='standard';ds.axes=[0,0,0,0]")
 k.press('r')
 assert step(1)['gamepad']=='DS4' and scope()
 run('ds.axes[0]=1');step(.08);run('ds.axes[0]=0');step(.09)
 run('ds.axes[0]=1');assert step(.095)['canFloat']
 run('ds.buttons[5].pressed=true');assert step(.18)['arc']=='float'
 run('ds.buttons[5].pressed=false;ds.axes[0]=0')
 print('DS4 L3, R3 and floating step OK',flush=True)
 for w,h in [(1440,900),(1280,720),(1024,768),(844,390),(667,375),(568,320),(412,915),(390,844),(360,740),(320,568)]:
  p.set_viewport_size(dict(width=w,height=h))
  run("meridian.pilot.reset()")
  step(.33)
  assert scope(),(w,h,p.locator('#kiteScope').bounding_box())
  if w in (390,844):snap(str(w))
 k.press('r')
 p.tap('#kiteCycle');assert step(1.25)['focus']==1 and scope()
 p.tap('#kiteLock');assert step(.5)['focus']==-1
 p.tap('#kiteLock');assert step(.9)['focus']==1
 k.press('b');assert not step()['field'] and not p.locator('#kiteRack').is_visible()
 assert not errors,errors
 print('Ten aspect ratios, phone controls, lane return OK')
 b.close()
