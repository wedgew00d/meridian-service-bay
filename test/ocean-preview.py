"""Ordinary (non-test) startup and static previews, including JS-disabled readers."""
import os,sys
from pathlib import Path as P
from playwright.sync_api import sync_playwright
front='--front' in sys.argv
city='--city' in sys.argv
url=P(os.getenv('APP','city-front.html' if front else 'metropolis.html' if city else 'ocean.html')).resolve().as_uri()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 for name in ('scriptless','no-webgl','live'):
  p=b.new_page(viewport={'width':788,'height':414},java_script_enabled=name!='scriptless')
  p.set_default_timeout(100000)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)[:320]))
  p.on('console',lambda m:errors.append(m.text[:520]) if m.type=='error' else None)
  p.route('https://**',lambda r:r.abort())
  if name=='no-webgl':p.add_init_script("HTMLCanvasElement.prototype.getContext=()=>null")
  p.goto(url)
  if name!='live':
   assert p.locator('#start').is_visible()
   assert ('CITY FRONT' if front else 'METROPOLIS' if city else 'OCEAN FRONT') in p.locator('#start header').inner_text()
   if name=='no-webgl':assert 'WebGL 2' in p.locator('#bootStatus').inner_text()
   for j in range(7,0,-1):
    p.locator(f'label[for="cut{j}"]').click()
    assert p.locator(f'#cut{j} + label + figure img').evaluate('x=>x.naturalWidth')==640
    assert p.locator(f'#cut{j} + label + figure').is_visible()
  else:
   p.wait_for_function("window.meridian&&meridian.pilot.info().active&&document.querySelector('#start').hidden")
   assert p.evaluate("meridian.pilot.info().front" if front else "meridian.pilot.info().city" if city else "meridian.pilot.info().ocean")
   p.locator('#sail').click()
   p.keyboard.down('w');p.keyboard.down('x')
   p.wait_for_function("meridian.pilot.info().cruise&&meridian.pilot.info().velocity>26")
   p.keyboard.up('w');p.keyboard.up('x')
   print('Interactive cruise speed',p.evaluate('meridian.pilot.info().velocity'),flush=True)
  assert not errors,errors
  print(name,'OK',flush=True);p.close()
 if len(sys.argv)>1 and not (city or front):
  for scripts in [True,False]:
   p=b.new_page(java_script_enabled=scripts)
   p.goto(P(sys.argv[1]).resolve().as_uri())
   for w,h in [(1440,900),(844,390),(390,844),(568,320),(320,568)]:
    p.set_viewport_size({'width':w,'height':h})
    for i in range(1,10):
     p.locator('label[for="v%d"]'%i).click()
     assert p.locator('figure:visible').count()==1
     if i!=9:assert p.locator('figure:visible img').evaluate('x=>x.naturalWidth')>=1431
     overflow=p.evaluate('document.documentElement.scrollWidth-innerWidth')
     assert overflow<=1,(w,h,i,overflow)
   if scripts:print('Review movie',p.evaluate('document.querySelector("video").duration'))
   print('Review','JS' if scripts else 'No JS','OK',flush=True);p.close()
 b.close()
