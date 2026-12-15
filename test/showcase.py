"""High-resolution stills for the live equipment viewer and flight deck."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,base64
out=Path(os.getenv('OUT','../hero117'));out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 w,h=map(int,os.getenv('RES','1440x810').split('x'))
 p=b.new_page(viewport={'width':w,'height':h});p.set_default_timeout(240000)
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda m:errors.append(m.text[:800]) if m.type=='error' else None)
 p.goto(Path('motion.html').resolve().as_uri()+'?test=1')
 p.evaluate("""()=>{let q=document.querySelector('#quality');q.value='mid';q.onchange();meridian.pilot.enter()}""")
 for name,index,tick,yaw,zoom in [
  ('hero',0,0,-.022,.972),('old',0,0,-.022,.972),('front',0,0,.411,.977),
  ('rear',0,0,-2.422,1.036),('gun',1,186,0,1),('cut',2,275,0,1),('hip',3,227,0,1),('bay',4,57,0,1),('wings',5,55,0,1),('beam',1,233,0,1)]:
  if name in ['old','front']:p.keyboard.press('k')
  if (out/(name+'.jpg')).exists():continue
  a=p.evaluate("""a=>{fitTake(...a);return document.getElementById('view').toDataURL('image/jpeg',.985)}""",[index,tick,yaw,zoom])
  assert not errors,errors
  (out/(name+'.jpg')).write_bytes(base64.b64decode(a.split(',')[1]));print(name,flush=True)
 b.close()
