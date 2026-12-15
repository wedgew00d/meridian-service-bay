"""Drive the real pilot controls to destroy a tower, retry, then land on the same tower."""
import os,base64
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.getenv('FRAMES','..'))
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 w,h=map(int,os.getenv('RES','1152x648').split('x'))
 p=b.new_page(viewport={'width':w,'height':h});p.set_default_timeout(110000)
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda m:errors.append(m.text[:900]) if m.type=='error' else None)
 p.goto(Path('motion.html').resolve().as_uri()+'?test=1&course=skyway')
 js=p.evaluate
 js("()=>{let q=document.querySelector('#quality');q.value='hi';q.onchange();meridian.pilot.enter()}")
 p.keyboard.press('Enter');p.keyboard.press('t')
 def step(d,shot=None):
  s=js('x=>pilotStep(x)',d)
  print(shot,round(s['t'],2),round(s['yaw'],3),round(s['x'],2),round(s['z'],2),round(s['height'],2),s['focus'],s['shots'],s['mission']['structures'],flush=True)
  if shot:
   data=js("()=>{pilotRender();return document.getElementById('view').toDataURL('image/jpeg',.98)}")
   (out/('mech128-'+str(shot)+'.jpg')).write_bytes(base64.b64decode(data.split(',')[1]))
  assert not errors,errors
  return s
 def orient():
  p.keyboard.down('e');step(69/120);p.keyboard.up('e');step(27/120)
 orient()
 step(.12,'pre');p.mouse.move(w*.51,h*.49);p.mouse.down()
 step(.83,'hit');assert step(.57,'break')['mission']['structures']['towers']==1;step(.29,'blast');step(.41,'fall');step(1.4,'post')
 p.mouse.up()
 p.keyboard.press('r');p.keyboard.press('t');orient()
 p.keyboard.down('w');p.keyboard.down('x')
 assert step(.66,'wall')['mission']['structures']['contact']>=1;p.keyboard.up('x');p.keyboard.up('w')
 step(.32);p.keyboard.down('Space');step(.57,'lift');p.keyboard.up('Space');p.keyboard.down('w')
 step(.65,'roof');p.keyboard.up('w')
 assert abs(step(1.15,'land')['height']-12.4)<1e-5
 b.close()
