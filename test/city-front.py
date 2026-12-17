"""Check the offline CITY FRONT build in desktop and mobile layouts. Set CHROME to the local browser."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
dims=[(1440,810),(1024,576),(844,390),(740,360),(667,375),(568,320),(600,800),(430,932),(390,844),(375,667),(320,568)]
snap=os.getenv('SHOTS')
url=Path(os.getenv('APP','city-front.html')).resolve().as_uri()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':844,'height':390},has_touch=True)
 p.set_default_timeout(120000)
 err=[]
 p.on('pageerror',lambda e:err.append(str(e)))
 p.on('console',lambda m:err.append(m.text[:500]) if m.type=='error' else None)
 p.route('https://**',lambda r:r.abort())
 js=p.evaluate
 p.goto(url+'?test=1&openExternalBrowser=1')
 js('meridian.pilot.enter()')
 assert js("meridian.version")=='1.38.1'
 def state(t=0):
  return js('(time)=>pilotStep(time)',t)
 def screen(name):
  js("pilotRender()")
  if snap:p.screenshot(path=snap+'/'+name+'.jpg',quality=94)
 def layout():
  for w,h in dims:
   p.set_viewport_size({'width':w,'height':h})
   state()
   p.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
   bad=js("""()=>{
    const issues=[],items=[...document.querySelectorAll('#sortieMenu header,#sortieMenu article,#sortieMenu footer')].filter(e=>e.offsetWidth);
    for(const [i,a] of items.entries()){
     const r=a.getBoundingClientRect();
     for(const b of items.slice(i+1)){
      const s=b.getBoundingClientRect();
      if(Math.min(r.bottom,s.bottom)-Math.max(r.top,s.top)>1)issues.push([a.id||a.tagName,b.id||b.tagName])
     }
     for(const e of a.querySelectorAll('button,.pick,h1,small,strong')){
      if(!e.offsetWidth)continue;
      const t=e.getBoundingClientRect();
      if(t.x<0||t.right>innerWidth+.5||t.top<0||t.bottom>innerHeight+.5||e.scrollWidth>e.clientWidth+2)issues.push([e.id||e.tagName,Math.round(t.right),e.scrollWidth,e.clientWidth])
     }
    }return issues
   }""")
   if bad:print('layout',w,h,bad,flush=True)
   err.extend((w,h,x) for x in bad)
   if snap and w in [844,390,320,568] and state()['front']:screen('menu'+str(w))
  p.set_viewport_size({'width':844,'height':390})
  state()
 s=state()
 assert s['front'] and s['streetDetail'] and not s['sky'] and not s['ocean']
 assert s['width']==s['depth']==1200 and s['x']==500 and s['z']==386
 assert s['weather']=='clear' and not s['water'] and not s['flight']
 assert s['mission']['total']==96 and not s['mission']['structures']
 assert not p.is_visible('#weather') and p.inner_text('#briefTitle')=='CITY FRONT'
 layout()
 print('Layout measured across 11 viewport sizes',flush=True)
 p.tap('#waterFx');assert not state()['streetDetail']
 p.tap('#sail');s=state()
 assert s['cruise'] and not s['mission'] and s['front'] and not s['streetDetail']
 assert p.input_value('#pilotCourse')=='frontRide'
 assert p.is_visible('#cloudSwitch') and not p.is_visible('#kiteLock')
 p.tap('#cloudSwitch');assert state()['streetDetail']
 p.keyboard.down('w');state(.375);p.keyboard.down('x')
 a=state(.45);assert a['velocity']>54 and a['z']<360
 p.keyboard.press('c');screen('boost')
 def capture():
  return js("""()=>{pilotRender();const c=document.getElementById('view');
   const a=document.createElement('canvas');a.width=144;a.height=80;
   const g=a.getContext('2d');g.drawImage(c,0,0,a.width,a.height);
   return Array.from(g.getImageData(0,0,a.width,a.height).data)}""")
 on=capture()
 assert state()['deepTrees']
 p.keyboard.press(',');old=state()
 assert not old['deepTrees'] and old['paused'] and old['streetDetail']
 assert all(old[k]==a[k] for k in ['x','z','height','t','velocity','energy','yaw'])
 classic=capture()
 p.keyboard.press(',');assert state()['deepTrees']
 again=capture()
 diff=lambda x,y:sum(abs(i-j) for i,j in zip(x,y))/len(x)
 print('Zelkova RGBα change and restore',diff(on,classic),diff(on,again),flush=True)
 assert diff(on,classic)>.07 and diff(on,again)<.12
 p.keyboard.press('.');c=state()
 assert not c['streetDetail'] and c['paused']
 assert all(c[k]==a[k] for k in ['x','z','height','t','velocity','energy','yaw'])
 off=capture()
 p.keyboard.press('.');assert state()['streetDetail']
 restored=capture()
 print('Street detail RGBα change and restore',diff(on,off),diff(on,restored),flush=True)
 assert diff(on,off)>.1 and diff(on,restored)<.12
 p.keyboard.up('x');p.keyboard.up('w');p.keyboard.press('c')
 p.keyboard.down('w');p.keyboard.down('x');state(1.3)
 p.keyboard.down('Space');s=state(.36);p.keyboard.up('Space')
 assert 4<s['height']<=28
 screen('jump')
 s=state(3.16);print('Underpass',s['z'],s['height'],flush=True);assert s['z']<137 and s['height']<.1
 screen('after')
 p.keyboard.up('w');p.keyboard.up('x')
 p.keyboard.press('r')
 p.keyboard.down('a');p.keyboard.down('x')
 s=state(1.13)
 print('First facade',s['x'],s['z'],flush=True)
 assert 460<s['x']<463
 p.keyboard.up('a');p.keyboard.up('x')
 p.keyboard.press('r')
 p.keyboard.down('Space');state(.875)
 p.keyboard.down('a');p.keyboard.down('x');state(.25)
 for key in ('a','x','Space'):p.keyboard.up(key)
 s=state(1.8)
 assert s['street']['level']=='roof' and 20<s['height']<21
 assert s['street']['landings']==1 and .1<s['street']['boom']<.95
 s=state(4);print('Roof, settled soles',s['low'],flush=True)
 assert min(s['low'])>s['height']-.1
 screen('pad')
 p.keyboard.press('r')
 p.keyboard.down('Space');p.keyboard.down('d');state(3)
 p.keyboard.up('d');p.keyboard.up('Space')
 s=state(1.12)
 print('Road deck',s['street'],flush=True)
 assert s['street']['level']=='road' and 23<s['height']<24
 s=state(4);print('Viaduct, settled soles',s['low'],flush=True)
 assert min(s['low'])>s['height']-.1
 screen('road')
 for w,h in [(568,320),(390,844),(844,390)]:
  p.set_viewport_size({'width':w,'height':h});state()
  if snap:screen('field'+str(w))
 def select(key):p.select_option('#pilotCourse',key,force=True)
 select('breach')
 assert state()['street']['breach'] and state()['street']['damage']
 p.mouse.move(469,180);p.mouse.down();s=state(1.75);p.mouse.up()
 assert s['street']['impacts']>4 and not s['street']['falling']
 s=state(.72);assert s['street']['falling']==1 and s['beams']==1
 screen('collapse')
 s=state(3.48);assert s['street']['demolished']==1 and s['street']['props']>=3
 screen('smoke')
 p.keyboard.down('w');p.keyboard.down('x');s=state(1.1)
 assert s['x']<449
 p.keyboard.up('w');p.keyboard.up('x');screen('fire')
 p.keyboard.press('r');s=state(.21)
 assert s['x']==499 and s['street']['props']==s['street']['demolished']==0
 screen('repaired')
 print('Breach replay, drive through rubble and reset OK',flush=True)
 select('front');p.tap('#environment')
 assert not state()['front'] and state()['city'] and state()['sky'] and state()['weather']=='night'
 p.tap('#environment');assert state()['sky'] and not state()['city']
 p.tap('#environment');assert state()['ocean'] and not state()['sky'] and state()['water']
 p.tap('#environment');assert state()['mission']['structures'] and not state()['ocean']
 p.select_option('#sortieSelect','front',force=True);s=state()
 assert s['front'] and s['weather']=='clear' and s['mission']['total']==96
 print('Touch launch / boost / jump / streets / switching all five stages OK',flush=True)
 p.tap('#sortieWatch');s=state(2.4);screen('wave')
 assert s['demo'] and s['mission']['kills']>0
 s=state(9.35)
 assert s['mission']['phase']=='transit'
 assert '中央広場' in p.inner_text('#skyWaypoint')
 screen('nav')
 s=state(6.1);assert s['mission']['group']==1
 screen('plaza')
 s=state(28);screen('port')
 assert s['mission']['kills']==96
 assert s['street']['blocked']>0 and s['street']['wallShots']>0
 s=state(19);r=s['mission']['report']
 print('03',r,flush=True)
 assert r['win'] and r['kills']==96
 p.tap('#sortieBack');p.tap('#sortieSwap')
 p.tap('#sortieWatch');state(3.3);screen('ring')
 state(16.85);screen('break')
 assert js('orreryPieces()')[0]>0
 s=state(5.15);r=s['mission']['report']
 print('04',r,js('orreryPieces()'),flush=True)
 # Keep the wreck on solid ground, just as in the deck encounter.
 assert r['win'] and js('orreryPieces()')==[21,116]
 p.tap('#sortieBack');state()
 assert js('orreryPieces()')==[0,0]
 select('rival');s=state(.2)
 assert s['front'] and s['rival'] and not s['mission']
 select('front')
 p.keyboard.press('Enter');s=state(1.1)
 assert not s['demo'] and s['focus']>=0
 p.mouse.move(448,191);p.mouse.down();a=state(1.25);p.mouse.up()
 assert a['shots']>0 and a['hits']>0
 print('Manual sortie, main shots / hits',a['shots'],a['hits'],flush=True)
 select('eclipse')
 js(Path('test/pulse.py').read_text().split('mock="""')[1].split('"""')[0])
 def pad(t,b):return js('args=>input(args)',[b,[0,0,0,0],t])
 pad(.02,[]);s=pad(.02,[0])
 assert s['gamepad']=='DS4' and s['front'] and s['focus']==0
 pad(.05,[]);assert pad(.02,[10])['focus']==1
 pad(.08,[]);assert pad(.25,[2])['shots']>0
 print('Virtual DS4 launch / L3 / square OK',flush=True)
 assert not err,err
 print('CITY FRONT OK',flush=True)
 b.close()
