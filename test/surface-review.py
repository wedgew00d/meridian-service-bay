"""Check the comparison at multiple sizes, with and without scripting."""
import os, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
url=Path(sys.argv[1] if len(sys.argv)>1 else 'Meridian-Compare-v1320.html').resolve().as_uri()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for scripts in (True,False):
  p=b.new_page(java_script_enabled=scripts,viewport={'width':1280,'height':800},has_touch=True)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.goto(url)
  assert p.evaluate('Array.from(document.images).every(i=>i.naturalWidth>1200&&i.naturalHeight>650)')
  for w,h in [(1280,800),(1366,768),(1440,900),(390,844),(320,568),(844,390),(568,320)]:
   p.set_viewport_size({'width':w,'height':h})
   for key in [2,3,4,5,6,7,8,1]:
    p.tap('label[for=f%d]'%key)
    assert p.locator('figure:visible').count()==1
   for key in ['old','both','new']:
    p.tap('label[for='+key+']')
    assert p.locator('figure:visible .before').is_visible()==(key!='new')
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    if key=='both' and scripts:
     slider=p.locator('figure:visible .scrub')
     slider.fill('72')
     assert p.evaluate("getComputedStyle(document.querySelector('main')).getPropertyValue('--line').trim()")=='72%'
     slider.fill('31')
   if scripts:
    p.keyboard.down('Space')
    assert p.locator('figure:visible .before').is_visible()
    p.keyboard.up('Space')
    assert not p.locator('figure:visible .before').is_visible()
   if w>=1200:
    assert p.evaluate('document.documentElement.scrollHeight<=innerHeight')
   if scripts and os.getenv('SHOTS'):p.screenshot(path=os.environ['SHOTS']+'/compare'+str(w)+'.jpg')
  assert not errors,errors
  p.close()
  print('Comparison viewer',scripts,'OK')
 b.close()
