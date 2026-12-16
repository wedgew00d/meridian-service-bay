"""Offline playthrough of BREAKWATER, RIPTIDE and SKYWAY with browser input."""
import math,os
from pathlib import Path as P
from playwright.sync_api import sync_playwright

sky=os.getenv('SKYWAY')=='1'
rush=os.getenv('RUSH')=='1'
count=18 if rush else 9
course='rush' if rush else 'mission'
sizes=[(1440,810),(1120,630),(990,660),(960,540),(844,390),(667,375),(568,320),(640,360),
       (600,800),(430,932),(390,844),(375,667),(320,568)]
mock=P('test/pulse.py').read_text().split('mock="""')[1].split('"""')[0]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':1120,'height':630},has_touch=True)
 p.set_default_timeout(60000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text[:440]) if m.type=='error' else None)
 p.route('https://**',lambda r:r.abort())
 url=P(os.getenv('APP','motion.html')).resolve().as_uri()
 js=p.evaluate
 def step(t=0):return js('t=>pilotStep(t)',t)
 def show(name):return p.locator('#'+name).is_visible()
 def resize(w,h):p.set_viewport_size({'width':w,'height':h});step(.00001)
 def layout(state):
  bad=[]
  boxes=['#sortieMenu header','#sortieMenu footer','#sortieBrief','#sortieResult'] if state!='combat' else ['#guardHud','#cueBand','#aceHud','#kiteRack','#courseBox','.pnav','.pbrand','#cockpit .pad.left','#cockpit .pad.right','#cockpit .track']
  if state=='combat':boxes+=['#skyGuide']
  for w,h in sizes:
   resize(w,h)
   errors=js("""names=>{
    const fail=[],all=names.map(id=>[id,document.querySelector(id).getBoundingClientRect()]).filter(v=>v[1].width);
    for(const [i,[id,b]] of all.entries()){
     if(b.x<-.6||b.right>innerWidth+.6||b.y<-.6||b.bottom>innerHeight+.6)fail.push(id);
     for(const [j,c] of all.slice(i+1)){
      if(Math.min(b.right,c.right)-Math.max(b.x,c.x)>1&&Math.min(b.bottom,c.bottom)-Math.max(b.y,c.y)>1)fail.push([id,j]);
     }
    }
    return fail
   }""",boxes)
   if errors:bad.append((w,h,errors))
  print(state,'layout',bad,flush=True)
  resize(844,390)
  return bad
 # Count actual WebGL program links independently of CPU or GPU timing.
 p.add_init_script("""window.links=0;
 const gl=WebGL2RenderingContext.prototype, link=gl.linkProgram;
 gl.linkProgram=function(program){window.links++; return link.call(this,program)};""")
 p.goto(url+'?test=1&openExternalBrowser=1&entry=classic'+('&course=skyway' if sky else '&course='+course))
 js('meridian.pilot.enter()')
 assert js('meridian.version')=='1.31.0'
 if sky:
  a=step(30);m=a['mission']
  assert a['t']==0 and m['phase']=='brief' and m['wide'] and m['total']==96
  assert a['width']==640 and a['depth']==960 and p.input_value('#pilotCourse')=='skyway'
  assert p.inner_text('#briefTitle')=='SKYWAY'
  p.wait_for_timeout(550)
  bad=layout('brief')
  assert m['formation'] and show('formation') and show('inspectWing')
  p.tap('#formation')
  assert step()['mission']['formation'] is None and not show('inspectWing')
  p.tap('#formation')
  assert step()['mission']['formation']['roles'][0]=='WARDEN'
  p.tap('#formation') # identical reference route to v1.28.0
  assert show('switchApron') and p.get_attribute('#switchApron','aria-pressed')=='true'
  assert show('facilities') and m['structures']['broken']==0
  p.tap('#facilities');assert step()['mission']['structures'] is None
  assert 'OFF' in p.inner_text('#facilities')
  p.tap('#facilities');assert step()['mission']['structures']['broken']==0
  p.tap('#switchApron');assert '旧' in p.inner_text('#switchApron')
  p.keyboard.press('0');assert '暁' in p.inner_text('#switchApron')
  p.keyboard.press('Enter')
  assert step()['mission']['live']==24
  for target in range(1,24):
   p.keyboard.press('y');assert step(.01)['focus']==target
  p.keyboard.press('r')
  p.mouse.move(420,200);p.mouse.down();a=step(1.8);p.mouse.up()
  assert a['mission']['kills'] and a['attackHeld']
  bad+=layout('combat')
  p.keyboard.press('r')
  p.tap('#pilotDemo')
  a=step(9.6);assert a['mission']['phase']=='transit' and show('skyGuide')
  assert show('skyBlip') and 'B 区' in p.inner_text('#skyWaypoint')
  p.keyboard.press('c')
  def shot():
   return js("()=>{pilotRender();return document.getElementById('view').toDataURL('image/jpeg',.82)}")
  before=shot()
  assert a['mission']['structures']['rams']>=1
  totals=a['mission']['structures']
  p.keyboard.press('0');classic=shot()
  assert a['t']==step()['t'] and before!=classic
  assert step()['mission']['structures']==totals
  p.keyboard.press('0');assert a['t']==step()['t']
  p.keyboard.press('c')
  assert str(math.ceil(a['mission']['distance']-66))+' m' in p.inner_text('#skyWaypoint')
  bad+=layout('combat')
  p.tap('#pilotDemo');assert not step()['demo']
  p.keyboard.down('w');a=step(1);p.keyboard.up('w')
  assert a['mission']['cruise']>.8 and a['velocity']>80
  p.keyboard.press('r');p.tap('#pilotDemo')
  a=step(14.3);assert a['mission']['group']==1 and a['mission']['wrecks']>=24 and not show('skyGuide')
  a=step(6.88);assert a['mission']['phase']=='transit' and show('skyGuide')
  assert 'C 区' in p.inner_text('#skyWaypoint') and '右へ旋回' in p.inner_text('#skyDrive')
  assert js("document.querySelector('#skyGuide').classList.contains('outside')")
  a=step(5.82);assert a['mission']['live']==48 and a['mission']['kills']==48
  assert p.locator('.map i:visible').count()==48
  assert p.locator('.kitePick:visible').count()<=7
  js('''()=>{window.batchCounts=[];const g=WebGL2RenderingContext.prototype,draw=g.drawElementsInstanced;
    g.drawElementsInstanced=function(...args){batchCounts.push(args[4]);return draw.apply(this,args)}}''')
  js('pilotRender()')
  links=js('window.links')
  assert links>0
  a=step(14.4)
  assert a['mission']['phase']=='alarm' and a['mission']['kills']==96 and show('sortieCall')
  assert a['mission']['wrecks']>=48
  assert a['mission']['incoming']['brake']<0 and a['focus']==-1 and not a['rival']
  counts=js('()=>{batchCounts=[];pilotRender();return batchCounts}')
  assert counts.count(48)>=15,counts
  print('48 hulls / instanced draws including reflections',counts.count(48),flush=True)
  a=step(.54)
  flight=a['mission']['incoming']
  assert flight['brake']>0 and flight['y']<1.1 and a['focus']==-1 and not a['rival']
  js('pilotRender()')
  a=step(1.86);assert a['mission']['phase']=='boss' and a['rival']['ai']=='tactical'
  js('pilotRender()')
  assert links==js('window.links'),'Unexpected late shader link'
  a=step(14);r=a['mission']['report']
  print('03',r,a['mission']['structures'],flush=True)
  assert a['mission']['structures']['rams']>=4 and a['mission']['structures']['towers']>=1
  assert r['win'] and r['best']==48 and r['kills']==96 and r['rank']=='S'
  assert show('sortieResult') and '70秒' in p.inner_text('#rankNote')
  p.wait_for_timeout(570)
  bad+=layout('report')
  p.tap('#sortieAgain');a=step()
  assert not a['demo'] and a['mission']['live']==24 and a['mission']['wrecks']==0
  assert a['mission']['structures']['broken']==0
  for course,total in [('mission',9),('rush',18),('skyway',96)]:
   p.select_option('#sortieSelect' if show('sortieSelect') else '#pilotCourse',course)
   a=step();assert a['mission']['total']==total and a['depth']==(960 if total==96 else 320)
  js(mock)
  def pad(t,b):return js('args=>input(args)',[b,[0,0,0,0],t])
  pad(.02,[]);a=pad(.02,[0])
  assert a['mission']['phase']=='sweep' and a['gamepad']=='DS4'
  pad(.02,[]);a=pad(.31,[2]);assert a['shots']>0
  assert not errors,errors
  assert not bad,bad
  print('SKYWAY controls, cruise, handoff, rendering, retry and mode switch OK')
  b.close();raise SystemExit(0)
 a=step(30);assert a['t']==0 and a['mission']['phase']=='brief' and a['width']==320
 assert a['mission']['rush']==rush and a['mission']['total']==count
 assert p.input_value('#pilotCourse')==course
 assert p.inner_text('#briefTitle')==('RIPTIDE' if rush else 'BREAKWATER')
 p.wait_for_timeout(550)
 bad=layout('brief')
 p.keyboard.press('Enter')
 assert not show('sortieMenu')
 if rush:
  assert len(step()['arena']['units'])==6
  for target in [1,2,3,4,5,0]:
   p.keyboard.press('y');assert step(.01)['focus']==target
  p.keyboard.press('r')
 p.mouse.move(405,200);p.mouse.down();a=step(1.78)
 assert a['mission']['kills']>=1 and a['attackHeld'] and a['focus']>0
 p.mouse.up()
 bad+=layout('combat')
 p.keyboard.press('c');a=step(0);assert a['paused'] and step(3)['t']==a['t']
 p.keyboard.press('c');p.keyboard.press('r')
 a=step(24)
 assert a['mission']['phase']=='failed' and a['mission']['report']['kills']==0
 assert show('sortieResult') and not show('offlineHull')
 p.tap('#sortieBack');assert show('sortieLaunch')
 p.tap('#sortieWatch')
 if rush:
  a=step(1.92);assert a['mission']['kills']>=4 and a['mission']['peak']==3
  a=step(3.61);assert a['mission']['pierced']==2 and a['mission']['kills']==12
  assert '貫通' in p.inner_text('#killNote')
  a=step(6.12);assert a['mission']['relays']==5 and a['mission']['best']==18
 else:a=step(16.9)
 assert a['demo'] and a['mission']['phase']=='alarm' and a['mission']['kills']==count and show('sortieCall')
 assert not a['rival'] and all(u['state']=='out' for u in a['arena']['units'])
 js('pilotRender()')
 links=js('window.links')
 assert links>0
 a=step(1.8)
 assert a['mission']['phase']=='boss'
 js('pilotRender()')
 assert js('window.links')==links,'CARMINE linked a shader during the intrusion'
 a=step(1.2)
 assert a['rival']['ai']=='tactical' and a['duel']['cuts']>0 and a['mission']['phase']=='boss'
 js('pilotRender()');a=step(13.4)
 assert a['mission']['report']['rank']=='S' and a['mission']['report']['cuts']==(6 if rush else 7)
 assert show('sortieResult') and not show('aceEnd') and p.inner_text('#finalKills')==f'{count} / {count}'
 p.wait_for_timeout(560)
 bad+=layout('report')
 p.tap('#sortieAgain');a=step()
 assert not a['demo'] and a['mission']['kills']==0 and a['duel']['hp']==120 and not a['rival']
 p.tap('#pilotDemo');a=step(4.75 if rush else 7.46); assert a['demo'] and a['mission']['group']==1
 p.tap('#pilotDemo');a=step(.02)
 assert not a['demo'] and a['mission']['kills']>=3 and not a['charge']
 p.select_option('#pilotCourse','training');a=step()
 assert not a['mission'] and not a['duel'] and a['width']==208
 p.select_option('#pilotCourse','mission');assert show('sortieLaunch')
 for course,width in [('compact',208),('rival',320),('classic',208),('field',208),('duel',208)]:
  p.select_option('#sortieSelect' if show('sortieSelect') else '#pilotCourse',course)
  a=step(.03);assert not a['mission'] and a['width']==width and p.input_value('#pilotCourse')==course,(course,a['width'])
 p.select_option('#pilotCourse','mission')
 if rush:
  assert not step()['mission']['rush']
  p.select_option('#sortieSelect','rush');assert step()['mission']['rush']
 js(mock)
 def pad(t,b):return js('args=>input(args)',[b,[0,0,0,0],t])
 pad(.02,[]);a=pad(.02,[0])
 assert a['mission']['phase']=='sweep' and a['gamepad']=='DS4'
 pad(.02,[]);a=pad(.31,[2]);assert a['shots']>0
 pad(24,[]);assert show('sortieResult')
 a=pad(.03,[0]);assert a['duel']['hp']==120 and a['mission']['phase']=='sweep'
 print('Keyboard, mouse, touch, victory, loss, retry, takeover, old courses and simulated DS4 OK',flush=True)
 assert not errors,errors
 assert not bad,bad
 b.close()
