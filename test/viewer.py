"""Test the offline still comparison without WebGL, including the narrow layout."""
from pathlib import Path
import sys,os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv("CHROME","/tmp/chromium"),args=['--no-sandbox','--disable-webgl'])
 url=Path(sys.argv[1] if len(sys.argv)>1 else '../Meridian-v0110-Compare.html').resolve().as_uri()
 errors=[]
 for width,height in [(1080,690),(390,844),(680,360)]:
  a=b.new_page(viewport={'width':width,'height':height},has_touch=width<700)
  a.on('pageerror',lambda exc:errors.append(str(exc)))
  a.goto(url)
  assert a.locator('nav button').count()==7
  for n in range(7):
   btn=a.locator('nav button').nth(n)
   if width<700:btn.tap()
   else:btn.click()
   assert btn.get_attribute("aria-pressed")=='true'
   assert a.evaluate('''async()=>{for(const el of document.images)await el.decode();return Array.from(document.images).every(el=>el.naturalWidth===640&&el.naturalHeight===288)}''')
   assert a.evaluate("document.documentElement.scrollWidth<=innerWidth+1&&document.documentElement.scrollHeight<=innerHeight+2")
  for n in (0,100,50):
   a.locator(f'[data-x="{n}"]').click()
   assert a.locator('figure').get_attribute('aria-valuenow')==str(n)
  print('PASS still comparison',width,height,flush=True)
  a.close()
 assert not errors,errors
 b.close()
