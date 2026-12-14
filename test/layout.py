"""Check the responsive HUD, camera height, controls and horizontal clearance."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),
       args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 page=browser.new_page(viewport={'width':390,'height':844},has_touch=True)
 page.set_default_timeout(90000)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(Path('index.html').resolve().as_uri()+'?test=1')
 assert page.evaluate("meridian.finalPass")
 page.keyboard.down('w')
 p=[page.evaluate('traverseSteps(.04,1).position') for _ in range(4)]
 page.keyboard.up('w')
 assert all(0<y[1]-x[1]<=.1 for x,y in zip(p,p[1:]))
 page.keyboard.down('w');page.evaluate('traverseSteps(.04,1)');page.keyboard.up('w')
 assert page.evaluate('meridian.stats().position[1]')==1.62
 page.keyboard.press('r')
 for w,h in [(320,568),(360,780),(390,844),(414,896),(512,288),(568,320),(640,360),(700,375),(720,400),(768,432),(844,390),(915,412),(1024,576),(1070,738),(1280,720),(1440,900),(1920,1080)]:
  page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(80)
  hits=page.evaluate("""()=>{
    const all=['camTools','bottom','model','brand','finish','looks','extra','compareTools'];
    const r=all.map(k=>document.getElementById(k).getBoundingClientRect());
    let errs=[];
    r.forEach((a,i)=>{
      if(a.left<-.5||a.top<-.5||a.right>innerWidth+.5||a.bottom>innerHeight+.5)errs.push([all[i],a.left,a.right]);
      for(let j=i+1;j<r.length;j++){
       const b=r[j];if(a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom)errs.push([all[i],all[j]])
      }
      if(innerWidth/innerHeight>=1.55 && innerWidth/innerHeight<2.34 && a.top<.145*innerHeight && a.bottom>.092*innerHeight && a.left<.541*innerWidth && a.right>.484*innerWidth)errs.push([all[i],'visor'])
    });return errs
  }""")
  if hits:errors.append((w,h,hits))
 print('Layout issues',errors,flush=True)
 assert not errors,errors
 print('PASS 17 layouts, viewport and visor clearance, ramp to walking eye level')
 browser.close()
