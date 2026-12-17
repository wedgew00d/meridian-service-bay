"""ORRERY. Offline WebGL 2, virtual DS4, keyboard and mobile tap."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

mock=Path('test/pulse.py').read_text().split('mock="""')[1].split('"""')[0]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':844,'height':390},has_touch=True)
 p.set_default_timeout(120000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text[:440]) if m.type=='error' else None)
 p.route('https://**',lambda r:r.abort())
 p.add_init_script("""window.links=0;
 const gl=WebGL2RenderingContext.prototype, link=gl.linkProgram;
 gl.linkProgram=function(program){window.links++;return link.call(this,program)};""")
 js=p.evaluate
 p.goto(Path(os.getenv('APP','motion.html')).resolve().as_uri()+'?test=1&openExternalBrowser=1')
 js('meridian.pilot.enter()')
 def step(t=0):return js('t=>pilotStep(t)',t)
 out=Path(os.getenv('OUT','../inspect130'));out.mkdir(exist_ok=True)
 def show(name):
  js('pilotRender()');p.wait_for_timeout(425)
  p.screenshot(path=str(out/(name+'.jpg')),quality=92)
  assert not errors,errors
 def size(w,h):
  p.set_viewport_size(dict(width=w,height=h));step(.0001)
 def marker(index):
  return js("""id=>{const q=document.querySelector('#pick'+id);return [q.hidden,parseFloat(q.style.left),parseFloat(q.style.top)]}""",index)
 assert js('meridian.version')=='1.34.0'
 assert step()['mission']['titan']['parts']==[147,147,255]
 assert p.inner_text('#briefTitle')=='ECLIPSE'
 for w,h in [(1280,720),(390,844),(320,568),(667,375),(568,320)]:
  size(w,h);show('menu'+str(w))
  assert js('document.documentElement.scrollWidth<=innerWidth+1')
  assert step()['t']==0
  print('menu',w,h,flush=True)
 size(320,568)
 p.tap('#sortieSwap');assert step()['mission']['arrivalRange']==98
 show('menu03')
 assert js("Array.from(document.querySelectorAll('#sortieMenu footer button:not([hidden])')).every(b=>b.getBoundingClientRect().left>=0&&b.getBoundingClientRect().right<=innerWidth&&b.scrollWidth<=b.clientWidth+1)")
 size(1000,563)
 p.tap('#sortieSwap');assert step()['mission']['titan']
 p.keyboard.press('Enter')
 assert step(1.42)['focus']==0
 p.keyboard.press('y');assert step(.1)['focus']==1
 p.keyboard.press('y');assert step(.1)['focus']==0
 show('cycle')
 hidden,x,y=marker(1)
 print('marker',hidden,x,y,flush=True)
 assert not hidden
 p.touchscreen.tap(x,y);assert step(.12)['focus']==1
 p.mouse.move(460,210);p.mouse.down();a=step(1.87);p.mouse.up()
 print('attacking',a['mission']['titan'],flush=True)
 assert a['mission']['titan']['parts'][1]<147
 a=step(50);assert not a['mission']['report']['win']
 p.tap('#sortieBack');step();p.tap('#sortieWatch')
 prev=0
 for t in [2,5.1,6.9,7.85,9.25,12.03,15.6,18.8,20.91,24]:
  a=step(t-prev);prev=t;h=a['mission']['titan']
  print(t,h['state'],h['parts'],h['leaps'],js('window.links'),flush=True)
  if t==7.85:
   assert '衝撃波' in p.inner_text('#cueText')
  if t==9.25:assert h['broken']==1 and h['leaps']==1
  if t==12.03:assert h['broken']==2 and a['focus']==2
  if t in [2,6.9,7.85,12.03,20.91,24]:show(str(t))
  if t==2:links=js('window.links')
 assert a['mission']['report']['win'] and a['mission']['report']['rank']=='S'
 assert js("orreryPieces()")==[21,116]
 assert links==js('window.links')
 print('shader links',links,js('window.links'))
 js(mock)
 def pad(t,b):return js('args=>input(args)',[b,[0,0,0,0],t])
 pad(.02,[]);a=pad(.02,[0])
 assert a['mission']['titan']['broken']==0 and a['focus']==0
 assert js("orreryPieces()")==[0,0]
 pad(.05,[]);assert pad(.02,[10])['focus']==1
 pad(.08,[]);assert pad(.2,[2])['shots']>0
 assert not errors,errors
 b.close()
