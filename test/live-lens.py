"""Real animation loop, frozen frame and keyboard navigation, without test hooks."""
import os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 page=b.new_page(viewport={'width':768,'height':432})
 page.set_default_timeout(150000)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
 page.goto(Path(sys.argv[1] if len(sys.argv)>1 else 'index.html').resolve().as_uri())
 page.wait_for_function('meridian.stats().clock>0')
 state=lambda:page.evaluate('meridian.stats()')
 def press(k):
  page.keyboard.press(k)
  # The FPS window resets while paused. Wait for presentation directly.
  page.evaluate('new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok())))')
  print('key',k,state()['pair'],flush=True)
 press('Space')
 assert state()['paused']
 press('.')
 before=state()
 print('new camera',before['view']+1,before['clock'],flush=True)
 assert before['view']==25
 press('Enter')
 assert state()['pair']
 page.screenshot(path='../live-pair.png')
 press('n')
 assert '旧階調' in page.locator('#pairToggle').inner_text()
 press('Enter')
 after=state()
 for prop in ['view','clock','focus','position','mode','paused']:
  assert before[prop]==after[prop]
 press('g')
 assert page.locator('#filmSection').is_visible()
 page.screenshot(path='../live-help.png')
 assert not errors,errors
 b.close()
 print('PASS live controls and comparison return')
