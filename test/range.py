"""Exercise the actual cockpit, including multi-finger touch in Chromium."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 errors=[]
 def create(url,w,h):
  p=b.new_page(viewport={'width':w,'height':h},has_touch=True)
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('console',lambda m:errors.append(m.text[:250]) if m.type=='error' else None)
  p.set_default_timeout(150000)
  p.goto(Path('motion.html').resolve().as_uri()+url)
  return p
 p=create('?test=1&free=1',1280,720)
 run=p.evaluate
 def step(t=0):return run('dt=>pilotStep(dt)',t)
 k=p.keyboard
 run('meridian.motion.enter();meridian.motion.clip(9);meridian.motion.profile(1.16);meridian.motion.seek(1.23)')
 prior=run('meridian.motion.info()')
 p.tap('#openPilot')
 assert step()['field'] and step()['ratio']==1.16
 # Two taps with both releases before the next render must still go right.
 k.press('d');k.press('d');st=step(.10)
 assert st['state']=='step' and st['canFloat'] and st['vx']>20,st
 assert p.locator('#pilotJump').inner_text()=='フワステ'
 k.press('Space');st=step(.29)
 assert st['state']=='float' and st['height']>.7 and st['x']>4
 k.down('a');k.press('z');k.up('a');step(.1);k.press('Space')
 st=step(.13);assert st['state']=='float' and st['vx']< -10 and st['landings']==0
 k.press('r');k.down('w');k.down('Shift');step(.44);k.up('w');k.up('Shift')
 k.press('Space');st=step(.43)
 assert st['arc']=='coast' and st['vz']< -11
 k.press('g');assert not step()['motion']
 k.press('g');assert step()==st
 k.press('r')
 print('Double tap, step, airborne float, coasting and G toggle OK',flush=True)
 k.down('w');k.down('d');step(.28);k.down('Shift')
 assert step(.12)['state']=='quick'
 a=step(.2);assert a['state']=='brake' and 55<a['velocity']<58
 k.press('x');a=step(.28)
 assert a['state']=='boost' and a['velocity']>24 and a['trail']>0
 k.up('d');k.up('w');k.up('Shift');k.down('a');k.press('x');k.down('Space')
 a=step(.3);k.up('a')
 assert a['height']>1 and a['trail']>6
 k.press('c');pause=step();assert pause==step(.31) and pause['paused']
 k.press('v');assert step()['trail']==0
 k.press('v');assert step()==pause
 k.up('Space');k.press('c');k.down('e')
 a=step(.51);k.up('e');assert a['yaw']<2.25
 k.press('x');assert step(.065)['state']=='dash'
 assert step(4.8)['landings']==1 and step()['trail']==0
 k.press('l');assert step()['ratio']==1
 k.press('r');assert step()['energy']==1
 p.mouse.move(430,320);p.mouse.down(button='right');p.mouse.move(504,365,steps=4);p.mouse.up(button='right')
 assert step(.17)['yaw']<3
 k.press('f');assert step()['view']==1
 k.down('d');step(.5);run("window.dispatchEvent(new Event('blur'))");assert step()['paused']
 k.up('d');k.press('c');assert step(1.5)['velocity']==0
 k.press('p');assert not step()['active'] and run('meridian.motion.info()')==prior
 k.press('p');assert step()['field']
 p.select_option('#pilotCourse','lane')
 assert not step()['field'] and step()['z']==-6.4
 k.press('b');assert step()['field'] and step()['z']==43
 print('Keyboard, orbit, cancels, smoke A/B, energy and return OK',flush=True)
 for w,h in [(1440,900),(1280,720),(1024,768),(844,390),(667,375),(568,320),(412,915),(390,844),(360,740),(320,568)]:
  p.set_viewport_size(dict(width=w,height=h))
  bad=run("""()=>{const a=[...document.querySelectorAll('#cockpit button,#rangeStick,#courseBox,#cockpit .pbrand,#cockpit .read,#cockpit .track')].filter(b=>b.offsetWidth);
    for(let i=0;i<a.length;i++){
      const b=a[i],r=b.getBoundingClientRect();
      if(r.left<-.1||r.top<-.1||r.right>innerWidth+.1||r.bottom>innerHeight+.1||b.scrollWidth>b.clientWidth+1)return b.outerHTML.slice(0,90);
      for(const n of a.slice(i+1)){
        const s=n.getBoundingClientRect();
        if(b.contains(n)||n.contains(b))continue; // The charge switch is inside the energy panel.
        if(r.left<s.right-.2&&s.left<r.right-.2&&s.top<r.bottom-.2&&r.top<s.bottom-.2)return b.outerHTML.slice(0,50)+' vs '+n.outerHTML.slice(0,50)
      }
    }return ''}""")
  assert not bad,(w,h,bad)
 print('cockpit layout OK',flush=True)
 p.set_viewport_size(dict(width=844,height=390))
 session=p.context.new_cdp_session(p)
 def touch(action,*pts):
  session.send('Input.dispatchTouchEvent',{'type':'touch'+action,'touchPoints':list(pts)})
 def point(i,selector,x=.5,y=.5):
  r=p.locator(selector).bounding_box()
  return dict(id=i,x=r['x']+r['width']*x,y=r['y']+r['height']*y)
 move=point(1,'#rangeStick',.5,.117)
 aim=point(2,'#cockpit',.67,.54)
 jump=point(3,'#cockpit [data-key=jump]')
 dodge=point(4,'#pilotStepButton')
 lateral=point(1,'#rangeStick',.85,.5)
 touch('Start',lateral,dodge);assert step(.11)['canFloat']
 touch('End');touch('Start',jump);st=step(.23);touch('End')
 assert st['state']=='float' and st['vx']>11
 p.tap('#cockpit [data-action=reset]')
 touch('Start',move);assert step(.37)['state']=='glide'
 touch('Start',move,aim,jump);step(.19)
 aim['x']+=52
 touch('Move',move,aim,jump)
 a=step(.35)
 assert a['state']=='lift' and a['yaw']<3 and a['height']>2
 touch('Cancel');assert step(3.7)['velocity']==0
 p.tap('#pilotBoost');assert step(.15)['state']=='boost'
 step(.85)
 thrust=point(3,'#pilotBoost')
 touch('Start',move,thrust);assert step(.63)['sustained']
 touch('Cancel');assert not step(.1)['sustained']
 step(1.2)
 touch('Start',thrust);assert step(.56)['sustained']
 touch('End');assert not step(.12)['sustained']
 p.tap('#pilotSound');p.wait_for_selector('#pilotSound[aria-pressed=true]')
 p.tap('#pilotSound');p.tap('#cockpit [data-action=bay]');assert not run('meridian.motion.info().active')
 print('Multitouch, cancel, audio and hangar exit OK',flush=True)
 p.close()
 if os.getenv('LIVE'):
  p=create('',640,360)
  p.wait_for_selector('#start',state='hidden')
  assert p.evaluate('meridian.pilot.info().field')
  p.keyboard.down('w');p.wait_for_function('meridian.pilot.info().velocity>4')
  p.keyboard.press('x');p.wait_for_function('meridian.pilot.info().trail>0')
  p.keyboard.up('w');p.keyboard.down('Space')
  p.wait_for_function('meridian.pilot.info().height>1')
  p.keyboard.up('Space');p.keyboard.press('Escape')
  p.wait_for_selector('#labRoot',state='visible')
  p.click('#labExit');p.wait_for_selector('#openLab')
  print('Live launch, motion, lift and return OK',flush=True)
 assert not errors,errors
 b.close()
