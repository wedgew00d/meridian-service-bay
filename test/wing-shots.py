import os,base64,sys
from pathlib import Path as P
from playwright.sync_api import sync_playwright
out=P(os.getenv('OUT','../shots129'));out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 w,h=map(int,os.getenv('RES','1280x720').split('x'))
 p=b.new_page(viewport={'width':w,'height':h})
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda m:errors.append(m.text[:720]) if m.type=='error' else None)
 p.set_default_timeout(120000);js=p.evaluate
 p.goto(P(os.getenv('APP','motion.html')).resolve().as_uri()+'?test=1&course=skyway'+os.getenv('OPTS',''))
 js("""()=>{let q=document.querySelector('#quality');q.value='hi';q.onchange();meridian.pilot.enter()}""")
 if os.environ.get('MENU'):
  js("pilotStep(.02);pilotRender()");p.wait_for_timeout(650);p.screenshot(path=str(out/'menu.jpg'),quality=92)
 for i in sys.argv[1:]:
  data,a=js("""t=>{pilotTake(t,'mission');let a=meridian.pilot.info();return [document.getElementById('view').toDataURL('image/jpeg',.975),a.mission]}""",float(i))
  (out/(i+'.jpg')).write_bytes(base64.b64decode(data.split(',')[1]))
  print(i,a['kills'],a['phase'],a['formation']['cue'] if a.get('formation') and 'cue' in a['formation'] else '',flush=True)
  if os.getenv('HUD') and float(i)<2:p.screenshot(path=str(out/(i+'-hud.jpg')),quality=95)
  assert not errors,errors
 b.close()
