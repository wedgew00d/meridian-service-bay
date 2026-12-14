"""Test equipment, lighting and material curtains and cross-check the previous renderer if present."""
from pathlib import Path
import os, base64, io
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright
def decode(encoded):
 return Image.open(io.BytesIO(base64.b64decode(encoded.split(',')[-1]))).convert('RGB')
def delta(a,b):
 d=ImageChops.difference(a,b)
 return sum(i%256*n for i,n in enumerate(d.histogram()))/(a.width*a.height*3)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 page=b.new_page(viewport={'width':720,'height':405})
 page.set_default_timeout(120000)
 errors=[]
 page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 page.on('pageerror',lambda e:errors.append(str(e)))
 def load(f):page.goto(Path(f).resolve().as_uri()+'?test=1')
 def read(expr,id='view'):
  return decode(page.evaluate(expr+'; document.getElementById("'+id+'").toDataURL()'))
 original=None
 if os.environ.get('BASELINE'):
  load(os.environ['BASELINE'])
  original=read('snap(0,0)')
 load('index.html')
 legacyAir=read('meridian.setStudy("volumeOn",0);meridian.setStudy("inkOn",0);meridian.service(false);meridian.floorFinish(false);meridian.cinema(false);meridian.air(false);snap(0,0)')
 if original is not None:
  print('v0.5.0 compatibility, MAE',delta(original,legacyAir),flush=True)
  assert delta(original,legacyAir)<.01
 page.evaluate('meridian.service(true);meridian.floorFinish(true);meridian.cinema(true);meridian.air(true)')
 stripped=read('meridian.equipment(0);snap(0,0)')

 full=read('meridian.equipment(7);snap(0,0)')
 state=lambda:page.evaluate('meridian.stats()')
 initial=state()
 left=read('document.getElementById("bayCompare").click()','baseline')
 print('Equipment curtain, MAE',delta(left,stripped))
 assert delta(left,stripped)<.01
 page.screenshot(path='../pair-equip.png')
 for k in ['pipes','access','rigging']:
  left,right=map(decode,page.evaluate('document.getElementById("pairToggle").click();["baseline","view"].map(x=>document.getElementById(x).toDataURL())'))
  print('Equipment left change and right stability',k,delta(left,full),delta(right,full))
  assert delta(left,full)>.01 and delta(right,full)<.01
 page.keyboard.press('k');assert initial==state()
 page.keyboard.press('u')
 page.keyboard.press('k');assert state()['pair']
 page.keyboard.press('Escape');assert state()['equipment']==0
 page.keyboard.press('u');assert state()['equipment']==7
 previous=read('meridian.lighting(false);snap(7,0)')
 used=read('meridian.lighting(true);snap(7,0)')
 old=read("meridian.treatment('legacy');snap(7,0)")
 clean=read("meridian.treatment('clean');snap(7,0)")
 assert min(delta(used,old),delta(used,clean))>.5
 page.evaluate("meridian.treatment('used')")
 state=lambda:page.evaluate("meridian.stats()")
 initial=state()
 left=read('document.getElementById("matCompare").click()','baseline')
 page.screenshot(path='../pair-old.png')
 assert state()['pair'] and state()['paused']
 print('v0.2.0 curtain, MAE',delta(left,old),flush=True)
 assert delta(left,old)<.01
 page.mouse.move(360,200);page.mouse.down();page.mouse.move(288,240);page.mouse.up()
 assert page.locator('#divider').evaluate('el=>el.style.left')=='40%'
 left=read('document.getElementById("pairToggle").click()','baseline')
 print('factory curtain, MAE',delta(left,clean),flush=True)
 assert delta(left,clean)<.01
 page.screenshot(path='../pair-clean.png')
 page.keyboard.press('z');assert initial==state()
 page.keyboard.press('g');page.locator('#matCompare').click()
 assert state()['pair']
 page.locator('#refEnd').click()
 assert initial==state()
 left=read('document.getElementById("lightCompare").click()','baseline')
 assert state()['pair'] and state()['paused']
 print('previous light curtain, MAE',delta(left,previous),flush=True)
 assert delta(left,previous)<.01
 page.screenshot(path='../pair-light.png')
 for k in ['bouncePower','reflectionPower','taskPower','shaftPower']:
  left,right=map(decode,page.evaluate('document.getElementById("pairToggle").click();["baseline","view"].map(x=>document.getElementById(x).toDataURL())'))
  print('left change and right stability',k,delta(left,used),delta(right,used))
  assert delta(left,used)>.001 and delta(right,used)<.01
 page.keyboard.press('j');assert initial==state()
 page.keyboard.press('l')
 dim=state()
 page.keyboard.press('j');assert state()['pair']
 page.keyboard.press('Escape');assert dim==state()
 assert not errors,errors
 print('PASS matched images, settings, divider, switching left, exact restore')
 b.close()
