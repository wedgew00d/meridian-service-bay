"""Check all seven wipes with and without JavaScript. No WebGL or network."""
from pathlib import Path
import os, sys
from playwright.sync_api import sync_playwright
path=Path(sys.argv[1] if len(sys.argv)>1 else '../Meridian-v100-Compare.html').resolve()
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--disable-webgl'])
 for js in (True,False):
  context=browser.new_context(has_touch=True,java_script_enabled=js,offline=True)
  page=context.new_page()
  page.set_default_timeout(70000)
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(path.as_uri())
  for w,h in [(1240,768),(390,844),(340,640),(740,360)]:
   page.set_viewport_size({'width':w,'height':h})
   for i in range(7):
    page.locator(f'label[for="s{i}"]').tap()
    assert page.locator('figure img:visible').count()==2
    assert page.locator('figure figcaption:visible').count()==1
    assert page.evaluate('''Array.from(document.images).every(m=>m.complete&&m.naturalWidth>=960)''')
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    if i==0 and js:page.screenshot(path=f'../book-{w}.png')
   for x in [100,0,50]:
    page.locator(f'label[for="x{x}"]').tap()
    assert page.locator('#divider').is_visible()==(x==50)
   if js:
    rect=page.locator('figure').bounding_box()
    page.touchscreen.tap(rect['x']+.27*rect['width'],rect['y']+.5*rect['height'])
    assert abs(int(page.locator('figure').get_attribute('aria-valuenow'))-27)<=1
    page.locator('figure').press('ArrowRight')
    assert abs(int(page.locator('figure').get_attribute('aria-valuenow'))-29)<=1
   print('PASS seven comparisons',w,h,'scripts',js,flush=True)
  assert not errors,errors
  context.close()
 browser.close()
