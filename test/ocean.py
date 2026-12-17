"""Offline checks for the OCEAN FRONT build. Set CHROME to the local browser."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
dims=[(1440,810),(1024,576),(844,390),(740,360),(667,375),(568,320),(600,800),(430,932),(390,844),(375,667),(320,568)]
snap=os.getenv('SHOTS')
url=Path(os.getenv('APP','ocean.html')).resolve().as_uri()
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
   if snap and w in [844,390,320,568] and state()['ocean']:screen('menu'+str(w))
  p.set_viewport_size({'width':844,'height':390})
  state()
 s=state()
 assert s['ocean'] and s['mission']['total']==96 and s['width']==640 and s['depth']==960
 assert not s['mission']['structures'] and not p.locator('#facilities').is_visible()
 p.wait_for_timeout(520)
 layout()
 assert s['water']['steps']==0
 assert p.locator('#waterFx').is_visible()
 p.tap('#waterFx')
 assert state()['water']==None
 p.tap('#waterFx')
 assert state()['water']['steps']==0
 p.tap('#environment')
 assert not p.locator('#waterFx').is_visible()
 assert not state()['ocean'] and state()['mission']['structures']['broken']==0
 p.wait_for_timeout(520)
 layout()
 screen('deck')
 p.tap('#facilities')
 p.tap('#environment')
 assert state()['ocean'] and not state()['mission']['structures']
 p.tap('#sail')
 s=state();assert s['cruise'] and not s['mission'] and s['focus']==-1
 p.keyboard.down('w');state(.5)
 p.keyboard.down('x')
 s=state(.46);assert s['velocity']>36 and s['z']<360 and s['focus']==-1
 assert s['water']['dash']==1 and s['water']['steps']>=28
 p.keyboard.press('.')
 old=state()
 assert old['water']==None and old['velocity']==s['velocity']
 p.keyboard.press('.');assert state()['water']==s['water']
 p.keyboard.press('c');a=state()
 assert a['paused'] and state(.55)['water']==a['water']
 p.keyboard.press('c')
 screen('sail')
 p.keyboard.down('Space');state(.35)
 assert state()['height']>4 and state()['water']['launch']==1
 p.keyboard.up('Space');p.keyboard.up('x');p.keyboard.up('w')
 s=state(3.5)
 assert s['water']['landing']==1
 p.keyboard.press('r')
 assert state()['water']['steps']==0
 assert state()['cruise'] and abs(state()['z']-386)<.001
 p.select_option('#pilotCourse','skyway',force=True)
 p.tap('#sortieLaunch')
 s=state(.1);assert s['mission']['live']==24 and s['ocean']
 p.mouse.move(400,205);p.mouse.down()
 s=state(2.1);p.mouse.up();assert s['mission']['kills']>0
 screen('combat')
 p.tap('#pilotDemo')
 s=state(10.2);assert s['mission']['phase']=='transit' and p.locator('#skyGuide').is_visible()
 screen('transit')
 s=state(51)
 r=s['mission']['report']
 print('Ocean 03:',r,s['water'],flush=True)
 assert s['water']['impact']>0 and abs(r['time']-56.575)<.01
 assert r and r['win'] and r['kills']==96
 p.tap('#sortieBack')
 assert state()['ocean']
 p.tap('#sortieSwap')
 assert state()['mission']['titan'] and state()['ocean']
 p.tap('#sortieWatch')
 s=state(5);screen('titan')
 # Render before the first secondary contact, then sample the scatter
 # and the last frozen frame. A single seek would skip scheduling splashes.
 s=state(14.45)
 initial=s['water']['impact']
 s=state(2.21)
 heavy,small=js('orreryPieces()')
 assert heavy>0 and small>0 and not s['mission']['report']
 screen('entry')
 s=state(2.34)
 r=s['mission']['report']
 assert js('orreryPieces()')==[0,0] and s['water']['impact']>initial+10
 assert state(.5)['water']==s['water']
 screen('submerged')
 print('Ocean 04:',r,state()['water'],flush=True)
 assert abs(r['time']-19.342)<.01 and state()['water']['impact']>0
 assert r and r['win']
 p.tap('#sortieBack')
 p.tap('#environment')
 assert not state()['ocean']
 p.tap('#sortieSwap')
 assert not state()['mission']['structures']
 assert not err,err
 print('Sea/deck restore, mobile layout, free cruise, boost, lift, shooting, nav and both sorties OK')
 b.close()
