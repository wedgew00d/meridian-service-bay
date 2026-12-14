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
 p=create('?test=1&lane=1',1280,720)
 run=p.evaluate
 def step(t=0):return run('dt=>pilotStep(dt)',t)
 k=p.keyboard
 run("meridian.motion.enter();meridian.motion.clip(9);meridian.motion.profile(1.16);meridian.motion.seek(1.23)")
 prior=run('meridian.motion.info()')
 p.tap('#openPilot');assert step()['active'] and step()['ratio']==1.16
 k.down('d');assert step(.6)['state']=='walk'
 k.down('Shift');assert step(.44)['state']=='run'
 k.press('x');assert step(.32)['state']=='boost'
 k.press('Space');assert step(.41)['state']=='rise'
 k.up('d');k.up('Shift');k.down('a');k.press('x');assert step(.1)['state']=='dash'
 k.up('a')
 assert step(.5)['state']=='apex'
 k.press('c');a=step();assert a['paused'] and a==step(.4)
 k.press('q');assert step()['view']==1
 k.press('c');assert step(.91)['state']=='land'
 assert step(1)['state']=='idle'
 k.press('l');assert step()['ratio']==1
 k.press('r');assert step()['z']==-6.4
 k.down('d');step(.5);run("window.dispatchEvent(new Event('blur'))");assert step()['paused']
 k.up('d');k.press('c');assert step(1.5)['velocity']==0
 k.press('p');assert not step()['active']
 assert run('meridian.motion.info()')==prior
 k.press('p');assert step()['active']
 print('keyboard, jump cancel, air jet, pause, focus loss, reset and inspector restore OK',flush=True)
 session=p.context.new_cdp_session(p)
 buttons=['back','go','run','boost','jump']
 def tapset(names):
  pts=[]
  for key in names:
   r=p.locator(f'#cockpit [data-key="{key}"]').bounding_box()
   pts.append(dict(id=buttons.index(key)+1,x=r['x']+r['width']/2,y=r['y']+r['height']/2))
  session.send('Input.dispatchTouchEvent',{'type':'touchStart' if names else 'touchEnd','touchPoints':pts})
 for w,h in [(1440,900),(1280,720),(1024,768),(844,390),(667,375),(568,320),(412,915),(390,844),(360,740),(320,568)]:
  p.set_viewport_size(dict(width=w,height=h))
  bad=run("""()=>{const a=[...document.querySelectorAll('#cockpit button,#cockpit .pbrand,#cockpit .read,#cockpit .track')].filter(b=>b.offsetWidth);
    for(let i=0;i<a.length;i++){
      const b=a[i],r=b.getBoundingClientRect();
      if(r.left<-.1||r.top<-.1||r.right>innerWidth+.1||r.bottom>innerHeight+.1||b.scrollWidth>b.clientWidth+1)return b.outerHTML.slice(0,90);
      for(const n of a.slice(i+1)){
        const s=n.getBoundingClientRect();
        if(r.left<s.right-.2&&s.left<r.right-.2&&s.top<r.bottom-.2&&r.top<s.bottom-.2)return b.outerHTML.slice(0,50)+' vs '+n.outerHTML.slice(0,50)
      }
    }return ''}""")
  assert not bad,(w,h,bad)
 print('cockpit layout OK',flush=True)
 p.set_viewport_size(dict(width=844,height=390))
 tapset(['go','run']);assert step(.77)['state']=='run'
 tapset(['go','run','jump']);assert step(.47)['state']=='rise'
 tapset([]);step(2.6);assert step()['velocity']==0
 tapset(['back','boost']);assert step(.52)['velocity']<-8
 tapset([]);step(1.6);assert step()['velocity']==0
 p.tap('#pilotSound');p.wait_for_selector('#pilotSound[aria-pressed=true]')
 p.tap('#pilotSound');p.tap('#cockpit [data-action=bay]');assert not run('meridian.motion.info().active')
 print('simultaneous touch, audio and return OK',flush=True)
 p.close()
 if os.getenv('LIVE'):
  p=create('?lane=1',568,320)
  p.wait_for_selector('#start',state='hidden')
  assert p.evaluate('meridian.pilot.info().active')
  p.keyboard.down('d');p.wait_for_function('meridian.pilot.info().velocity>.3')
  p.keyboard.up('d');p.keyboard.press('Space')
  p.wait_for_function('meridian.pilot.info().height>.2')
  p.keyboard.press('Escape');p.wait_for_selector('#labRoot',state='visible')
  print('live input and direct startup OK',flush=True)
 assert not errors,errors
 b.close()
