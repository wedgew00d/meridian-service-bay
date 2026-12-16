"""Run live KITE control paths, responsive HUD, course changes and data in Chromium."""
from pathlib import Path as P
from playwright.sync_api import sync_playwright
import os
mock=P('test/pulse.py').read_text().split('mock="""')[1].split('"""')[0]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':1120,'height':630},has_touch=True)
 p.set_default_timeout(120000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text[:512]) if m.type=='error' else None)
 p.route('https://**',lambda r:r.abort())
 url=P(os.getenv('APP','motion.html')).resolve().as_uri()
 p.goto(url+'?test=1&course=duel')
 js=p.evaluate
 js('meridian.pilot.enter()')
 def step(t=0):return js('x=>pilotStep(x)',t)
 def duel(t=0):return step(t)['duel']
 def tell(s):print(s,flush=True)
 def overlaps():
  return js("""()=>{
   const get=id=>document.querySelector(id)?.getBoundingClientRect();
   const hit=(a,b)=>Math.min(a.right,b.right)>Math.max(a.left,b.left)+1&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)+1;
   const list=['#kiteRack','#courseBox','.pnav','#cockpit .track','#cockpit .pad.right','#climbInfo'];
   return list.filter(x=>['#guardHud','#cueBand'].some(z=>hit(get(z),get(x))));
  }""")
 k=p.keyboard
 assert js('meridian.version')=='1.32.0'
 assert step()['rig']=='AT-12 S' and p.input_value('#pilotCourse')=='duel'
 assert duel()['shield']==60 and duel()['hp']==120
 d=duel(2.26)
 assert len(d['bullets'])==2 and p.inner_text('#cueText')=='誘導中'
 k.down('d');k.press('z')
 a=step(.08);k.up('d')
 assert a['focus']==0 and a['duel']['deflected']==2 and p.inner_text('#cueText')=='誘導切断'
 k.press('Space');assert step(.05)['arc']=='float'
 assert duel(.67)['hits']==0
 k.press('r');step(2.2)
 k.press('a');k.down('a');step(.08);k.up('a')
 assert duel(.8)['cuts']==1 and duel()['shield']==60
 k.press('r')
 assert duel(2.99)['shield']==32
 js('pilotRender()')
 k.press('c');t=step()['t'];assert step(4)['t']==t
 k.press('c');assert duel(6.3)['hp']<120
 assert duel(13)['down'] and p.locator('#offlineHull').is_visible()
 step(2.4)
 assert duel()['hp']==120 and not duel()['down']
 tell('keyboard, double-tap, float, shield, pause, HP, down and automatic restart OK')
 for w,h in [(1120,630),(960,540),(844,390),(390,844),(320,568),(568,320),(667,375)]:
  p.set_viewport_size({'width':w,'height':h})
  p.select_option('#pilotCourse','field')
  assert not step()['duel'] and step()['arena'] and p.locator('#guardHud').is_hidden()
  p.select_option('#pilotCourse','training')
  assert not step()['arena']
  p.select_option('#pilotCourse','duel')
  assert duel(2.23)['shots']==1
  assert not overlaps(),(w,h,overlaps())
  if w==390:
   p.tap('#pilotStepButton');assert duel(.06)['cuts']==1
  p.tap('#pilotDemo')
  a=step(2.4);assert a['demo'] and a['reel']=='dodge' and a['duel']['cuts']==1
  assert not overlaps(),(w,h,overlaps())
  a=step(3.1)
  assert a['arena']['kills']==1 and a['duel']['hits']==0
  p.tap('#pilotReel')
  a=step(6.2);assert a['duel']['regen'] and a['reel']=='guard'
  assert 32<a['duel']['shield']<60
  if w in [568,390]:js('pilotRender()')
  assert duel(1.51)['shield']==60
  p.tap('#pilotDemo')
  assert not step()['demo'] and duel()['cuts']==1
  tell((w,h,'drill / training / live / both demos and takeover OK'))
 k.press('4');assert step()['reel']=='break' and not duel()
 k.press('5');assert step()['reel']=='burn' and not duel()
 k.press('7');assert step()['reel']=='guard' and duel()
 k.press('6');assert step()['reel']=='dodge' and duel()
 p.tap('#pilotDemo');k.press('r')
 js(mock)
 def pad(t,b=[],x=0):return js('a=>input(a)',[b,[x,0,0,0],t])
 pad(2.24)
 d=pad(.11,[4],1)['duel'];assert d['cuts']==1 and d['deflected']==2
 assert pad(.78)['duel']['hits']==0
 k.press('r');pad(2.12);pad(.058,[],1);pad(.062)
 assert pad(.052,[],1)['duel']['cuts']==1
 assert not errors,errors
 tell('DS4 standard mapping, L1 and stick double-tap OK')
 b.close()
