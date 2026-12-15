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
 p=b.new_page(viewport={'width':960,'height':540})
 p.set_default_timeout(150000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 url=Path('motion.html').resolve().as_uri()
 p.goto(url+'?test=1&ai=0&free=1')
 run=p.evaluate
 run('meridian.pilot.enter()')
 run(mock)
 def step(t=.05,buttons=(),axes=(0,0,0,0)):return run('x=>input(x)',[buttons,axes,t])
 def reset():
  run('meridian.pilot.reset()')
  step(0)
 s=step(1,(),(.09,.08,.1,.05))
 assert s['gamepad']=='DS4' and s['velocity']==s['tilt']==0 and abs(s['yaw']-3.14159)<.001
 assert 'R2' in p.locator('#pilotBoost kbd').inner_text()
 assert step(.3,(),(.6,0,0,0))['state']=='hover'
 s=step(.12,(6,12));assert s['velocity']>82 and s['state']=='quick'
 assert step(.28,(6,12))['quickCount']==1
 s=step(.3,(),(0,0,.9,.8))
 assert s['tilt']>.2 and s['yaw']<2.8 and step(.01,(10,))['tilt']==0
 reset()
 s=step(.2,(2,),(1,0,0,0))
 assert s['state']=='hover' and s['attackHeld'] and not s['canFloat'] and s['energy']==1,s
 assert not step(.05)['attackHeld']
 for evade,jump in [(4,0),(4,5)]:
  reset()
  s=step(.125,(evade,),(1,0,0,0))
  assert s['canFloat'] and s['vx']>25
  s=step(.10,(evade,jump))
  assert s['arc']=='float' and s['vx']>22
  s=step(.4)
  assert s['height']>2 and s['x']>14
  step(.12,(evade,),(-1,0,0,0))
  s=step(.18,(jump,))
  assert s['arc']=='float' and s['vx']< -17 and s['landings']==0
 print('Dead zones, analog hover, d-pad, look, Square independent of step and L1/Cross or R1 cancel OK')
 # Two taps on the same source, including the air and diagonals.
 for button,axis,axisName,sign in [(12,(0,-1,0,0),'vz',-1),(13,(0,1,0,0),'vz',1),
                                   (14,(-1,0,0,0),'vx',-1),(15,(1,0,0,0),'vx',1)]:
  for usePad in (True,False):
   reset()
   def tap(t):return step(t,(button,)) if usePad else step(t,(),axis)
   assert not tap(.075)['canFloat']
   step(.1)
   s=tap(.1);assert s['canFloat'] and s[axisName]*sign>24,s
   s=tap(.36);assert s['autoJet'] and s['sustained'] and .864<s['energy']<.89,s
   assert not step(.05)['sustained']
 reset()
 step(.05,(),(.86,-.78,0,0));step(.1)
 s=step(.12,(),(.73,-.89,0,0))
 assert s['canFloat'] and s['vz']< -15 and s['vx']>15,s
 assert step(.24,(5,))['arc']=='float'
 step(.08,(14,));step(.08)
 s=step(.13,(14,));assert s['vx']< -20 and s['canFloat'] and s['height']>0
 assert step(.12,(0,))['arc']=='float'
 # Noise, near-centre bounce, a rolled stick, different directions,
 # pause, reset and old taps must not arm a new step.
 for sequence in [[(1,0),(.48,0),(.9,0)],[(1,0),(.7,.7),(0,1),(1,0)],
                  [(.5,0),(0,0),(.56,0)],[(1,0),(0,0),(-1,0)]]:
  reset()
  for x,y in sequence:assert not step(.05,(),(x,y,0,0))['canFloat']
 reset()
 step(.08,(15,));step(.17);assert not step(.1,(15,))['canFloat']
 reset()
 step(.06,(14,));step(.06);assert not step(.08,(),(-1,0,0,0))['canFloat']
 reset()
 step(.06,(15,));step(.02,(9,));step(.02);step(.02,(9,))
 assert not step(.08,(15,))['canFloat']
 reset()
 step(.06,(15,));step(.05);reset();assert not step(.1,(15,))['canFloat']
 print('Stick and d-pad double taps, diagonal, air cancel, timing and drift rejection OK')
 for key in [1,7]:
  reset()
  s=step(.15,(key,),(0,-1,0,0))
  assert s['state']=='boost' and s['vz']< -23
  s=step(.48,(key,));assert s['sustained'] and .74<s['energy']<.78 and s['state']=='boost',s
  assert p.locator('#pilotPhase').inner_text()=='継続噴射'
  assert step(.5,(key,),(1,0,0,0))['vx']>28
  s=step(.4,(key,5));assert s['height']>1 and s['sustained'] and s['state']=='dash'
  s=step(.08);assert not s['sustained'] and s['arc']=='coast'
  step(2)
  s=step(.03,(key,));assert s['state']=='boost'
  assert step(.45)['energy']==1
 reset()
 step(.5,(7,));step(.06,(7,15));step(.08,(7,))
 assert step(.1,(7,15))['canFloat']
 assert step(.1,(7,5))['arc']=='float'
 assert step(.25,(7,))['sustained']
 reset()
 step(.4,(7,));assert step(.8,(7,))['sustained']
 assert step(2,(7,))['sustained'] and not step(5.6,(7,))['sustained']
 s=step(1.3,(7,));assert s['energy']==1 and s['state']=='idle'
 assert p.locator('#pilotThrust').inner_text()=='押し直し'
 step(.02)
 assert p.locator('#pilotThrust').inner_text()=='ブースト'
 assert step(.09,(7,))['state']=='boost'
 print('Circle / R2 thrust, steering, jump, step priority, resume, empty tank and rearm OK')
 reset()
 assert step(.43,(0,))['state']=='lift'
 assert step(.03,(3,))['view']==step(.16,(3,))['view']==1
 a=step(.13,(9,));assert a['paused'] and a==step(.2,(9,))
 step(.1);assert not step(.1,(9,))['paused']
 step(.4,(),(1,0,0,0))
 run('device.connected=false')
 s=step(.1);assert s['paused'] and not s['gamepad']
 assert p.locator('#pilotBoost kbd').inner_text()=='X' and '□' not in p.locator('#pilotStepButton').inner_text()
 run("device.connected=true;device.mapping='';device.id='Wireless Controller (054c:05c4)'")
 reset()
 s=step(.13,(0,),(1,0,0,-1,-1,0));assert s['attackHeld'] and not s['canFloat']
 reset()
 s=step(.13,(4,),(1,0,0,-1,-1,0));assert s['canFloat'] and not s['attackHeld']
 assert step(.19,(1,),(0,0,0,-1,-1,-.7))['arc']=='float'
 reset()
 assert step(.14,(),(0,0,0,-1,1,0))['state']=='boost'
 reset()
 def hat(t,n):return step(t,(),(0,0,0,-1,-1,0,0,0,0,n))
 hat(.05,-3/7);hat(.06,9/7)
 assert hat(.11,-3/7)['vx']>25 and hat(.01,-3/7)['canFloat']
 run("device.mapping='standard';window.dispatchEvent(new Event('blur'))")
 assert step(.1,(9,))['paused']
 run("window.dispatchEvent(new Event('focus'))")
 step(.05);step(.03,(9,))
 assert not step(.12)['paused']
 p.keyboard.press('b')
 assert not step(.1)['field']
 assert step(.42,(),(1,0,0,0))['z']> -6.4
 p.keyboard.press('b')
 run('window.denied=true')
 assert step(.1)['paused']
 reset()
 print('Single impulse, hold, pause, focus, unplug, raw HID, lane and API denial OK')
 k=p.keyboard;m=p.mouse
 m.move(510,285);m.down();m.move(655,315)
 s=step(.32)
 assert s['attackHeld'] and s['velocity']==0 and abs(s['yaw']-3.14159)<.001 and s['tilt']==0,s
 m.up();assert not step()['attackHeld']
 m.down(button='right');m.move(731,342,steps=2);m.up(button='right')
 s=step(.19);assert s['yaw']<3 and s['tilt']>.04 and s['velocity']==0 and s['energy']==1,s
 reset()
 k.down('x');assert step(.9)['sustained']
 k.up('x');assert not step(.04)['sustained']
 reset()
 k.press('x');assert step(.17)['state']=='boost' and step(.31)['energy']==1
 reset()
 m.move(384,280);m.down();m.down(button='right');m.move(550,318,steps=2)
 s=step(.15)
 assert s['attackHeld'] and s['velocity']==0 and s['yaw']<2.7 and s['tilt']>.05,s
 m.up(button='right');assert step(.1)['attackHeld']
 run("window.dispatchEvent(new Event('blur'))");assert not step()['attackHeld']
 m.up();run("window.dispatchEvent(new Event('focus'))")
 reset()
 p.locator('#cockpit [data-key=jump]').click(button='right')
 assert step(.23)['state']=='idle'
 assert not run("document.querySelector('#cockpit').dispatchEvent(new MouseEvent('contextmenu',{cancelable:true}))")
 assert not errors,errors
 print('Primary input isolation, right drag, chord, blur reset and context menu OK')
 if os.getenv('LIVE'):
  p.set_viewport_size({'width':640,'height':360})
  p.goto(url)
  p.wait_for_selector('#start',state='hidden')
  run(mock)
  run("device.axes=[1,0,0,0];device.buttons=Array.from({length:17},()=>({pressed:false,value:0}))")
  p.wait_for_function("meridian.pilot.info().state==='hover'")
  run("device.buttons[4].pressed=true;device.buttons[5].pressed=true")
  p.wait_for_function("meridian.pilot.info().arc==='float'")
  run('device.buttons[9].pressed=true')
  p.wait_for_function('meridian.pilot.info().paused')
  run('device.buttons[9].pressed=false')
  p.evaluate('()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))')
  run('device.buttons[9].pressed=true')
  p.wait_for_function('!meridian.pilot.info().paused')
  run('device.buttons[7].pressed=true')
  p.wait_for_function('meridian.pilot.info().sustained')
  run('device.connected=false')
  p.wait_for_function('meridian.pilot.info().paused&&!meridian.pilot.info().gamepad')
  print('Live controller input, on-pause polling and disconnection OK')
  assert not errors,errors
 b.close()
