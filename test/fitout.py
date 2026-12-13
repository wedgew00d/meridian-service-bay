"""Check the final fittings on both lift stations, visibility toggles and every viewpoint."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 page=b.new_page(viewport={'width':384,'height':216})
 errors=[]
 page.on('pageerror',lambda ex:errors.append(str(ex)))
 page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 page.goto(Path('index.html').resolve().as_uri()+'?test=1')
 groups=page.evaluate('fixtureInfo()')
 assert any(m['name']=='works:cable anchors' for m in groups[2])
 print('Final geometry',[sum(o['triangles'] for o in l) for l in groups],flush=True)
 assert page.evaluate('hoseTest().maxError')<.00001
 for i in range(28):
  state=page.evaluate('i=>snap(i,i>16?0:i%3)',i)
  assert state['equipment']==7 and state['view']==i and state['triangles']>180000
 page.keyboard.press('k')
 assert page.evaluate('meridian.stats().pair')
 page.keyboard.press('n')
 page.keyboard.press('Escape')
 assert page.evaluate('meridian.stats().equipment')==7
 page.keyboard.press('r')
 page.keyboard.press('0')
 page.keyboard.down('w')
 assert page.evaluate('traverseSteps(.06,41).position[1]')>3.78
 page.keyboard.up('w')
 page.keyboard.down('s')
 assert page.evaluate('traverseSteps(.06,33).position[1]')==1.62
 page.keyboard.up('s')
 assert not errors,errors
 print('PASS fixtures, views, equipment comparison, stairs and hose sweep')
 b.close()
