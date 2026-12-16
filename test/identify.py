from pathlib import Path
from playwright.sync_api import sync_playwright
import os,base64
out=Path(os.getenv('OUT','../intel129'))
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 w,h=map(int,os.getenv('RES','1280x720').split('x'))
 p=b.new_page(viewport={'width':w,'height':h},has_touch=True);p.set_default_timeout(65000)
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda m:errors.append(m.text[:460]) if m.type=='error' else None)
 js=p.evaluate;p.goto(Path('motion.html').resolve().as_uri()+'?test=1&course=skyway')
 js("""()=>{let q=document.querySelector('#quality');q.value='hi';q.onchange();meridian.pilot.enter()}""")
 def see(tag,t=0):
  v,a=js("""t=>{const a=pilotStep(t);pilotRender();return [document.querySelector('#view').toDataURL('image/jpeg',.977),a]}""",t)
  assert a['t']==0 and a['mission']['phase']=='brief' and a['mission']['formation']['destroyed']==0
  assert not errors,errors
  (out/(tag+'.jpg')).write_bytes(base64.b64decode(v.split(',')[1]))
  print(tag,a['mission']['live'],flush=True)
 def snap(tag):
  p.wait_for_timeout(520)
  p.screenshot(path=str(out/(tag+'.jpg')),quality=94)
 p.tap('#inspectWing');see('ward-close')
 assert p.locator('#intelCard').is_visible()
 snap('view')
 see('ward-open',1.47)
 for i,n in enumerate(['swift','iris','kite'],1):
  p.tap('#wingFile'+str(i))
  assert p.locator('#intelName').inner_text()==n.upper()
  see(n)
 p.keyboard.press('ArrowRight');assert p.inner_text('#intelName')=='WARDEN'
 p.mouse.move(w*.68,h*.34);p.mouse.down();p.mouse.move(w*.82,h*.41,steps=5);p.mouse.up()
 see('turn')
 p.keyboard.press('Escape')
 assert p.locator('#sortieBrief').is_visible()
 for wi,hi in [(390,844),(667,375),(320,568)]:
  p.set_viewport_size(dict(width=wi,height=hi))
  js('()=>{pilotStep(.01);pilotRender()}')
  snap('brief'+str(wi));p.tap('#inspectWing');see('ship'+str(wi),1.5);snap('file'+str(wi))
  p.tap('#inspectWing')
 print(errors,flush=True)
 b.close()
