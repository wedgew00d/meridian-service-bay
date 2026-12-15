"""Regression test for cold start, lighting isolation and reversible camera controls."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image,ImageStat,ImageChops
import os,base64,io

url=Path('index.html').resolve().as_uri()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv("CHROME","/tmp/chromium"),args=['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 p=b.new_page(viewport={'width':640,'height':360},has_touch=True)
 p.set_default_timeout(150000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda e:errors.append(e.text[:350]) if e.type=='error' else None)
 p.goto(url+'?test=1')
 def state():return p.evaluate('meridian.reel.info()')
 def press(k):p.keyboard.press(k)
 def tap(k):p.locator('#'+k).tap()
 def checklayout(sel):
  return p.evaluate("""sel=>{
   const r=Array.from(document.querySelectorAll(sel),e=>e.getBoundingClientRect()).filter(q=>q.width&&q.height)
   return r.every((a,i)=>a.x>=-1&&a.y>=-1&&a.right<innerWidth+1&&a.bottom<innerHeight+1&&
     !r.slice(i+1).some(b=>a.x<b.right-1&&a.right>b.x+1&&a.y<b.bottom-1&&a.bottom>b.y+1))
  }""",sel)
 def still():
  data=p.evaluate('step(0);document.getElementById("view").toDataURL()')
  return Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGB')
 def delta(a,b):return sum(ImageStat.Stat(ImageChops.difference(a,b)).mean)/3
 assert p.evaluate('meridian.version')=='1.16.0'
 # Check every joint through both vent pulses, ignition and final rest.
 err=p.evaluate("""()=>{
  let maximum=0;
  for(let i=0;i<=360;i++){
   const t=i/20, s=sampleService(t+13,t), b=powerSample(), r=rigTest();
   if(!r.fixed||s.arc||s.scan||r.whole!==r.assembled||!b.eye.concat(b.bus).every(Number.isFinite))throw Error('rig '+t);
   if(((t===8.5)||(t===14.5))&&!s.vent)throw Error('missing jet');
   maximum=Math.max(maximum,r.error)
  }
  sampleService(0);return maximum;
 }""")
 assert err<.00001,err
 print('PASS grounded rig and 361 samples, max error',err,flush=True)
 sizes=[(320,620),(360,740),(390,844),(568,320),(640,360),(667,375),(720,430),(768,1024),(844,390),(911,620),(1024,576),(1070,738),(1280,720),(1680,720)]
 for w,h in sizes:
  p.set_viewport_size({'width':w,'height':h});p.wait_for_timeout(85)
  assert checklayout('#camTools,#bottom,#model,#brand,#finish,#looks,#extra,#compareTools'),('bay',w,h)
  tap('playPower')
  assert state()['power'] and state()['lit']
  tap('reelMarks button:nth-child(5)')
  assert state()['idx']==4
  assert checklayout('#theatre button,#reelTime,.reelTag,.reelTitle'),('startup',w,h)
  tap('reelEnergy');assert not state()['lit']
  tap('leaveReel');assert not state()['power']
 print('PASS',len(sizes),'sizes and touch',flush=True)
 p.set_viewport_size({'width':640,'height':360});p.wait_for_timeout(120)
 press('Space');press('Shift+b')
 assert state()['power']
 for i,t in enumerate([1.2,4.4,6.6,8.7,11.3,14.6,16.9]):
  p.evaluate('t=>meridian.reel.seek(t)',t)
  assert state()['idx']==i and state()['paused']
 tap('reelAudio')
 p.wait_for_function('document.querySelector("#reelAudio").getAttribute("aria-pressed")==="true"')
 tap('reelAudio')
 p.evaluate('meridian.reel.seek(4.4)')
 p.mouse.move(320,160);p.mouse.down();p.mouse.move(386,176,steps=6);p.mouse.up()
 assert state()['orbit'] and state()['paused']
 p.mouse.wheel(0,-140)
 p.wait_for_function('meridian.reel.info().field<28')
 press('a');assert not state()['orbit']
 press('Escape')
 assert not p.evaluate('powerSample().active')
 print('PASS cut selection, sound, drag, zoom and return',flush=True)
 if os.getenv("RENDER"):
  before=still();press('Shift+b')
  for i in [1,2,3]:
   press(str(i));p.evaluate('meridian.reel.seek(11.31)')
   a=still();power=p.evaluate('powerSample()')
   press('b');off=still();unlit=p.evaluate('powerSample()')
   assert power['eye']==unlit['eye'] and power['state']==unlit['state']
   press('b');assert delta(a,still())<.005
   assert delta(a,off)>1
   if i==1:p.screenshot(path='../player.png')
  press('Escape');assert delta(before,still())<.005
  print('PASS lighting A/B, three styles and return view',flush=True)
 p.close()
 if os.getenv('REALTIME'):
  p=b.new_page(viewport={'width':480,'height':270})
  p.set_default_timeout(180000)
  p.goto(url+'?film=2')
  p.wait_for_function('meridian.reel.info().power&&meridian.reel.info().t>.1')
  press('Escape')
  assert not state()['active']
  print('PASS live ?film=2',flush=True)
 b.close()
 assert not errors,errors[:3]
