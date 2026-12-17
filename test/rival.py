"""Play the real CARMINE encounter with keys, touch, and standard pad in Chromium."""
from pathlib import Path as P
from playwright.sync_api import sync_playwright
import os
mock=P('test/pulse.py').read_text().split('mock="""')[1].split('"""')[0]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':1120,'height':630},has_touch=True)
 p.set_default_timeout(120000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text[:512]) if m.type=='error' else None)
 p.route('https://**',lambda r:r.abort())
 url=P(os.getenv('APP','motion.html')).resolve().as_uri()
 p.goto(url+'?test=1&ai=base')
 js=p.evaluate
 js('meridian.pilot.enter()')
 def step(t=0):return js('x=>pilotStep(x)',t)
 def duel(t=0):return step(t)['duel']
 def tell(s):print(s,flush=True)
 k=p.keyboard
 get=lambda name:p.locator('#'+name)
 def hud():
  return js("""()=>{
   const rect=id=>document.querySelector(id).getBoundingClientRect();
   const boxes=['#aceHud','#guardHud','#cueBand','.pnav','#cockpit .pbrand','#courseBox','#kiteRack','#cockpit .track','#cockpit .pad.right','#cockpit .pad.left'];
   let bad=[];
   for(const [i,x] of boxes.entries()){
    const a=rect(x);if(!a.width)continue;
    if(a.left<-.5||a.right>innerWidth+.5)bad.push([x,a.left,a.right]);
    for(const y of boxes.slice(i+1)){
     const b=rect(y);
     if(!b.width)continue;
     if(Math.min(a.right,b.right)>Math.max(a.left,b.left)+1&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)+1)bad.push([x,y]);
    }
   }
   return bad;
  }""")
 assert js('meridian.version')=='1.36.0'
 a=step()
 assert a['rival']['name']=='CARMINE' and a['skin']==118 and a['focus']==0
 assert a['duel']['hp']==a['rival']['hp']==120 and a['rival']['shield']==60
 assert p.input_value('#pilotCourse')=='classic' and get('aceHud').is_visible()
 assert get('kiteCycle').is_hidden() and get('blip1').is_hidden()
 p.tap('#duelTools')
 assert get('pilotAux').is_visible() and get('pilotAux').get_attribute('aria-pressed')=='true'
 assert get('pilotImpact').is_visible() and a['impact']['enabled']
 p.tap('#pilotImpact');assert not step()['impact']['enabled']
 p.tap('#pilotImpact');assert step()['impact']['enabled']
 p.tap('#duelTools')
 assert get('pilotAux').is_hidden()
 k.press('t');assert step()['focus']==-1
 k.press('t');assert step()['focus']==0
 k.press('r');assert step(1.85)['duel']['shots']==1
 k.down('d');k.press('z')
 a=step(.07);k.up('d')
 assert a['duel']['deflected']==2 and a['focus']==0 and p.inner_text('#cueText')=='誘導切断'
 k.press('Space');assert step(.05)['arc']=='float'
 assert step(.69)['duel']['hits']==0
 k.press('c');t=step()['t'];assert step(5)['t']==t
 k.press('c');k.press('r')
 a=step(3.35)
 assert p.inner_text('#cueText')=='照射警戒' and a['rival']['attack']=='ray'
 js('pilotRender()')
 tell('Default duel, tools, lock, step, float, pause and beam warning OK')
 failed=[]
 for w,h in [(1440,810),(1120,630),(990,660),(960,540),(844,390),(667,375),(568,320),(640,360),(600,800),(430,932),(390,844),(375,667),(320,568)]:
  p.set_viewport_size({'width':w,'height':h})
  step(.001)
  bad=hud()
  if bad:failed.append((w,h,bad))
  js("document.querySelector('#duelTools').click()")
  bad=hud()
  if bad:failed.append((w,h,'tools',bad))
  js("document.querySelector('#duelTools').click()")
  if w==390:
   p.tap('#pilotStepButton')
   assert step(.04)['duel']['cuts']==1
   k.press('r');step(3.35)
 tell(('layout',failed))
 p.set_viewport_size({'width':844,'height':390})
 k.press('r')
 a=step(18)
 assert a['rival']['result']=='loss' and p.inner_text('#aceVerdict')=='DEFEAT'
 assert a['duel']['hp']==0 and get('aceAgain').is_visible() and get('offlineHull').is_hidden()
 p.tap('#aceAgain')
 a=step()
 assert a['duel']['hp']==120 and not a['rival']['result'] and a['t']<.1
 tell('Loss holds, touch rematch resets OK')
 k.press('8')
 a=step(11.49)
 assert a['impact']['rival']['held'] and a['impact']['pilot']['held']
 k.press('c');k.press('9')
 old=step()
 assert old['paused'] and old['demo'] and not old['impact']['enabled'] and a['t']==old['t']
 k.press('9')
 new=step()
 assert new['paused'] and new['t']==a['t'] and new['impact']==a['impact'] and new['rival']==a['rival']
 k.press('c');a=step(1.64)
 assert .309<a['impact']['rate']<.311 and a['rival']['result']=='win'
 a=step(1.45)
 assert a['rival']['result']=='win' and get('aceEnd').is_hidden()
 js('pilotRender()')
 k.press('c')
 frozen=step()['t']
 assert step(.55)['t']==frozen
 k.press('g');js('pilotRender()')
 assert not step()['motion']
 k.press('g');k.press('c')
 a=step(.22)
 assert get('aceEnd').is_hidden()
 a=step(.47)
 assert a['impact']['rival']['breaks']==2 and a['impact']['rival']['scars']==3
 tell('Touch toggle, paused A/B at same contact, slow motion OK')
 assert a['demo'] and a['rival']['result']=='win' and get('aceEnd').is_visible() and p.inner_text('#aceVerdict')=='VICTORY'
 assert a['rival']['counters']==2 and a['duel']['cuts']==3 and a['arena']['kills']==1
 js('pilotRender()')
 k.press('r');a=step();assert not a['demo'] and a['rival']['shield']==60
 p.tap('#pilotDemo');a=step(2.5);assert a['rival']['floats'] and a['demo']
 p.tap('#pilotDemo');assert not step()['demo'] and step()['t']>2
 a=step(.3);assert not a['beams'] and not a['chargedCuts']
 tell('Win, rematch, live takeover without discharge OK')
 for course in ['duel','field','training','lane','rival','classic']:
  p.select_option('#pilotCourse',course)
  a=step(.36)
  assert bool(a['rival'])==(course in ('rival','classic')) and get('aceHud').is_visible()==(course in ('rival','classic'))
  if course=='duel':assert a['duel'] and len(a['duel']['rivals'])==3
  assert not get('aceEnd').is_visible()
 k.press('7');assert step(.3)['reel']=='guard' and not step()['rival']
 k.press('8');assert step(.3)['reel']=='rival'
 p.select_option('#pilotCourse','rivalDemo');assert step()['demo']
 p.select_option('#pilotCourse','classic');assert not step()['demo']
 tell('KITE, training, lane, tapes, rival return OK')
 js(mock)
 def pad(t,b=[],x=0):return js('a=>input(a)',[b,[x,0,0,0],t])
 pad(1.86)
 a=pad(.07,[4],1)
 assert a['duel']['cuts']==1 and a['duel']['deflected']==2
 pad(.09);assert pad(.2,[2])['shots']>0
 pad(.13)
 k.press('r');a=pad(18)
 assert a['rival']['result']=='loss'
 assert pad(.04,[0])['duel']['hp']==120
 assert not errors,errors
 assert not failed,failed
 tell('DS4 simulated L1, Square, Cross rematch OK')
 # Exercise the default, including the same-input replay and touch menu.
 p.goto(url+'?test=1&course=rival')
 js('meridian.pilot.enter()')
 assert step()['rival']['ai']=='tactical'
 assert p.input_value('#pilotCourse')=='rival'
 k.press('8')
 a=step(920/120)
 assert a['rival']['echo'] and p.inner_text('#cueText')=='第二波'
 def clear_readout():
  return js('''()=>{
   const box=id=>document.querySelector(id).getBoundingClientRect();
   const r=box('#kiteScope .readout'),meter=box('#cockpit .track');
   return r.height>0&&r.bottom<meter.top;
  }''')
 assert clear_readout()
 assert a['demo'] and a['rival']['passes']>0
 k.press('c')
 k.press('0')
 old=step()
 assert old['demo'] and old['paused'] and old['rival']['ai']=='base' and old['t']==a['t']
 assert (old['rival']['x'],old['rival']['z'])!=(a['rival']['x'],a['rival']['z'])
 p.select_option('#pilotCourse','compare')
 new=step()
 assert new['demo'] and new['paused'] and new['rival']==a['rival']
 k.press('c');a=step(2.2)
 assert a['rival']['overdrive'] and 'II' in p.inner_text('#aceCall')
 assert 'overdrive' in get('aceHud').get_attribute('class')
 assert a['rival']['hp']<=60 and a['rival']['echoes']==1
 js('pilotRender()')
 for w,h in [(1440,810),(1120,630),(990,660),(960,540),(844,390),(667,375),(568,320),(640,360),(600,800),(430,932),(390,844),(375,667),(320,568)]:
  p.set_viewport_size({'width':w,'height':h})
  step(.001)
  assert not hud(),(w,h,hud())
  assert js("document.getElementById('aceHud').scrollWidth<=document.getElementById('aceHud').clientWidth+1"),(w,h)
 p.set_viewport_size({'width':844,'height':390})
 tell('Tactical controls, second cue, 13 layouts, 0 and touch comparison at same tick OK')
 a=step(3.18)
 assert clear_readout()
 assert a['rival']['slashes'] and a['rival']['overdrive'] and a['duel']['cuts']==4
 js('pilotRender()')
 a=step(2.5)
 assert a['rival']['result']=='win' and a['rival']['counters']==2 and a['arena']['kills']==1
 assert abs(a['rival']['finish']-1688/120)<1e-5 and not get('aceEnd').is_visible()
 js('pilotRender()')
 a=step(1.1)
 assert get('aceEnd').is_visible() and p.inner_text('#aceVerdict')=='VICTORY'
 p.tap('#aceAgain')
 a=step()
 assert not a['rival']['overdrive'] and a['rival']['hp']==120 and not a['demo']
 assert 'overdrive' not in get('aceHud').get_attribute('class')
 p.tap('#pilotDemo');a=step(8.2)
 assert a['demo'] and a['rival']['echoes']==1
 p.tap('#pilotDemo')
 assert not step()['demo'] and step()['t']>8.1
 p.select_option('#pilotCourse','classic')
 assert step()['rival']['ai']=='base'
 p.select_option('#pilotCourse','rival')
 assert step()['rival']['ai']=='tactical'
 k.press('r');k.down('d');k.press('z')
 assert step(.05)['steps']==1
 k.up('d');k.press('r')
 js(mock)
 pad(1.86);a=pad(.07,[4],1)
 assert a['duel']['cuts']==1 and a['duel']['deflected']==2
 pad(.09);assert pad(.2,[2])['shots']>0
 pad(.13)
 k.press('r');a=pad(18)
 assert a['rival']['result']=='loss'
 assert pad(.04,[0])['duel']['hp']==120
 assert not errors,errors
 tell('Tactical duel, final counter, victory panel, touch takeover, fresh replay, simulated DS4 and rematch OK')
 b.close()
