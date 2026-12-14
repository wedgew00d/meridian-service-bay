"""Exercise both entry modes, actual motion controls, viewport changes and bay restore."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
errors=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 def openPage(file='index.html',query='?test=1',w=1200,h=720):
  p=b.new_page(viewport={'width':w,'height':h},has_touch=True,reduced_motion='reduce')
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('console',lambda m:errors.append(m.text[:500]) if m.type=='error' else None)
  p.set_default_timeout(90000);p.goto(Path(file).resolve().as_uri()+query)
  assert not errors,errors
  return p
 p=openPage();run=p.evaluate
 def state():return run('meridian.motion.info()')
 def press(k):p.keyboard.press(k)
 def phase():return run('meridian.stats()')
 def tap(id):p.tap('#'+id,timeout=9000)
 def fit(sel):
  return run("""s=>{
    const a=Array.from(document.querySelectorAll(s)).filter(e=>e.offsetWidth);
    const box=e=>e.getBoundingClientRect();
    for (const [i,e] of a.entries()){
     const r=box(e);
     if(r.left<-.7||r.right>innerWidth+.7||r.top<-.7||r.bottom>innerHeight+.7)return e.id+' clips viewport';
     for(const n of a.slice(i+1)){
      const q=box(n);
      if(r.left<q.right-.2 &&r.right>q.left+.2&&r.top<q.bottom-.2&&r.bottom>q.top+.2)return e.id+' vs '+n.id;
     }
    }
    return ''
  }""",sel)
 assert run("meridian.version")=='1.6.0'
 run("meridian.select(9);meridian.style(2);meridian.assembly('frame');meridian.channel(2)")
 press("Space");base=phase()
 tap('openLab');assert state()['active'] and phase()['revision']=='full'
 assert state()['paused'];tap('labPlay');assert not state()['paused']
 assert state()['index']==16 and state()['response']==2 and not state()['repeat']
 tap('labFlight')
 j=state()
 assert abs(j['t']-1.70)<1e-7 and j['paused'] and j['support'] is None
 assert abs(j['gait']['jump']['height']-3.1392)<1e-6 and min(j['low'])>3
 assert p.inner_text('#labPosition')=='3.14 m'
 assert p.inner_text('#labPhase')=='頂点'
 press('g')
 assert state()['guides'] and p.inner_text('#labGuide')=='軌道'
 run("meridian.motion.render()")
 assert p.locator('#jumpGuide circle').count()==1
 assert 'NaN' not in p.inner_html('#jumpGuide')
 press('g')
 run("meridian.motion.stride(1.15)")
 assert abs(state()['gait']['jump']['height']-3.1392*1.15)<1e-7
 run("meridian.motion.stride(1)")

 press('Shift+ArrowRight')
 assert state()['t']==2.5 and state()['stages']==['heel','heel']
 press('a')
 assert abs(state()['t']-1.7)<1e-7
 tap('labGroup button:nth-child(2)')
 assert state()['index']==13 and state()['response']==2 and not state()['repeat']
 assert state()['exhaust'] and state()['wash']
 run('meridian.motion.seek(1.08)')
 pose=state()
 assert pose['gait']['boost']['drive']>.95 and pose['gait']['inAir']
 tap('labThrust');press('v')
 assert not state()['exhaust'] and not state()['wash']
 assert state()['values']==pose['values'] and state()['travel']==pose['travel']
 press('b');tap('labWash')
 assert state()['exhaust'] and state()['wash']
 tap('labGroup button:nth-child(3)')
 assert state()['index']==10 and state()['response']==2 and not state()['repeat']
 tap('labFlight')
 assert state()['gait']['inAir'] and min(state()['low'])>.05 and state()['paused']
 assert state()['support'] is None
 assert [p.inner_text('#labShare'+k) for k in ('R','L')]==['右 0%','左 0%']
 press('a');assert abs(state()['t']-2.05)<.0001
 press('Shift+ArrowRight');assert abs(state()['t']-2.20)<.0001
 assert state()['stages']==['swing','heel']
 tap('labGroup button:nth-child(4)')
 assert state()['index']==7 and state()['response']==2
 run("meridian.motion.seek(1.1)")
 assert state()['stages']==['swing','flat'] and state()['low'][0]>.65
 tap('labTrack button:last-child');tap('labGuide')
 assert not state()['follow'] and state()['guides']
 run("document.querySelector('#labStride').value=115;document.querySelector('#labStride').dispatchEvent(new Event('input'))")
 assert state()['stride']==1.15 and state()['t']==1.1
 press('Shift+ArrowRight')
 assert state()['paused'] and abs(state()['t']-44/30)<1e-6
 press('Shift+ArrowRight');assert state()['stages']==['flat','heel']
 press('Shift+ArrowLeft');assert abs(state()['t']-44/30)<1e-6
 assert state()['stages']==['heel','flat']
 press('f');press('g')
 assert state()['follow'] and not state()['guides']
 tap('labClips button:nth-child(9)');assert not state()['repeat']
 tap('labGroup button:nth-child(5)')
 assert state()['index']==4 and state()['repeat']
 run('meridian.motion.seek(4.07)')
 orig=state();tap('labGhost')
 tap('labResponse button:first-child');sync=state()
 assert sync['response']==0 and sync['t']==orig['t']
 assert abs(sync['values']['waist']-12.06935128)<.001 and abs(orig['values']['waist']-11.40385605)<.001
 tap('labSound');p.wait_for_selector('#labSound[aria-pressed=true]');press('m');p.wait_for_selector('#labSound[aria-pressed=false]')
 press('2');assert state()['response']==1
 press('3');assert state()['values']==orig['values']
 tap('labGroup button:last-child')
 run('meridian.motion.seek(5.4)');assert state()['low'][0]>.8 and abs(state()['low'][1])<.001
 tap('labNext');assert abs(state()['t']-5.4-1/30)<1e-6 and state()['paused']
 tap('labPrev');tap('labProfiles button:last-child')
 assert state()['ratio']==1.16 and state()['t']==5.4
 tap('labJ');tap('labG');tap('labX');assert phase()['revision']=='frame'
 tap('labLooks button:nth-child(2)');assert phase()['mode']==1
 run("document.querySelector('#labValue').value=76;document.querySelector('#labValue').dispatchEvent(new Event('input'))")
 assert not state()['lock'] and state()['values']['knee-1']==76
 tap('labReset');assert state()['lock']
 tap('labLoop');assert not state()['repeat']
 p.select_option('#labRate','.25');assert state()['rate']==.25
 for i,d in enumerate([12,6,5,8,10,8,6,14.4,7.2,3.6,6,4.2,5.4,4.8,5.6,4.2,4.8,4.6,6]):
  if i==4:tap("labGroup button:nth-child(5)")
  if i==7:tap("labGroup button:nth-child(4)")
  if i==10:tap("labGroup button:nth-child(3)")
  if i==13:tap("labGroup button:nth-child(2)")
  if i==16:tap("labGroup button:first-child")
  tap('labClips button:nth-child('+str(i+1)+')')
  assert state()['index']==i and state()['t']==0
  for ratio in [1,1.16]:
   run('n=>meridian.motion.profile(n)',ratio)
   result=run("""d=>{
    let peak=0;
    for(let i=0;i<=d*6;i++){
      meridian.motion.seek(i/6);
      const s=sampleService(i/6),r=rigTest(),l=meridian.motion.info();
      if(s.task||r.assembled!==r.whole||s.active||!s.live||Math.min(...l.low)<-.0001)throw Error('rig '+i);
      peak=Math.max(peak,r.error,...Object.values(l.reach))
    }
    return peak
   }""",d)
   assert result<1e-6,result
 print('All clips attached, no service tools, IK and FK pass',flush=True)
 press('h');assert p.is_visible('#labReveal');press('h');press('Escape')
 now=phase()
 for name in ['view','mode','revision','finishMode','channel','clock','tour','paused','yaw','pitch','position']:
  assert now[name]==base[name],(name,now,base)
 assert not state()['active'] and run("sampleService(0).live && rigTest().fixed")
 for w,h in [(1440,900),(1112,684),(1024,640),(1024,768),(960,540),(844,390),(667,375),(412,915),(390,844),(360,740),(320,568)]:
  p.set_viewport_size({'width':w,'height':h})
  check=fit('#brand,#finish,#openLab,#tools,#model')
  print(w,h,'bay',check or 'OK',flush=True)
  press('Shift+m');assert state()['active']
  check=fit('#labHead,#labNav,#labRoot>#labWalk,#labPanel,#labInspector,#labBottom') or fit('#labPlay,#labPrev,#labNext,#labCounter,#labRate,#labLoop,#labViews,#labCamSelect,#labShowClips,#labShowJoint,#labHide')
  assert not check,(w,h,check)
  assert run('''()=>[...document.querySelectorAll("#labGroup button")].every(b=>b.scrollWidth<=b.clientWidth+1)'''),(w,h)
  if p.is_visible('#labShowClips'):
   tap('labShowClips')
   assert p.is_visible('#labStride')
   tap('labGuide');assert state()['guides']
   tap('labClips button:last-child');assert state()['index']==18
   tap('labShowJoint');assert p.is_visible('#labJoint');press('Escape')
  tap('labExit');assert not state()['active']
 p.close()
 if os.getenv('LIVE'):
  p=openPage('motion.html','',480,320)
  p.wait_for_selector('#start',state='hidden')
  assert p.evaluate('meridian.motion.info().active')
  p.click('#labPlay');p.wait_for_function('meridian.motion.info().t>.12')
  p.keyboard.press('Space');p.wait_for_function('meridian.motion.info().paused')
  p.click('#labExit');p.wait_for_selector('#openLab');p.close()
 assert not errors,errors
 b.close()
 print('Motion Lab OK')
