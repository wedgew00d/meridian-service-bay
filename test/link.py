"""Check the camera in Chromium with real keyboard, touch and virtual DS4 inputs."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':960,'height':540},has_touch=True)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda e:errors.append(e.text[:270]) if e.type=='error' else None)
 p.set_default_timeout(180000)
 p.goto(Path('motion.html').resolve().as_uri()+'?test=1&training=1')
 run=p.evaluate;k=p.keyboard
 run('meridian.pilot.enter()')
 def step(t=0):return run('t=>pilotStep(t)',t)
 def point(n):
  return run("""id=>{
   const a=document.querySelector('#pick'+id);
   if(!a.hidden)return [parseFloat(a.style.left),parseFloat(a.style.top)+22];
   const r=document.getElementById('kiteScope').getBoundingClientRect();
   return [(r.left+r.right)/2,(r.top+r.bottom)/2];
  }""",n)
 def shot(name):
  if os.getenv('SHOTS'):
   run('pilotRender()');p.screenshot(path='../shots/'+name+'.png')
 m=p.mouse
 k.press('r')
 m.click(900,315)
 assert step(.09)['focus']==0 and not step()['attackHeld']
 # Cycle on an empty click, including wrap. Keep a clicked current target.
 for want in (1,2,0):
  m.click(900,315,button='right')
  assert step(.8)['focus']==want
 m.click(*point(0),button='right');assert step(.3)['focus']==0
 # A long press fires before pointerup, and releasing does not acquire.
 k.press('r');step(.1)
 m.move(900,315);m.down(button='right')
 assert p.locator('#kiteLock.releasing').count()==1
 p.wait_for_timeout(445)
 assert step()['focus']==-1 and not step()['assist']
 assert p.locator('#kiteLock.releasing').count()==0
 m.up(button='right');assert step(.7)['focus']==-1
 m.click(900,315,button='right',delay=430);assert step(.2)['focus']==-1
 m.click(900,315,button='right')
 assert step(.4)['focus']==0
 # Cancel pending unlock if paused, even after immediately resuming.
 m.down(button='right');k.press('c');k.press('c');p.wait_for_timeout(445);m.up(button='right')
 assert step(.12)['focus']==0 and p.locator('#kiteLock.releasing').count()==0
 # Hold on a different drone should also release, never switch.
 k.press('r');step(.45)
 assert p.locator('#pick2').is_visible()
 m.move(*point(2));m.down(button='right');p.wait_for_timeout(440)
 assert step()['focus']==-1
 m.up(button='right')
 s=step(.55);assert s['focus']==-1 and not s['assist'],s
 print('Empty clicks cycle, direct click keeps target, hold unlocks once, pause cancels OK')
 print('free contacts',run("Array.from(document.querySelectorAll('.kitePick'),a=>[a.hidden,a.style.left,a.style.top])"))
 # Primary fire and drag never change the lock, even on a moving contact.
 assert p.locator('#pick1').is_visible()
 x,y=point(1)
 m.move(x+12,y)
 assert run("document.getElementById('pick1').classList.contains('lit')")
 shot('hover')
 m.down();a=step(.04);assert a['attackHeld'] and a['focus']==-1
 m.up();assert step()['focus']==-1
 m.down(button='right');m.move(x+14,y);m.up(button='right')
 # In free view an explicit pick overrides the closer drone.
 assert step(.45)['focus']==1
 m.move(834,286);m.down(button='right');m.move(755,296);m.move(834,286)
 p.wait_for_timeout(450);assert step(.08)['focus']==1 and p.locator('#kiteLock.releasing').count()==0
 m.up(button='right');assert step(.4)['focus']==1
 m.wheel(0,-120);assert step(.9)['focus']==0
 k.press('r');step(.45)
 assert p.locator('#pick2').is_visible(),run("Array.from(document.querySelectorAll('.kitePick'),a=>[a.hidden,a.style.left,a.style.top])")
 m.click(*point(2),button='right')
 assert step(.8)['focus']==2
 m.wheel(0,120);assert step(.9)['focus']==0
 k.press('r');k.press('y');step(.6);k.press('t');step(.6)
 m.move(700,310);m.down(button='right');m.move(750,325);m.move(700,310);m.up(button='right')
 assert step(.25)['focus']==-1
 k.down('e');step(1.35);k.up('e');step(.35)
 assert not p.locator('#pick0').is_visible()
 m.click(900,315,button='right');assert step(.7)['focus']==0
 k.press('r');k.press('t');step(.4)
 k.down('d');k.down('w');k.down('x');step(.98)
 k.up('w');k.up('d');k.up('x');s=step(1.1)
 m.click(900,315,button='right');assert step(.6)['focus']==1,s
 print('Free right click selects nearest drone at start, behind camera and after moving OK')
 k.press('r');k.press('t');step(1)
 x,y=point(0)
 m.move(x,y);m.down()
 m.down(button='right');m.up(button='right')
 a=step(.46);assert a['focus']==0 and a['attackHeld'] and not a['sustained'] and a['energy']==1,a
 m.up();assert not step(.08)['attackHeld']
 k.down('x');assert step(.48)['sustained']
 m.move(828,340);m.down(button='right');m.down()
 assert step(.01)['attackHeld']
 m.up();m.up(button='right')
 a=step(.1);assert a['focus']==1 and not a['attackHeld'] and a['sustained'],a
 k.up('x')
 print('Right pick, empty click, right drag, wheel, independent fire and both chord orders OK')
 k.press('r')
 k.down('d');k.press('z');s=step(.28);assert s['canFloat'] and not s['autoJet']
 s=step(.15);assert s['sustained'] and s['autoJet'] and s['velocity']>57
 assert p.locator('#pilotPhase').inner_text()=='自動噴射'
 k.up('d');assert not step(.04)['sustained']
 k.press('r');k.down('z');assert step(.39)['autoJet']
 k.up('z');assert not step(.09)['autoJet']
 k.press('r');k.down('d');k.press('z');step(.24);k.press('Space')
 s=step(.39);assert s['arc']=='float' and not s['autoJet']
 k.up('d');k.press('r');k.down('s');k.down('x')
 a=step(1.88);assert a['focus']==-1 and a['assist'],a
 k.up('s');k.up('x');k.down('w');a=step(3.0);assert a['focus']==0,a
 k.up('w');k.press('t');assert step(2)['focus']==-1
 print('Step link / release, cancel, auto search, return and manual override OK')
 k.press('r')
 run("""()=>{const d=window.ds={id:'Wireless Controller (054c)',connected:true,index:0,mapping:'standard',
 axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
 Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[d]})}""")
 def stick(x=0,y=0,t=.06):
  run('([x,y])=>{ds.axes[2]=x;ds.axes[3]=y}',[x,y])
  return step(t)
 assert stick(.47)['focus']==0 and stick(.75,.96)['focus']==0
 stick()
 assert stick(1)['focus']==1
 assert stick(1,t=.56)['focus']==1 and stick(.55)['focus']==1 and stick(.9)['focus']==1
 stick()
 assert stick(-1)['focus']==0
 stick();k.press('r')
 assert stick(-.92)['focus']==2
 stick();k.press('t')
 a=stick(.99,t=.65);assert a['focus']==-1 and a['yaw']<2.55
 stick();k.press('r');run('ds.buttons[4].pressed=true');assert step(.46)['autoJet']
 run('ds.buttons[4].pressed=false');assert not step(.02)['sustained']
 print('DS4 directional selection, dead band, hold, unlocked turn, L1 hold OK')
 k.press('r');k.press('t');step(.7)
 assert p.locator('#pick1').is_visible()
 p.touchscreen.tap(*point(1));assert step(.6)['focus']==1
 assert not errors,errors
 print('Touch selection OK')
 b.close()
