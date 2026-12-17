"""Ground presets, same-frame inspection, movement, occlusion and both operations.
Set APP and CHROME to test the delivered file with an installed Chromium.
"""
from pathlib import Path as P
from playwright.sync_api import sync_playwright
import os

url=P(os.getenv('APP','city-front.html')).resolve().as_uri()
out=os.getenv('SHOTS')
def unchanged(a,b):
 for k in ('x','z','t','height','yaw','velocity','energy','focus','shots','beams','hits','demo','cruise','state','paused'):
  assert a[k]==b[k],(k,a[k],b[k])
 for k in ('demolished','falling','impacts','props','level','landings','wallShots','blocked'):
  assert a['street'][k]==b['street'][k],k

with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),
  args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':844,'height':390},has_touch=True,is_mobile=True)
 err=[]
 p.on('pageerror',lambda e:err.append(str(e)))
 p.on('console',lambda m:err.append(m.text[:900]) if m.type=='error' else None)
 p.set_default_timeout(120000)
 p.route('https://**',lambda r:r.abort())
 p.goto(url+'?test=1&weather=rain&openExternalBrowser=1')
 p.evaluate("meridian.pilot.enter()")
 def go(t=0):
  return p.evaluate('(t)=>pilotStep(t)',t)
 def render(label):
  pix=p.evaluate("""()=>{
   pilotRender()
   let a=document.createElement('canvas');a.width=128;a.height=72;
   let g=a.getContext('2d');g.drawImage(document.getElementById('view'),0,0,128,72)
   return Array.from(g.getImageData(0,0,128,72).data)
  }""")
  if out:p.screenshot(path=str(P(out)/(label+'.jpg')),quality=92)
  assert not err,err
  return pix
 def choose(name):
  a=go();p.select_option('#pilotCourse','climate-'+name,force=True);s=go()
  unchanged(a,s);assert s['weather']==name
  return s
 def tap(key):p.keyboard.press(key)
 def select(key):p.select_option('#pilotCourse',key,force=True)
 def hold(*keys):
  for k in keys:p.keyboard.down(k)
 def release(*keys):
  for k in keys:p.keyboard.up(k)
 def fx(state):return state['street']['weatherFX']
 states=('clear','sunset','night','rain')
 assert p.evaluate('meridian.version')=='1.39.0'
 assert go()['front'] and go()['weatherMix']==[0,0,0,1]
 assert p.is_visible('#weather') and '15:08' in p.inner_text('#briefCode')
 assert not p.eval_on_selector('#briefSeaChoices','e=>e.disabled')
 p.tap('#weather');assert go()['weather']=='clear' and 0<go(.42)['weatherMix'][0]<1
 assert go(.56)['weatherMix']==[1,0,0,0]
 for key,clock in zip(states,['10:40','17:52','22:16','15:08']):
  p.select_option('#sortieSelect','climate-'+key,force=True)
  s=go(.85)
  assert s['weather']==key and max(s['weatherMix'])==1 and clock in p.inner_text('#briefCode')
  assert p.input_value('#sortieSelect')=='' and p.input_value('#pilotCourse')=='skyway'
  for w,h in [(1440,810),(1024,576),(844,390),(740,360),(667,375),(568,320),(600,800),(430,932),(390,844),(375,667),(320,568)]:
   p.set_viewport_size({'width':w,'height':h});go()
   p.evaluate('()=>new Promise(f=>requestAnimationFrame(()=>requestAnimationFrame(f)))')
   ok=p.evaluate("""()=>{
    const row=[...document.querySelectorAll('#sortieMenu footer button')].filter(e=>e.offsetWidth)
    return row.includes(document.querySelector('#weather'))&&row.every((e,i)=>{
     const r=e.getBoundingClientRect();
     return r.left>=0&&r.right<=innerWidth+.5&&r.bottom<=innerHeight+.5&&r.width>=34&&e.scrollWidth<=e.clientWidth+2&&(!i||row[i-1].getBoundingClientRect().right<=r.left+.2)
    })
   }""")
   assert ok,(w,h,key)
   if w==320 and key=='sunset':render('weather-narrow')
 print('4 clocks, 44 layouts, brief selector and touch cycle OK',flush=True)
 p.set_viewport_size({'width':844,'height':390});go()
 p.tap('#sail');assert go()['cruise'] and go()['weather']=='rain'
 hold('w','x');s=go(.55);assert fx(s)['spray']>0 and s['velocity']>48
 tap('c');release('x','w')
 assert go()['paused']
 images={}
 for name in states:
  s=choose(name)
  assert s['weatherMix'][states.index(name)]==1 and p.input_value('#pilotCourse')=='frontRide'
  assert bool(fx(s)['lamps'])==(name!='clear') and bool(fx(s)['spray'])==(name=='rain')
  images[name]=render('same-'+name)
 def diff(a,b):return sum(abs(i-j) for i,j in zip(a,b))/len(a)
 for i,name in enumerate(states):
  for prior in states[:i]:
   assert diff(images[name],images[prior])>7,(name,prior)
 tap('.');assert not fx(go())['lamps']
 tap('.');assert fx(go())['lamps']>0
 tap('/');a=go();assert a['weather']=='clear' and a['paused']
 assert diff(images['clear'],render('same-return'))<.16
 tap('c');tap('r');hold('w','x')
 tap('/');s=go(.48)
 assert s['weather']=='sunset' and 0<s['weatherMix'][1]<1 and s['velocity']>45
 tap('/');a=go();unchanged(s,a);assert a['weatherMix']==s['weatherMix']
 assert go(1.45)['weatherMix']==[0,0,1,0]
 tap('/');s=go(1.44)
 assert s['weatherMix']==[0,0,0,1] and fx(s)['spray']>0
 release('w','x');tap('r')
 # Let the boost coast into the shadow. Holding it to the centre
 # and only then releasing would carry the rig all the way past the deck.
 hold('d','x');go(.32);release('d','x');s=go(.45)
 assert 532.5<s['x']<549.5 and fx(s)['sheltered'],(s['x'],fx(s))
 s=go(.72);assert fx(s)['sheltered'] and fx(s)['spray']==0
 render('covered')
 tap('r');hold('Space');s=go(.8);release('Space')
 assert s['height']>5 and fx(s)['spray']==0
 for _ in range(120):
  s=go(.05)
  if s['landings']:break
 assert s['landings'] and fx(s)['spray']>0,(s['landings'],fx(s))
 render('landing')
 print('Paused captures, interrupted transition, boost, cover, airborne and landing spray OK',flush=True)
 select('breach');go(.29)
 p.mouse.move(469,180);p.mouse.down();go(1.75);p.mouse.up();s=go(.61)
 assert s['street']['falling']==1
 tap('c');choose('night');render('night-breach');choose('rain');render('rain-breach')
 tap('c');s=go(3.6)
 assert s['street']['demolished']==1 and s['street']['props']>=3
 tap('c');choose('sunset');tap('c')
 tap('r');s=go(.27);assert s['weather']=='sunset' and s['street']['demolished']==0
 select('front');p.tap('#environment')
 assert go()['city'] and go()['weather']=='night'
 p.select_option('#sortieSelect','front',force=True);assert go()['weather']=='sunset'
 print('Damaged state, retry and return from the upper city OK',flush=True)
 p.tap('#sortieWatch');s=go(2.4);assert s['demo']
 choose('night');go(1.5);render('night-03')
 choose('rain');go(2.1);render('rain-03')
 s=go(60);r=s['mission']['report']
 assert r['win'] and r['kills']==96 and abs(r['time']-59.475)<.01
 print('03',r,flush=True)
 p.tap('#sortieBack');p.tap('#sortieSwap')
 assert go()['weather']=='rain'
 p.tap('#sortieWatch');go(3.3);render('rain-04')
 choose('night');go(2.2);render('night-04')
 r=go(23)['mission']['report']
 assert r['win'] and abs(r['time']-19.35)<.01 and p.evaluate('orreryPieces()')==[21,116]
 print('04',r,flush=True)
 p.tap('#sortieBack');p.emulate_media(reduced_motion='reduce')
 p.tap('#weather');assert go()['weatherMix']==[0,0,0,1]
 assert not err,err
 print('CITY FRONT ground weather OK',flush=True)
 b.close()
