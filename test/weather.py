"""Live WebGL, same-frame controls, brief and mid-fight weather.
CHROME is Chromium, APP may point at the downloaded offline HTML.
"""
from pathlib import Path as P
from playwright.sync_api import sync_playwright
import os
url=P(os.getenv('APP','ocean.html')).resolve().as_uri()
errors=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':844,'height':390},has_touch=True)
 p.set_default_timeout(120000)
 p.on('console',lambda m:errors.append(m.text[:450]) if m.type=='error' else None)
 p.on('pageerror',lambda e:errors.append(str(e)[:360]))
 p.route('https://**',lambda r:r.abort())
 p.goto(url+'?test=1&weather=rain&openExternalBrowser=1')
 p.evaluate('meridian.pilot.enter()')
 def go(t=0):return p.evaluate('(t)=>pilotStep(t)',t)
 def shot(name):
  p.evaluate('pilotRender()')
  if os.getenv('SHOTS'):p.screenshot(path=str(P(os.getenv('SHOTS'))/(name+'.jpg')),quality=95)
  assert not errors,errors
 def choose(name):
  before=go()
  p.select_option('#pilotCourse','climate-'+name,force=True)
  after=go()
  assert before['cruise']==after['cruise'] and after['weather']==name
  for k in ['x','z','t','velocity','height','yaw','energy','state','water','shots','focus','demo']:
   assert before[k]==after[k],(k,before[k],after[k])
 assert go()['weather']=='rain' and go()['weatherMix']==[0,0,0,1]
 assert p.is_visible('#weather') and not p.eval_on_selector('#briefSeaChoices','el=>el.disabled')
 p.tap('#weather')
 assert go()['weather']=='clear' and go(.39)['weatherMix'][0]>.47
 assert go(.45)['weatherMix']==[1,0,0,0]
 p.select_option('#sortieSelect','climate-sunset',force=True)
 assert go(.85)['weatherMix']==[0,1,0,0]
 assert p.input_value('#pilotCourse')=='skyway' and '17:52' in p.inner_text('#briefCode')
 assert p.input_value('#sortieSelect')==''
 for w,h in [(1440,810),(1024,576),(844,390),(740,360),(667,375),(568,320),(600,800),(430,932),(390,844),(375,667),(320,568)]:
  p.set_viewport_size({'width':w,'height':h});go()
  p.evaluate('()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
  ok=p.evaluate("""()=>{
   const row=[...document.querySelectorAll('#sortieMenu footer button')].filter(x=>x.offsetWidth);
   return row.includes(document.getElementById('weather'))&&row.every((x,i)=>{
    const r=x.getBoundingClientRect();
    return r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+.5&&r.width>=34&&x.scrollWidth<=x.clientWidth+2&&(!i||row[i-1].getBoundingClientRect().right<=r.left+.2)
   })
  }""")
  assert ok,(w,h)
  if w==320:shot('narrow')
 p.set_viewport_size({'width':844,'height':390})
 go();p.wait_for_timeout(540);p.tap('#environment')
 print('Deck',go()['weather'],go()['ocean'],p.eval_on_selector('#briefSeaChoices','el=>[el.disabled,el.hidden]'),p.is_visible('#weather'),flush=True)
 assert go()['weather']==None and p.eval_on_selector('#briefSeaChoices','el=>el.disabled') and not p.is_visible('#weather')
 p.tap('#environment');assert go()['weather']=='sunset'
 p.tap('#sail');assert go()['cruise']
 p.keyboard.down('w');p.keyboard.down('x');a=go(.91)
 assert a['velocity']>36
 p.keyboard.press('/');s=go(.4)
 assert s['weather']=='night' and 0<s['weatherMix'][2]<1
 assert s['velocity']>36 and s['z']<a['z']
 p.keyboard.press('/')
 t=go()
 assert t['weatherMix']==s['weatherMix'] and t['weather']=='rain'
 assert go(1.42)['weatherMix']==[0,0,0,1]
 p.keyboard.up('w');p.keyboard.up('x')
 p.keyboard.press('c');assert go()['paused']
 before=go()
 for name in ['night','sunset','clear','rain']:
  choose(name)
  assert max(go()['weatherMix'])==1 and go()['paused']
  assert p.input_value('#pilotCourse')=='cruise'
 assert go()['water']==before['water']
 shot('squall')
 p.keyboard.press('.');assert go()['water']==None and go()['weather']=='rain'
 p.keyboard.press('.')
 p.keyboard.press('c');p.keyboard.press('r')
 assert go()['weather']=='rain' and go()['cruise'] and go()['water']['steps']==0
 print('11 sizes, touch, interrupted transitions, desktop shortcut, pause, wake A/B, retry and deck round trip OK',flush=True)
 p.select_option('#pilotCourse','skyway',force=True)
 p.tap('#sortieWatch')
 go(2.3);shot('wetSortie')
 choose('night');assert go()['demo']
 assert go(1.42)['weatherMix']==[0,0,1,0]
 shot('moonSortie')
 s=go(56)
 r=s['mission']['report']
 assert r['win'] and r['rank']=='S' and r['kills']==96 and abs(r['time']-56.575)<.01
 print('Rain to night 03',r,flush=True)
 p.tap('#sortieBack');p.tap('#sortieSwap')
 assert go()['weather']=='night'
 p.tap('#sortieWatch');go(3.3);shot('moonTitan')
 choose('rain');s=go(24);r=s['mission']['report']
 assert r['win'] and r['rank']=='S' and abs(r['time']-19.342)<.01
 assert p.evaluate('orreryPieces()')==[0,0]
 print('Night to rain 04',r,flush=True)
 p.tap('#sortieBack')
 p.emulate_media(reduced_motion='reduce')
 p.tap('#weather');assert go()['weatherMix']==[1,0,0,0]
 assert not errors,errors
 print('Reduced motion OK. No page or shader errors.',flush=True)
 b.close()
