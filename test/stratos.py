"""Offline checks for the STRATOS and METROPOLIS builds. Use --city to select the night district. Set CHROME to the local browser."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,sys
city="--city" in sys.argv
dims=[(1440,810),(1024,576),(844,390),(740,360),(667,375),(568,320),(600,800),(430,932),(390,844),(375,667),(320,568)]
snap=os.getenv('SHOTS')
url=Path(os.getenv('APP','metropolis.html' if city else 'sky.html')).resolve().as_uri()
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
 assert js("meridian.version")=='1.37.0'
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
   if snap and w in [844,390,320,568] and state()['sky']:screen('menu'+str(w))
  p.set_viewport_size({'width':844,'height':390})
  state()
 s=state()
 assert s['sky'] and not s['ocean'] and s['mission']['total']==96 and not s['mission']['structures']
 assert not s['water'] and s['altitude']==4200 and s['weather']==('night' if city else 'clear')
 assert s['city']==city and s['cityLight']==city
 assert p.inner_text('#briefTitle')==('METROPOLIS' if city else 'STRATOS')
 layout()
 p.wait_for_timeout(500)
 if city:
  p.select_option('#sortieSelect','cityLight')
  assert not state()['cityLight'] and state()['mission']['total']==96
  p.select_option('#sortieSelect','cityLight')
  assert state()['cityLight']
  p.tap('#weather');assert state(.84)['weatherMix']==[0,0,0,1]
  p.tap('#weather');assert state(.84)['weatherMix']==[1,0,0,0]
 p.tap('#waterFx');assert not state()['flight']['enabled']
 p.tap('#weather');assert state(.84)['weatherMix']==[0,1,0,0]
 p.tap('#sail')
 s=state()
 assert s['cruise'] and s['sky'] and not s['mission'] and not s['water']
 assert p.input_value('#pilotCourse')==('metroFly' if city else 'fly')
 assert p.is_visible('#cloudSwitch') and not p.is_visible('#kiteLock')
 p.tap('#cloudSwitch');assert state()['flight']['enabled']
 p.tap('#cloudSwitch');assert not state()['flight']['enabled']
 p.tap('#duelTools');assert p.is_visible('#pilotAux')
 p.tap('#duelTools');assert not p.is_visible('#pilotAux')
 p.keyboard.down('w');state(.39);p.keyboard.down('x')
 a=state(.64);assert a['velocity']>54 and a['flight']['traces']>10
 p.keyboard.press('c')
 p.keyboard.press('.');c=state()
 assert c['flight']['enabled'] and a['flight']['traces']==c['flight']['traces'] and c['paused']
 p.keyboard.press('/');d=state();assert d['weatherMix']==[0,0,1,0]
 assert all(d[k]==a[k] for k in ['x','z','height','t','velocity','energy','yaw'])
 screen('boost')
 if city:
  # Match two decoded GPU frames at exactly the same paused pilot clock.
  def capture():
   return js('''()=>{pilotRender();const c=document.getElementById('view');
    const a=document.createElement('canvas');a.width=132;a.height=72;
    const g=a.getContext('2d');g.drawImage(c,0,0,a.width,a.height);
    const px=g.getImageData(0,0,a.width,a.height).data;
    let sum=0;for(let i=0;i<px.length;i+=4)sum+=px[i]+px[i+1]+px[i+2];
    return sum/3/132/72}''')
  lit=capture()
  p.keyboard.press(',');e=state()
  assert not e['cityLight'] and e['paused'] and e['weather']=='night'
  assert all(e[k]==d[k] for k in ['x','z','height','t','velocity','energy','yaw','flight'])
  dark=capture()
  screen('dark')
  p.select_option('#pilotCourse','cityLight')
  assert state()['cityLight'] and p.input_value('#pilotCourse')=='metroFly'
  restored=capture()
  print('City on / off / restored RGB means',lit,dark,restored,flush=True)
  assert lit>dark+3 and abs(lit-restored)<.5
 p.keyboard.press('c');p.keyboard.up('x');p.keyboard.up('w')
 p.keyboard.down('Space');s=state(.42);p.keyboard.up('Space')
 assert 4205<s['altitude']<=4228
 p.keyboard.press('/');state(.55)
 p.keyboard.press('/');s=state(.1)
 assert s['weather']=='clear' and s['weatherMix'][3]>.05
 screen('air')
 for i in range(55):
  if state(.06)['landings']:break
 s=state(.16)
 assert s['altitude']==4200 and s['flight']['catches']==1 and s['flight']['returning']
 screen('flare')
 s=state(4)
 assert s['energy']==1 and not s['flight']['traces'] and not s['flight']['returning']
 for w,h in [(568,320),(390,844),(844,390)]:
  p.set_viewport_size({'width':w,'height':h})
  state();p.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
  assert p.is_visible('#pilotHeight') and p.is_visible('#verticalRate')
  if snap:screen('flight'+str(w))
 print('11 viewports / touch launch / boost / interrupt / cruise recovery / vapour A/B OK',flush=True)
 p.keyboard.press('r');assert not state()['flight']['catches']
 def select(key):p.select_option('#pilotCourse',key,force=True)
 if city:
  select('metro');p.tap('#environment')
  assert not state()['city'] and state()['sky'] and p.inner_text('#briefTitle')=='STRATOS'
 else:select('sky')
 p.tap('#environment')
 assert state()['ocean'] and not state()['sky'] and state()['water']
 p.tap('#environment')
 assert not state()['ocean'] and not state()['sky'] and state()['mission']['structures']
 assert not state()['weather'] and not p.is_visible('#weather')
 p.select_option('#sortieSelect','metro' if city else 'sky',force=True)
 assert state()['city']==city
 assert state()['sky'] and not state()['water']
 p.tap('#sortieWatch');state(2.5);screen('wave')
 if city:
  assert state()['city'] and state()['demo']
  p.keyboard.press(',');assert not state()['cityLight'] and state()['demo']
  p.keyboard.press(',');assert state()['cityLight'] and state()['demo']
 select('climate-rain');s=state(56.7)
 r=s['mission']['report']
 print('03',r,flush=True)
 assert r['win'] and r['rank']=='S' and r['kills']==96 and abs(r['time']-56.575)<.01
 p.tap('#sortieBack');p.tap('#sortieSwap')
 p.select_option('#sortieSelect','climate-night',force=True);state(1)
 p.tap('#sortieWatch');state(3.3);screen('luna')
 state(16.85);screen('break')
 assert js('orreryPieces()')[0]>0
 s=state(4.8);screen('clear')
 r=s['mission']['report']
 print('04',r,js('orreryPieces()'),flush=True)
 assert r['win'] and r['rank']=='S' and abs(r['time']-19.342)<.01 and js('orreryPieces()')==[0,0]
 assert state()['city']==city
 if city:
  p.tap('#sortieBack');select('rival')
  s=state(.17);assert s['city'] and s['sky'] and not s['mission']
  print('Rival, lighting A/B, city / island / ocean / deck / city OK',flush=True)
 assert not err,err
 b.close()
