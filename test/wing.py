"""Mixed flight. Offline WebGL 2, virtual DS4, keyboard and mobile tap."""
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
 p.goto(Path(os.getenv('APP','motion.html')).resolve().as_uri()+'?test=1&openExternalBrowser=1&course=skyway')
 js('meridian.pilot.enter()')
 def step(t=0):return js('t=>pilotStep(t)',t)
 assert step()['mission']['formation']['roles'].count('WARDEN')==1
 p.keyboard.press('f');assert p.locator('#intelCard').is_visible()
 p.keyboard.press('ArrowRight');assert p.inner_text('#intelName')=='SWIFT'
 p.keyboard.press('Escape');assert p.locator('#sortieBrief').is_visible()
 js(mock)
 def pad(buttons):
  state=js('args=>input(args)',[buttons,[0,0,0,0],.03])
  assert state['gamepad']=='DS4'
  return state
 pad([]);pad([2]);pad([]);assert p.locator('#intelCard').is_visible()
 name=p.inner_text('#intelName')
 pad([5]);pad([]);assert p.inner_text('#intelName')!=name
 pad([4]);pad([]);assert p.inner_text('#intelName')==name
 pad([2]);pad([]);assert p.locator('#sortieBrief').is_visible()
 p.tap('#sortieWatch')
 elapsed=0
 for t,phase in [(1,'sweep'),(3.4,'sweep'),(9.8,'transit'),(15.3,'reinforce'),(27.25,'reinforce'),(34.3,'reinforce'),(42.1,'alarm'),(45,'boss'),(60,'clear')]:
  a=step(t-elapsed);elapsed=t
  m=a['mission'];f=m['formation']
  js('pilotRender()')
  print(t,m['phase'],m['live'],f['destroyed'],f['overloads'],js('window.links'),flush=True)
  assert m['phase']==phase and not errors,(m['phase'],errors)
  if t==1:
   assert f['cue']=='fan'
   assert p.locator('#kiteName').is_visible() and p.inner_text('#kiteName')=='CORE ×2'
  if t==3.4:assert f['overloads']>0 and m['structures']['rams']>0
  if t==15.3:assert m['pierced']>0
  if t==27.25:
   assert m['live']==48 and f['roles'].count('WARDEN')==2
   links=js('window.links')
  if t==34.3:assert f['overloads']>=4
  if t==45:assert links==js('window.links') and a['rival']
 assert m['report']['rank']=='S' and m['kills']==96 and f['destroyed']==4 and m['best']==48
 p.tap('#sortieAgain')
 a=step();m=a['mission'];f=m['formation']
 assert not a['demo'] and m['live']==24 and m['wrecks']==0 and f['overloads']==0 and f['destroyed']==0
 pad([]);assert pad([2])['attackHeld']
 assert not errors,errors
 b.close()
