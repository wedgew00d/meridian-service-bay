"""Exercise both the live game loop and deterministic render hooks in Chromium."""
import os,sys,base64,io
from PIL import Image,ImageChops
from pathlib import Path
from playwright.sync_api import sync_playwright
def check():
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
  url=Path(sys.argv[1] if len(sys.argv)>1 else 'index.html').resolve().as_uri()
  errors=[]
  def page(w,h,touch=False):
   s=browser.new_page(viewport={'width':w,'height':h},has_touch=touch,is_mobile=touch)
   s.set_default_timeout(120000)
   s.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
   s.on('pageerror',lambda m:errors.append(str(m)))
   return s
  a=page(512,288)
  a.goto(url+'?test=1')
  stats=lambda:a.evaluate('meridian.stats()')
  def snap(i,l):
   data=a.evaluate('''([i,l])=>{snap(i,l);return document.querySelector('canvas').toDataURL()}''',[i,l])
   assert len(data)>40000
   return Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGB')
  def diff(im,jm):
   d=ImageChops.difference(im,jm)
   return max(m[1] for m in d.getextrema()),sum(i%256*x for i,x in enumerate(d.histogram()))/(im.width*im.height*3)
  def restored(g,h):
   peak,mae=diff(g,h)
   print('peak and mean absolute channel difference',peak,mae)
   assert peak<=2 and mae<.001
  h=[snap(0,j) for j in [0,1,2,0]]
  restored(h[0],h[3])
  assert all(diff(h[i],h[j])[1]>1 for i,j in [(0,1),(1,2),(0,2)])
  print('PASS reproducible reference frame and three distinct shading modes',flush=True)
  views=[snap(i,0) for i in range(40)]
  assert all(diff(views[i],views[j])[1]>1 for i in range(40) for j in range(i))
  print('PASS 40 independent cameras',flush=True)
  wires=a.evaluate("hoseTest()")
  print('Hose sweep over 60.2 seconds',wires)
  assert wires['minY']>2.4 and wires['maxZ']< -3.66
  assert wires['loss']<.003 and wires['maxError']<.00001 and wires['travel']>.55
  groups=a.evaluate('fixtureInfo()')
  print('Triangle counts by added group',[sum(m['triangles'] for m in group) for group in groups])
  a.keyboard.press('u');assert stats()['equipment']==0
  assert diff(views[0],snap(0,0))[1]>1
  a.keyboard.press('u');assert stats()['equipment']==7
  restored(views[0],snap(0,0))
  for i in [17,18,19,20,21,17]:
   a.keyboard.press('0');assert stats()['view']==i
  heights=[]
  a.keyboard.down('w')
  for j in range(65):heights.append(a.evaluate('traverseSteps(.04,1).position[1]'))
  a.keyboard.up('w')
  assert min(heights)==1.62 and abs(max(heights)-3.791)<1.e-6
  assert all(0<=y-x<.106 for x,y in zip(heights,heights[1:]))
  a.keyboard.down('a');a.evaluate('traverseSteps(.06,8)');a.keyboard.up('a')
  assert abs(stats()['position'][0]+7.93)<.51 and abs(stats()['position'][1]-3.791)<1.e-6
  a.keyboard.down('s');a.evaluate('traverseSteps(.04,48)');a.keyboard.up('s')
  assert stats()['position'][1]==1.62 and stats()['position'][2]>2
  print('PASS route up stairs, rail collision and descent, equipment toggle, hose length and attachment')
  parts=a.evaluate('parts()');print(parts,flush=True)
  assert parts['AT-12.2']>parts['AT-12']
  assert not any(obj['normalErrors'] for obj in parts.values() if isinstance(obj,dict))
  assert a.evaluate('meridian.version')=='1.19.0'
  a.keyboard.press('Space')
  for key,i in [('4',11),('5',12),('6',13),('7',14),('8',15),('9',16)]:
   a.keyboard.press(key);assert stats()['view']==i
  a.keyboard.press('l');assert not stats()['lighting']
  assert diff(views[0],snap(0,0))[1]>1.
  a.keyboard.press('l');assert stats()['lighting']
  changes={}
  for key,i in [('bouncePower',0),('reflectionPower',12),('taskPower',15),('shaftPower',16)]:
   a.evaluate('key=>meridian.lightGain(key,0)',key)
   changes[key]=round(diff(views[i],snap(i,0))[1],4)
   a.evaluate('key=>meridian.lightGain(key,1)',key)
  print('lighting component mean absolute differences',changes)
  assert min(changes.values())>.01
  restored(views[0],snap(0,0))
  a.evaluate("document.getElementById('lightReset').click()")
  assert stats()['gains']==[1]*4
  print('PASS old rig and individual lighting components')
  a.keyboard.press('4');before=stats()
  a.keyboard.press('b');assert stats()['finishMode']=='legacy'
  legacy=snap(11,0)
  a.keyboard.press('b');restored(views[11],snap(11,0))
  a.keyboard.press('n');assert stats()['wear']==0
  clean=snap(11,0)
  a.keyboard.press('n');assert stats()['wear']==1
  changed=[diff(legacy,views[11])[1],diff(clean,views[11])[1],diff(legacy,clean)[1]]
  print('material delta',changed,flush=True)
  assert min(changed)>1
  assert all(stats()[k]==before[k] for k in ('position','clock','mode','view','paused','yaw','pitch'))
  channels=[]
  for j in [1,2,3]:
   a.keyboard.press('i');assert stats()['channel']==j
   channels.append(snap(11,0))
  assert all(diff(channels[i],channels[j])[1]>4 for i in range(3) for j in range(i))
  a.keyboard.press('c');assert stats()['channel']==0
  a.keyboard.press('c');assert stats()['channel']==3
  a.keyboard.press('i');restored(views[11],snap(11,0))
  a.evaluate("meridian.treatment('used',125)");assert stats()['wear']==1.25
  assert diff(views[11],snap(11,0))[1]>.3
  a.evaluate("meridian.treatment('used',100)")
  print('PASS material A/B, clean vs used, diagnostics, closeups, amount & exact return',flush=True)
  for i in [0,7,9]:
   full=views[i]
   a.evaluate('meridian.select('+str(i)+')')
   before=stats()
   a.keyboard.press('v');assert stats()['revision']=='old'
   old=snap(i,0)
   a.keyboard.press('v');assert stats()['revision']=='full'
   a.keyboard.press('x');assert stats()['revision']=='frame'
   bare=snap(i,0)
   a.keyboard.press('x');assert stats()['revision']=='full'
   assert diff(old,full)[1]>1 and diff(bare,full)[1]>1
   assert diff(bare,old)[1]>1
   restored(full,snap(i,0))
   assert all(stats()[k]==before[k] for k in ('position','clock','yaw','pitch','mode','paused','view'))
  print('PASS 3 versions, model vertices and normals, return to full skin at fixed time',flush=True)
  a.keyboard.press('Space')
  a.keyboard.press('r');a.keyboard.press('2')
  a.keyboard.down('w');a.evaluate('step(.09)');a.keyboard.up('w')
  assert stats()['position'][2]<18.2
  assert a.evaluate('collisionTest(0,38,1.62)')[1]<22
  assert a.evaluate('collisionTest(2,1,1.62)')!=[2,1]
  walk_y=stats()['position'][1]
  assert 1.21<walk_y<=1.62
  a.keyboard.press('f');a.keyboard.down('e');a.evaluate('step(.09)');a.keyboard.up('e')
  assert stats()['position'][1]>walk_y+.32
  a.mouse.move(360,162);a.mouse.down();a.mouse.move(394,180);a.mouse.up()
  assert abs(stats()['yaw'])>.02
  old=stats()
  a.keyboard.press('c')
  assert stats()['comp'] and stats()['paused'] and stats()['view']==0
  a.mouse.move(321,137);a.mouse.down();a.mouse.move(128,181);a.mouse.up()
  assert a.locator('#divider').evaluate('el=>el.style.left')=='25%'
  a.keyboard.press('Escape')
  assert old==stats()
  print('PASS movement, clearance, free flight, comparison slider and exact return',flush=True)
  a.keyboard.press('g')
  for fx in ['hasMirror','ao','atmo','lightFX']:
   e=a.locator('[data-uniform="'+fx+'"]');e.uncheck()
   assert diff(snap(0,0),h[0])[1]>.01,fx
   e.check()
  restored(snap(0,0),h[0])
  a.select_option('#quality','lo');assert a.evaluate('step().triangles')>1000
  a.keyboard.press('Escape');a.keyboard.press('m')
  a.wait_for_function('document.querySelector("#sound").getAttribute("aria-pressed")==="true"')
  a.keyboard.press('m')
  print('PASS four effects isolated and restored, quality select and Web Audio',flush=True)
  a.close()
  m=page(390,844,True);m.goto(url+'?test=1')
  m.evaluate('snap(0,0)');m.screenshot(path='../portrait.png')
  m.tap('#bayCompare');assert m.evaluate('meridian.stats().pair')
  m.tap('#refEnd');m.tap('#settings');m.tap('[data-work="17"]')
  assert m.evaluate('meridian.stats().view')==17
  m.tap('#lightCompare');assert m.evaluate('meridian.stats().pair')
  m.tap('#refEnd');m.tap('#settings');m.tap('[data-bay="16"]');assert m.evaluate('meridian.stats().view')==16
  m.evaluate('meridian.select(0)')
  m.tap('[data-finish=clean]');assert m.evaluate('meridian.stats().wear')==0
  m.tap('[data-finish=used]');assert m.evaluate('meridian.stats().wear')==1
  m.tap('#settings');m.tap('[data-inspect="11"]');assert m.evaluate('meridian.stats().view')==11
  m.evaluate('meridian.select(0)')
  m.tap('[data-revision=frame]');assert m.evaluate('meridian.stats().revision')=='frame'
  m.tap('[data-revision=old]');assert m.evaluate('meridian.stats().revision')=='old'
  m.tap('[data-revision=full]');assert m.evaluate('meridian.stats().revision')=='full'
  m.tap('#next');assert m.evaluate('meridian.stats().view')==1
  m.tap('#compare');m.evaluate('step()');m.screenshot(path='../compact.png')
  m.tap('#refEnd');m.tap('#prev')
  m.set_viewport_size({'width':844,'height':390})
  m.evaluate('step()');m.screenshot(path='../mobile.png')
  m.tap('#hide');m.tap('#restore')
  m.tap('#fly')
  for w,h in [(390,844),(375,667),(360,740),(640,360),(844,390),(1024,576),(1070,738),(1280,720)]:
   m.set_viewport_size({'width':w,'height':h})
   m.wait_for_timeout(80)
   assert m.evaluate('''()=>{let items=['camTools','bottom','model','brand','finish','looks','extra','compareTools'].map(id=>document.getElementById(id).getBoundingClientRect());return items.every((e,i)=>e.left>=0&&e.top>=0&&e.right<=innerWidth&&e.bottom<=innerHeight&&!items.slice(i+1).some(q=>e.left<q.right&&e.right>q.left&&e.bottom>q.top&&e.top<q.bottom))}'''),(w,h)
  m.set_viewport_size({'width':844,'height':390});m.tap('#fly')
  cd=m.context.new_cdp_session(m)
  def touch(kind,x,y):
   cd.send("Input.dispatchTouchEvent",{"type":kind,"touchPoints":[{"x":x,"y":y}] if kind!="touchEnd" else []})
  touch('touchStart',126,212);touch('touchMove',126,127);m.wait_for_timeout(75);m.evaluate('step(.09)');touch('touchEnd',126,127)
  assert m.evaluate('meridian.stats().position[2]')<18.3
  m.close()
  print('PASS portrait and landscape, touch buttons and virtual joystick',flush=True)
  a=page(512,288);a.goto(url)
  a.wait_for_function('meridian.stats().clock>.07')
  a.keyboard.press('Space');a.wait_for_function('meridian.stats().paused')
  old=stats()['clock'];a.wait_for_timeout(100);assert stats()['clock']==old
  a.keyboard.press('t');a.wait_for_function('meridian.stats().tour&&meridian.stats().clock>'+str(old+.05))
  a.keyboard.press('r');a.keyboard.press('h')
  assert not stats()['tour'] and a.locator('#hud').is_hidden()
  a.close();browser.close()
  assert not errors,errors
  print('PASS normal launch, real time animation, freeze, tour, HUD, zero console errors')
if __name__=='__main__':check()
