"""Check the actual composite, including an old burst after an opposite input."""
import base64,io,os
from pathlib import Path
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':640,'height':360})
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
 p.goto(Path('motion.html').resolve().as_uri()+'?test=1&free=1')
 run=p.evaluate
 def snap(code='pilotRender()'):
  data=run('()=>{'+code+';return document.querySelector("#view").toDataURL()}')
  return Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGB')
 def compare():
  start=run('meridian.pilot.info()')
  yes=snap()
  p.keyboard.press('v');no=snap()
  p.keyboard.press('v');restored=snap()
  assert run('meridian.pilot.info()')==start
  assert not ImageChops.difference(yes,restored).getbbox()
  count=sum(ImageChops.difference(yes,no).convert('L').histogram()[6:])
  print('Smoke pixels',start['state'],start['trail'],count,flush=True)
  return count
 bay=snap('snap(0,0)')
 run('meridian.pilot.enter()')
 k=p.keyboard
 k.down('d');k.press('z')
 for _ in range(5):
  run('pilotStep(1/30)');snap()
 k.up('d');k.press('Space');run('pilotStep(.04)')
 before=run('meridian.pilot.info()')
 assert before['arc']=='float'
 original=snap()
 k.press('g');plain=snap()
 assert not run('meridian.pilot.info().motion')
 k.press('g');on=snap()
 assert run('meridian.pilot.info()')==before
 assert not ImageChops.difference(original,on).getbbox()
 assert ImageChops.difference(original,plain).getbbox()
 print('Float and wake A/B OK',flush=True)
 k.press('r')
 k.down('d');k.press('x');run('pilotStep(.31)');k.up('d')
 k.down('a');k.press('x');run('pilotStep(.31)');k.up('a')
 assert compare()>160
 run('pilotStep(3)')
 assert compare()==0
 # Confirm the restored camera and bay draw order after reparenting.
 run('meridian.pilot.exit(true)')
 assert not ImageChops.difference(bay,snap('snap(0,0)')).getbbox()
 run('meridian.pilot.enter(false)')
 k.down('d');k.press('x');run('pilotStep(.48)');k.press('Space');run('pilotStep(.38)');k.up('d')
 assert compare()>80
 assert not errors,errors
 b.close()
