"""Capture paired renders of a single frozen simulation, using the public controls."""
import os,base64
from pathlib import Path
from playwright.sync_api import sync_playwright

out=Path(os.getenv('OUT','media/city-front-1370'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':1440,'height':810})
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text[:500]) if m.type=='error' else None)
 p.set_default_timeout(120000)
 p.goto(Path('city-front.html').resolve().as_uri()+'?test=1')
 p.evaluate("()=>{let q=document.querySelector('#quality');q.value='mid';q.onchange();meridian.pilot.enter()}")
 p.click('#sail')
 def go(t=0):return p.evaluate('(t)=>pilotStep(t)',t)
 def render(name):
  s=go()
  assert s['front'] and s['paused'] and s['streetDetail'] and s['cruise']
  data=p.evaluate("()=>{pilotRender();return document.getElementById('view').toDataURL('image/webp',.96)}")
  assert data.startswith('data:image/webp;')
  (out/(name+'.webp')).write_bytes(base64.b64decode(data.split(',')[1]))
  return tuple(s[k] for k in ['x','height','z','t','velocity','energy','yaw'])
 def pair(name):
  p.keyboard.press('c')
  assert go()['deepTrees']
  frozen=render(name+'-new')
  p.keyboard.press(',')
  assert not go()['deepTrees']
  assert frozen==render(name+'-old')
  p.keyboard.press(',')
  p.keyboard.press('c')
  print(name,frozen[:4],flush=True)
 go(.2);pair('avenue')
 p.keyboard.down('d');go(.85);p.keyboard.up('d');go(.65);pair('grove')
 p.keyboard.down('Space');go(1.02);p.keyboard.up('Space')
 p.mouse.move(732,275);p.mouse.down(button='right')
 p.mouse.move(732,564);p.mouse.up(button='right')
 go(.17);pair('above')
 assert not errors,errors
 b.close()
