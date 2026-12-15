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
 p.goto(url+'?test=1&ai=0&demo=relay')
 run=p.evaluate
 run('meridian.pilot.enter()')
 run(mock)
 def step(t=.05,buttons=(),axes=(0,0,0,0)):return run('x=>input(x)',[buttons,axes,t])
 k=p.keyboard;m=p.mouse
 assert step(.5)['support'] and p.locator('#pilotAux').get_attribute('aria-pressed')=='true'
 assert p.locator('#auxLabel').inner_text()=='ON'
 m.click(650,302)
 s=step(.13);assert s['shots']==1 and s['hits']==0 and not s['attackHeld'],s
 assert step(.30)['hits']==1
 m.down();k.down('d');k.down('x');s=step(.60)
 assert s['shots']==8 and s['hits']>=5 and s['sustained'] and s['attackHeld'],s
 k.down('Shift');s=step(.12)
 assert s['state']=='quick' and s['velocity']>85.9 and s['quickCount']==1
 k.up('d');k.up('x');m.up()
 s=step(.68);assert s['quickCount']==1 and s['hits']==s['shots'] and not s['attackHeld'],s
 k.up('Shift');k.press('r');assert step()['shots']==0
 k.press('u');assert not step()['rapid']
 m.down();s=step(1.0);m.up();assert s['shots']==5,s
 k.press('r');assert not step()['rapid']
 p.tap('#pilotRate');assert step()['rapid']
 print('A/B selection persists across reset OK')
 k.press('r');m.down();s=step(1.59);assert s['charge']==1 and s['beams']==0
 s=step(.47);assert s['beams']==0 and s['shots']>=27
 m.up();s=step(.17)
 assert s['beams']==s['beamHits']==1 and s['state']=='beam' and s['velocity']==0
 assert step(.43)['beamLevel']>0
 assert step(.20)['beamLevel']==0
 k.press('r');m.down();step(1.58);k.down('d');k.press('z');step(.125)
 m.up();k.up('d');s=step(.18)
 assert s['beamHits']==1 and s['beamSlide'] and s['beamLevel']==1 and s['velocity']>45,s
 assert '滑走中' in p.locator('#beamSwitch').inner_text()
 a=step(.42)
 assert a['beamLevel']>0 and a['velocity']>30 and abs(a['x']-s['x'])>10,a
 assert not step(.25)['beamSlide']
 # Release in the fall, then check that contact does not drop the beam.
 k.press('r');m.down();step(1.55);k.press('Space');step(.78)
 k.down('d');k.press('z');a=step(.15);m.up();k.up('d')
 s=step(.22)
 assert s['beamDive'] and 0<s['height']<a['height'] and s['vy']<a['vy']<0,s
 assert s['velocity']>41 and s['beamHits']==1 and s['beamLevel']==1
 assert '降下中' in p.locator('#beamSwitch').inner_text()
 s=step(.33)
 assert s['height']==0 and s['landings']==1 and s['beamLevel']>0 and s['velocity']>30,s
 assert s['beamSlide'] and not s['beamDive'] and s['beams']==s['beamHits']==1
 assert '滑走中' in p.locator('#beamSwitch').inner_text()
 k.press('r');m.down();step(1.55);k.press('c');m.up();k.press('c')
 assert not step(.4)['beams']
 p.tap('#beamSwitch');assert not step()['chargeEnabled']
 m.down();step(1.66);m.up();assert not step(.44)['beams']
 k.press('j');assert step()['chargeEnabled']
 # Closing on held fire never starts a swing. Release is the only input.
 k.press('r');step(.2);m.down();step(1.56);k.down('w');k.down('x');s=step(.41)
 assert s['near']==0 and s['attackKind']=='pulse' and s['shots']>22 and not s['swings'],s
 assert '離して斬る' in p.locator('#beamSwitch').inner_text()
 k.up('w');k.up('x');m.up();a=step(.08)
 assert a['heavy'] and a['distance']<s['distance']-3 and a['beams']==0,a
 s=step(.30)
 assert s['heavy'] and s['cutHits']==1 and s['cutTarget']==0 and s['chargedCuts']==1,s
 k.press('z');s=step(.08);assert s['cancels']==1,s
 k.press('r');m.down();step(1.56);k.down('a');a=step(.32);m.up();k.up('a')
 s=step(.16);assert s['beamLevel']==1 and s['vx']< -8 and s['x']<a['x']-1,s
 k.down('d');k.press('z');s=step(.16);k.up('d')
 assert s['steps']==1 and s['vx']>40 and s['beamLevel']==1,s
 k.press('Space');a=step(.15)
 assert a['height']>1 and a['arc']=='float' and a['beamLevel']>.8 and a['beams']==1,a
 assert '上昇中' in p.locator('#beamSwitch').inner_text()
 k.press('r');m.down();s=step(1.66);m.up()
 assert s['support'] and s['auxShots']==s['auxHits']==12,s
 k.press('o');assert not step()['support']
 k.press('r');assert not step()['support'] and p.locator('#auxLabel').inner_text()=='OFF'
 k.press('i');s=step(1.70);assert s['charge']==1 and s['near']==-1 and s['attackHeld'] and 11<s['velocity']<13 and not s['swings'],s
 assert s['fastAir'] and not s['support'] and s['auxShots']==0,s
 s=step(.35);assert 20<s['distance']<30 and s['attackHeld'] and not s['swings'],s
 s=step(2.35);assert s['beamLevel']>.6 and s['steps']==1 and s['autoJet'] and s['demo'] and s['beams']==1,s
 s=step(.55);assert s['demo'] and not s['swings'],s
 k.press('h');s=step(1.70);assert not s['fastAir'] and s['demo'] and 11<s['velocity']<13,s
 p.tap('#pilotAux');s=step(.60)
 assert s['demo'] and s['support'] and s['auxFlying']==8 and not s['auxHits'],s
 def indicator():return p.locator('#pilotFire').evaluate("el=>getComputedStyle(el,'::before').content").strip('"')
 assert indicator()=='VULCAN'
 s=step(.26);assert s['auxShots']==12 and s['auxKind']=='second' and indicator()=='LINK 2/2',s
 s=step(.78);assert s['auxHits']==12,s
 s=step(.36);assert s['auxShots']==16 and s['auxKind']=='close' and indicator()=='VULCAN',s
 s=step(2.56);assert s['hits']==s['shots']==59 and s['auxHits']==32 and s['beams']==1,s
 k.press('o');assert not step()['support']
 p.tap('#pilotAir');assert step()['fastAir']
 k.press('d');assert not step()['demo']
 k.press('r')
 print('Charge hold and release, pause, opt-out, automatic playback and takeover OK')
 print('Mouse tap, orbit, held fire, Shift edge, reset OK')
 s=step(.69,[2,7],(1,0,0,0));assert s['attackHeld'] and s['shots']==8 and s['sustained'],s
 s=step(.125,[2,6,7],(1,0,0,0))
 assert s['velocity']>85.9 and s['quickCount']==1
 n=step(.75,[2,6,7],(1,0,0,0));assert n['quickCount']==1 and n['shots']>s['shots']
 s=step(.48);assert not s['attackHeld'] and s['hits']==s['shots'],s
 assert s['beams']==s['beamHits']==1
 k.press('r');step(.24);step(1.55,[2])
 step(.14,[2,4],(-1,0,0,0));s=step(.32)
 assert s['beamSlide'] and s['velocity']>39 and s['beamHits']==1,s
 assert step(.28)['beamLevel']>0
 k.press('r');step(.24);step(1.55,[2]);step(.10,[2,5]);step(.68,[2])
 a=step(.14,[2,4],(-1,0,0,0));s=step(.23)
 assert s['beamDive'] and s['velocity']>40 and s['height']<a['height'] and s['vy']< -12,s
 assert s['beamHits']==1 and step(.35)['landings']==1
 k.press('r');step(.24);step(1.55,[2])
 s=step(.59,[2,7],(0,-1,0,0));assert s['near']==0 and not s['swings'],s
 s=step(.12);assert s['heavy'] and not s['attackHeld'],s
 s=step(.25);assert s['chargedCuts']==s['cutHits']==1 and not s['beams'],s
 step(.4)
 k.press('r');step(.2);step(1.56,[2]);s=step(.15)
 assert s['beams']==1 and s['beamLevel']==1 and s['velocity']==0,s
 s=step(.14,[4],(1,0,0,0));assert s['beamLevel']==1 and s['steps']==1 and s['velocity']>45,s
 s=step(.19,[5]);assert s['beamLevel']>.7 and s['height']>1 and s['arc']=='float',s
 print('DS4 Square, R2, L2, R1 jump and L1 slide/dive release OK')
 k.press('r');k.press('t');assert step(.7)['focus']==-1
 x,y=run("()=>{const el=document.querySelector('#pick1');if(el.hidden)throw Error('missing target');return [parseFloat(el.style.left),parseFloat(el.style.top)]}")
 p.touchscreen.tap(x+20,y-5)
 s=step(.67);assert s['focus']==1 and s['shots']==0,s
 p.tap('#pilotFire');s=step(.9);assert s['hits']==1 and s['hitId']==1,s
 session=p.context.new_cdp_session(p)
 def touch(action,*pts):
  session.send('Input.dispatchTouchEvent',{'type':'touch'+action,'touchPoints':list(pts)})
  # Chromium can acknowledge a compositor cancel before the page receives
  # pointercancel. Do not advance half a second of simulated time in that gap.
  if action in ('Cancel','End') and not pts:
   p.wait_for_function("!document.querySelector('#cockpit [data-key].held')",timeout=5000)
 def point(i,sel,x=.5):
  r=p.locator(sel).bounding_box()
  return dict(id=i,x=r['x']+r['width']*x,y=r['y']+r['height']*.5)
 for w,h in [(844,390),(390,844),(320,568)]:
  p.set_viewport_size(dict(width=w,height=h))
  k.press('r');step(.45)
  move,fire=point(1,'#rangeStick',.88),point(2,'#pilotFire')
  touch('Start',move,fire)
  s=step(.54);assert s['shots']==5 and s['velocity']>15 and s['attackHeld'],s
  touch('Start',move,fire,point(3,'#quickButton'))
  s=step(.13);assert s['quickCount']==1 and s['velocity']>85.9,s
  touch('Cancel')
  s=step(.52);assert not s['attackHeld'] and s['hits']==s['shots'],s
  assert step(.6)['shots']==s['shots']
  k.press('r');step(.32)
  touch('Start',fire);assert step(1.55)['charge']==1;touch('Cancel')
  assert not step(.38)['beams']
  touch('Start',fire);assert step(1.6)['charge']==1
  assert '離して発射' in p.locator('#beamSwitch').inner_text()
  touch('End');s=step(.21);assert s['beamHits']==s['beams']==1
  assert s['velocity']==0
  k.press('r');step(.31)
  touch('Start',move,fire);step(1.58)
  touch('Start',move,fire,point(3,'#pilotStepButton'));step(.125)
  touch('End');s=step(.26)
  assert s['beamSlide'] and s['beamLevel']==1 and s['beamHits']==1 and s['velocity']>41,s
  k.press('r');step(.31)
  touch('Start',fire);step(1.55)
  jump=point(3,'#cockpit [data-key=jump]')
  touch('Start',fire,jump);a=step(.10);assert a['attackHeld'] and a['state'] in ('launch','rise'),a
  touch('End',jump);a=step(.68);assert a['attackHeld'] and a['height']>5,a
  touch('Start',move,fire);step(.03)
  touch('Start',move,fire,point(4,'#pilotStepButton'));a=step(.14)
  touch('End');s=step(.21)
  assert s['beamDive'] and s['beamHits']==1 and 0<s['height']<a['height'] and s['vy']< -12,s
  if os.getenv('SHOTS'):
   run('pilotRender()');p.screenshot(path=f'../shots/phone{w}.png')
  s=step(.36);assert s['landings']==1 and s['beamLevel']>0 and s['velocity']>30,s
  k.press('r');step(.31)
  forward=point(1,'#rangeStick')
  forward['y']-=p.locator('#rangeStick').bounding_box()['height']*.38
  touch('Start',fire);step(1.56)
  touch('Start',forward,fire,point(3,'#pilotBoost'));s=step(.58)
  assert s['near']==0 and s['attackKind']=='pulse' and s['charge']==1,s
  touch('End');s=step(.09)
  assert s['heavy'] and not s['beams'] and not s['attackHeld'],s
  if os.getenv('SHOTS'):
   run('pilotRender()');p.screenshot(path=f'../shots/hold{w}.png')
  s=step(.28)
  assert s['cutHits']==s['chargedCuts']==1 and not s['beams'],s
  k.press('r');step(.31)
  touch('Start',fire);step(1.56);touch('End');step(.15)
  p.tap('#pilotStepButton');s=step(.14)
  assert s['steps']==1 and s['beamLevel']==1,s
  p.tap('#cockpit [data-key=jump]');s=step(.19)
  assert s['height']>1 and s['arc']=='float' and s['beamLevel']>.7 and s['beams']==1,s
  print('Direct touch, multi-touch and cancel OK',w,h)
 assert not errors,errors
 b.close()
