"""Virtual DualShock 4 Gamepad snapshots and real mouse gestures in Chromium."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

mock="""()=>{
 const device=window.device={id:'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)',
    connected:true,index:2,mapping:'standard',buttons:[],axes:[0,0,0,0]};
 Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>{
  if(window.denied)throw new DOMException('gamepad','SecurityError');
  return [null,null,device.connected?device:null]
 }});
 window.input=([buttons,axes,t])=>{
  device.buttons=Array.from({length:17},(_,i)=>({pressed:buttons.includes(i),value:+buttons.includes(i)}));
  device.axes=axes;
  return pilotStep(t)
 }
}"""
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':960,'height':540},has_touch=True)
 p.set_default_timeout(150000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 url=Path('motion.html').resolve().as_uri()
 p.goto(url+'?test=1')
 run=p.evaluate
 run('meridian.pilot.enter()')
 run(mock)
 def step(t=.05,buttons=(),axes=(0,0,0,0)):return run('x=>input(x)',[buttons,axes,t])
 k=p.keyboard;m=p.mouse
 step(.5)
 m.click(650,302)
 s=step(.13);assert s['shots']==1 and s['hits']==0 and not s['attackHeld'],s
 assert step(.30)['hits']==1
 m.down();k.down('d');k.down('x');s=step(.60)
 assert s['shots']==4 and s['hits']>=3 and s['sustained'] and s['attackHeld'],s
 k.down('Shift');s=step(.12)
 assert s['state']=='quick' and s['velocity']>85.9 and s['quickCount']==1
 k.up('d');k.up('x');m.up()
 s=step(.68);assert s['quickCount']==1 and s['hits']==s['shots'] and not s['attackHeld'],s
 k.up('Shift');k.press('r');assert step()['shots']==0
 print('Mouse tap, orbit, held fire, Shift edge, reset OK')
 s=step(.69,[2,7],(1,0,0,0));assert s['attackHeld'] and s['shots']==4 and s['sustained'],s
 s=step(.125,[2,6,7],(1,0,0,0))
 assert s['velocity']>85.9 and s['quickCount']==1
 n=step(.75,[2,6,7],(1,0,0,0));assert n['quickCount']==1 and n['shots']>s['shots']
 s=step(.48);assert not s['attackHeld'] and s['hits']==s['shots'],s
 print('DS4 Square, R2 and L2 together OK')
 k.press('r');k.press('t');assert step(.7)['focus']==-1
 x,y=run("()=>{const el=document.querySelector('#pick1');if(el.hidden)throw Error('missing target');return [parseFloat(el.style.left),parseFloat(el.style.top)]}")
 p.touchscreen.tap(x+20,y-5)
 s=step(.67);assert s['focus']==1 and s['shots']==0,s
 p.tap('#pilotFire');s=step(.9);assert s['hits']==1 and s['hitId']==1,s
 session=p.context.new_cdp_session(p)
 def touch(action,*pts):
  session.send('Input.dispatchTouchEvent',{'type':'touch'+action,'touchPoints':list(pts)})
 def point(i,sel,x=.5):
  r=p.locator(sel).bounding_box()
  return dict(id=i,x=r['x']+r['width']*x,y=r['y']+r['height']*.5)
 for w,h in [(844,390),(390,844),(320,568)]:
  p.set_viewport_size(dict(width=w,height=h))
  k.press('r');step(.45)
  move,fire=point(1,'#rangeStick',.88),point(2,'#pilotFire')
  touch('Start',move,fire)
  s=step(.54);assert s['shots']==3 and s['velocity']>15 and s['attackHeld'],s
  touch('Start',move,fire,point(3,'#quickButton'))
  s=step(.13);assert s['quickCount']==1 and s['velocity']>85.9,s
  touch('Cancel')
  s=step(.52);assert not s['attackHeld'] and s['hits']==s['shots'],s
  assert step(.6)['shots']==s['shots']
  if os.getenv('SHOTS'):
   run('pilotRender()');p.screenshot(path=f'../shots/phone{w}.png')
  print('Direct touch, multi-touch and cancel OK',w,h)
 assert not errors,errors
 b.close()
