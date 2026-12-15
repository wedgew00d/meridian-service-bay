"""Still frames of the three actual rigs in the same viewer, without UI or retouch."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,base64
out=Path(os.getenv('OUT','../hero118'));out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 w,h=map(int,os.getenv('RES','1440x810').split('x'))
 p=b.new_page(viewport={'width':w,'height':h});p.set_default_timeout(150000)
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda e:errors.append(e.text[:280]) if e.type=='error' else None)
 p.goto(Path('motion.html').resolve().as_uri()+'?test=1')
 p.evaluate("""()=>{let q=document.querySelector('#quality');q.value='mid';q.onchange();meridian.pilot.enter()}""")
 def take(name,i=0,t=0,yaw=0,zoom=.977,elev=0):
  dst=out/(name+'.jpg')
  if dst.exists() and name!='setup':return
  data=p.evaluate("""a=>{fitTake(...a);return document.getElementById('view').toDataURL('image/jpeg',.983)}""",[i,t,yaw,zoom,elev])
  assert not errors,errors
  dst.write_bytes(base64.b64decode(data.split(',')[1]));print(name,flush=True)
 k=p.keyboard
 if (out/'hero.jpg').exists():p.evaluate('fitTake(0,0)')
 take('hero',zoom=1.008)
 k.press('v')
 for n in (118,117,116):
  take('line'+str(n),zoom=.937)
  k.press('b');take('core'+str(n),zoom=.937);k.press('b')
  k.press('k')
 k.press('g');p.evaluate("pilotRender()");p.screenshot(path=out/'match.png')
 k.press('g');k.press('v')
 take('setup',zoom=1);p.screenshot(path=out/'ui.png')
 take('rear',yaw=-2.52,elev=.16,zoom=1.044)
 for a in [('relay',7,76),('jump',6,133),('gun',1,170),('cut',2,275),('wings',5,52),('beam',1,233)]:take(*a,zoom=1)
 b.close()
