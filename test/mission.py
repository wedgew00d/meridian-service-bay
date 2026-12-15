"""Offline playthrough of Operation BREAKWATER with browser input."""
import os
from pathlib import Path as P
from playwright.sync_api import sync_playwright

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
 p.goto(url+'?test=1&openExternalBrowser=1')
 js('meridian.pilot.enter()')
 assert js('meridian.version')=='1.24.1'
 a=step(30);assert a['t']==0 and a['mission']['phase']=='brief' and a['width']==320
 p.wait_for_timeout(550)
 bad=layout('brief')
 p.keyboard.press('Enter')
 assert not show('sortieMenu')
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
 p.tap('#sortieWatch');a=step(16.9)
 assert a['demo'] and a['mission']['phase']=='alarm' and a['mission']['kills']==9 and show('sortieCall')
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
 assert a['mission']['report']['rank']=='S' and a['mission']['report']['cuts']==7
 assert show('sortieResult') and not show('aceEnd') and p.inner_text('#finalKills')=='9 / 9'
 p.wait_for_timeout(560)
 bad+=layout('report')
 p.tap('#sortieAgain');a=step()
 assert not a['demo'] and a['mission']['kills']==0 and a['duel']['hp']==120 and not a['rival']
 p.tap('#pilotDemo');a=step(7.46); assert a['demo'] and a['mission']['group']==1
 p.tap('#pilotDemo');a=step(.02)
 assert not a['demo'] and a['mission']['kills']>=3 and not a['charge']
 p.select_option('#pilotCourse','training');a=step()
 assert not a['mission'] and not a['duel'] and a['width']==208
 p.select_option('#pilotCourse','mission');assert show('sortieLaunch')
 for course,width in [('compact',208),('rival',320),('classic',208),('field',208),('duel',208)]:
  p.select_option('#sortieSelect' if show('sortieSelect') else '#pilotCourse',course)
  a=step(.03);assert not a['mission'] and a['width']==width and p.input_value('#pilotCourse')==course,(course,a['width'])
 p.select_option('#pilotCourse','mission');js(mock)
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
