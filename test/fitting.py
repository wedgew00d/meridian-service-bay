"""Switch the inspection rig in and out, keeping the original pilot and view."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os

with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':1120,'height':630},has_touch=True)
 p.set_default_timeout(90000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text[:500]) if m.type=='error' else None)
 p.route('https://**',lambda r:r.abort())
 run=p.evaluate
 k=p.keyboard
 p.goto(Path('motion.html').resolve().as_uri()+'?test=1&course=rival')
 run('meridian.pilot.enter()')
 def info():return run('meridian.pilot.info()')
 def step(dt):return run('dt=>pilotStep(dt)',dt)
 def visible():
  return run('''()=>[...document.querySelectorAll('#fit header button:not([hidden]), #fit footer button:not([hidden]), #fit input')].filter(e=>{
     const r=e.getBoundingClientRect();
     return r.left<0||r.right>innerWidth+.01||r.top<0||r.bottom>innerHeight+.01||
        !e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
  }).map(e=>e.id||e.textContent)''')
 assert info()['equipped'] and info()['ratio']==1.16 and info()['sculpt']
 assert info()['skin']==118 and info()['rig']=='AT-12 S'
 for w,h in [(1120,630),(844,390),(390,844),(320,568),(568,320)]:
  p.set_viewport_size({'width':w,'height':h})
  k.down('a');step(.23);k.up('a')
  before=info()
  if not p.locator('#pilotFit').is_visible():p.tap('#duelTools')
  p.tap('#pilotFit',timeout=12000)
  assert info()['fit']==0 and not visible(),(w,visible())
  p.tap('#fitHold')
  p.tap('#fitTarget')
  assert p.locator('#fitSheet').is_visible()
  p.tap('#fitCycle');assert info()['skin']==117
  k.press('k');assert info()['skin']==116
  k.press('k');assert info()['skin']==118
  p.mouse.move(w*.52,h*.52);p.mouse.down();p.mouse.move(w*.71,h*.52);p.mouse.up()
  assert run("parseFloat(document.querySelector('#fitSheet').style.getPropertyValue('--split'))>69")
  p.tap('#fitEnd')
  assert not p.locator('#fitSheet').is_visible() and info()['paused']
  if w==390:
   client=p.context.new_cdp_session(p)
   def pinch(event,xx):
    client.send('Input.dispatchTouchEvent',{'type':event,'touchPoints':[{'x':x,'y':345,'id':i} for i,x in enumerate(xx)]})
   pinch('touchStart',[142,245]);pinch('touchMove',[108,280]);pinch('touchEnd',[])
   assert .48<=info()['fitZoom']<.9,info()['fitZoom']
   p.tap('#fitHome');assert info()['fitZoom']==1
   client.detach()
  t=info()['t']
  k.press('k')
  assert info()['skin']==117 and info()['paused'] and info()['t']==t
  k.press('k');assert not info()['sculpt'] and info()['skin']==116
  p.tap('#fitSkin');assert info()['sculpt']
  k.press('v');assert p.locator('#fitShow').get_attribute('aria-pressed')=='false'
  p.tap('#fitShow')
  k.press('b');assert p.locator('#fitBody').get_attribute('aria-pressed')=='true'
  k.press('b')
  for i in (1,2,3,4,5,6,7,0):
   p.tap(f'#fitModes [data-id="{i}"]')
   assert info()['fit']==i and not visible(),(w,i,visible())
   run('''()=>{let s=document.querySelector('#fitSeek');s.value=560;s.dispatchEvent(new Event('input'))}''')
   assert info()['paused']
   u=info()['t']; k.press('k')
   assert info()['t']==u and info()['skin']==117
   if i==6:
    h0=info()['height']
    p.tap('#fitJump');assert not info()['verticalPose'] and h0==info()['height']
    k.press('j');assert info()['verticalPose'] and h0==info()['height']
   k.press('k');assert info()['skin']==116 and not info()['sculpt']
   k.press('k')
   run('''()=>{let s=document.querySelector('#fitSeek');s.value=100;s.dispatchEvent(new Event('input'))}''')
   assert info()['t']<u
  p.tap('#fitBack')
  now=info()
  for n in ('fit','t','x','z','height','velocity','focus','energy','paused','equipped','shots','ratio','sculpt','skin','rig'):
   assert before[n]==now[n],(w,n,before[n],now[n])
  assert step(.05)['t']>before['t']
  print(w,h,'8 sections, controls, pause + seek, return to flight OK',flush=True)
 k.press('1');prev=step(2.75);assert prev['demo']
 k.press('3');k.press('5');assert info()['fit']==4
 k.press('Escape');assert info()['demo'] and info()['t']==prev['t']
 assert step(.05)['t']>prev['t']
 p.goto(Path('motion.html').resolve().as_uri()+'?test=1&skin=116&kit=0&legs=100')
 run('meridian.pilot.enter()')
 a=info();assert not a['sculpt'] and not a['equipped'] and a['ratio']==1
 # Real standalone entries, no test hook.
 p.set_viewport_size({'width':744,'height':418})
 for filename,start in [('motion',None),('fitting',0)]:
  p.goto(Path(filename+'.html').resolve().as_uri())
  p.wait_for_function("window.meridian?.pilot.info().active")
  assert info()['fit']==start and run("meridian.version")=='1.30.1'
  assert info()['skin']==118 and info()['rig']=='AT-12 S',filename
  if start is None:k.press('3')
  assert info()['fit']==0
  k.press('2')
  p.wait_for_function("meridian.pilot.info().t>0")
  assert info()['fit']==1
  k.press('Escape')
  assert info()['fit'] is None and info()['equipped']
  print(filename,'standalone boot + exit OK',flush=True)
 assert not errors,errors
 b.close()
