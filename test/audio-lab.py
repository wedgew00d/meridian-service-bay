"""Bounce the Web Audio graph for the PILOT motion in the lab."""
import base64, os, wave, json
from pathlib import Path as P
from playwright.sync_api import sync_playwright

schedule='[(0,0,48)]'
fx=P('src/input.js').read_text().split('ctx=new AudioContext();')[1].split("document.addEventListener('visibilitychange',serviceSound)")[0]
fx=fx.replace('now=ctx.currentTime','now=at')
env=P('src/ignition.js').read_text().split('const powerRig=')[0]+P('src/service.js').read_text().split('function makeService')[0]+P('src/score.js').read_text()+P('src/weight.js').read_text()+P('src/gait.js').read_text()+P('src/run.js').read_text()+P('src/boost.js').read_text()+P('src/jump.js').read_text()+P('src/pilot.js').read_text()+P('src/lock.js').read_text()+P('src/range.js').read_text()+P('src/kinematics.js').read_text()
rng=P('src/geometry.js').read_text().split('let seed=')[1].split('const tau')[0]
src='''async ()=>{
 const rate=44100,shots='''+schedule.replace('(','[').replace(')',']')+''';
 let at=0,master,swirl,serviceSound,paused=false,service={},projection={active:false,power:false,t:0};
 const ctx=new OfflineAudioContext(2,Math.round(rate*4.8),rate);
 let seed='''+rng+env+fx+'''
 const pil=rangeState();pil.combat.support=true;let tick=0;
 master.gain.setTargetAtTime(.64,0,.09);
 for(const [view,t,n] of shots)for(let s=0;s<n*4;s++){
    const clock=t+s/40+1.2;
    while(tick<Math.round(at*120))rangeAdvance(pil,actionTape(tick++),rangeStep);
    Object.assign(lab,{active:true,index:16,t:at,response:2,rate:1,stride:1,pilot:pil,frame:{gait:pil.pose.walk}});
    service.info={active:false,u:cycleAt(clock)};
    serviceSound();
    swirl.frequency.setTargetAtTime(370+Math.cos(clock*.38)*166+Math.sin(clock*1.8)*41,at,.18);
    at+=.025;
 }
 const audio=await ctx.startRendering(),channels=[audio.getChannelData(0),audio.getChannelData(1)];
 const result=new Int16Array(audio.length*2);
 let peak=0;
 for(const c of channels)for(const a of c)peak=Math.max(peak,Math.abs(a));
 if(!(peak>.001))throw Error("No output");
 for(let c=0;c<2;c++)for(let i=0;i<audio.length;i++)result[2*i+c]=Math.round(channels[c][i]*28900/peak);
 let str='',bytes=new Uint8Array(result.buffer);
 for(let j=0;j<bytes.length;j+=8192)str+=String.fromCharCode(...bytes.subarray(j,j+8192));
 return btoa(str);
}'''
travel=os.getenv('TAPE')=='inertia'
tape=os.getenv('TAPE','action')
assert tape in ('cruise','mission','rival','dodge','guard','break','burn','inertia','action','relay','fan','lift','cross')
if tape in ('mission','rival','dodge','guard'):
 # Use the same instrumented AT-12 rig as the interactive game for contact timing.
 classic=os.getenv('AI')=='base' or os.getenv('BLAST')=='base'
 ticks=240 if os.getenv('ECLIPSE')=='1' else 580 if tape=='mission' and os.getenv('SKYWAY')=='1' else 330 if tape=='mission' else (166 if classic else 178) if tape=='rival' else 60 if tape=='dodge' else 82
 src=src.replace('[(0,0,48)]','[(0,0,'+str(ticks)+')]').replace('rate*4.8','rate*'+str(ticks/10))
 parts='\n'.join(P('src/'+name+'.js').read_text() for name in ['arms','legs','encounter','sparring','impact','rival','obstacles','flights','mission','eclipse','rig-at12','kit'])
 parts+='\n'+P('src/pulse-view.js').read_text().split('// One instanced HDR pass')[0]
 src=src.replace('const pil=rangeState()',"""
 const T=window.THREE,tau=Math.PI*2,V=(...v)=>new T.Vector3(...v);
 """+parts+"""
 lab.rig=createBiped(T,at12Profile(1.16,true));
 const pil=rangeState(lab.rig.profile.scale,0,true);
 pil.socket=pulseSocket;pil.backSocket=dorsalSocket;pil.auxSocket=shoulderSocket;
 attachKit(pil);openDuel(pil);pil.autoFocus=true""")
 if tape=='mission':
  src=src.replace('openDuel(pil);','openEclipse(pil,false);' if os.getenv('ECLIPSE')=='1' else 'openMission(pil,false,true,true,true,true,true);' if os.getenv('MIXED')=='1' else 'openMission(pil,false,true,true,true);' if os.getenv('SKYWAY')=='1' else 'openMission(pil,false,true,true);' if os.getenv('RUSH')=='1' else 'openMission(pil,false);').replace('actionTape(tick++)','(tick++,missionInput(pil))')
 if tape=='rival':
  burst='false' if os.getenv('BLAST')=='base' else 'true'
  src=src.replace('openDuel(pil);','openDuel(pil);openRival(pil);pil.ace.fullBurst='+burst+';')
  if classic:
   src=src.replace('openRival(pil);','openRival(pil,true,false);')
   tape='classicRival'
if os.getenv('OCEAN')=='1':
 if tape=='mission':
  src=src.replace("openMission(pil,false,true,true,true,true,true);","openMission(pil,false,true,true,true,false,true,true);")
 elif tape=='cruise':
  src=src.replace('const pil=rangeState();',"""
 function cruiseTape(i){
  return {forward:1,side:i>=210&&i<275?-1:0,boost:i===80,boostHeld:i>=80,jump:i===285,jumpHeld:i>=285&&i<330,evade:i===415,evadeHeld:i>=415&&i<420};
 }
 const pil=rangeState(6.4,-1,true);pil.cruise=true;pil.bound=320;pil.depth=480;pil.z=386;
 """)
if os.getenv('SURFACE')=='1':
 src=src.replace('pil.combat.support=true;', 'pil.sea=true;pil.combat.support=true;')
 if tape=='cruise':
  src=src.replace('[(0,0,48)]','[(0,0,75)]').replace('rate*4.8','rate*7.5')
  a=src.index(' function cruiseTape(');b=src.index(' const pil=rangeState(',a)
  src=src[:a]+"""
 function cruiseTape(i){
  const k=i/5,evade=k===71||k===150;
  return {forward:+(k<33||k>=119&&k<144),side:k>=29&&k<49||k>=149&&k<157?-1:k>=70&&k<76?1:0,
    boost:k===10,boostHeld:k>=10&&k<42,jump:k===52,jumpHeld:k>=52&&k<59,
    evade,evadeHeld:k>=71&&k<72||k>=150&&k<151,quick:k===125};
 }
 """+src[b:]
if os.getenv('WEATHER')=='1' and tape=='cruise':
 # Same input and rain envelope as weather-film.py. Drive audio at 40 Hz.
 src=src.replace('[(0,0,75)]','[(0,0,100)]').replace('rate*7.5','rate*10')
 a=src.index(' function cruiseTape(');b=src.index(' const pil=rangeState(',a)
 src=src[:a]+"""
 function cruiseTape(i){
  const k=i/5;
  const wet=Math.max(0,Math.min(1,(i/120-158/24)/1.36));
  pil.seaRain=wet*wet*(3-2*wet);
  return {forward:+(k<230),side:k>=76&&k<86||k>=207&&k<217?1:k>=146&&k<154?-1:0,
    boost:k===9||k===106||k===182,boostHeld:k>=9&&k<60||k>=106&&k<163||k>=182&&k<231,
    jump:k===65,jumpHeld:k>=65&&k<71,evade:k===79,evadeHeld:k>=79&&k<80,quick:k===209};
 }
 """+src[b:]
if os.getenv('STRATOS')=='1':
 src=src.replace('pil.sea=true;', 'pil.sky=true;')
 if tape=='mission' and os.getenv('ECLIPSE')!='1' and os.getenv('METROPOLIS')!='1':
  src=src.replace('pil.sky=true;', 'pil.sky=true;pil.seaRain=1;')
 if tape=='cruise':
  a=src.index(' function cruiseTape(');b=src.index(' const pil=rangeState(',a)
  src=src[:a]+"""
 function cruiseTape(i){
  const k=i/5;
  return {forward:+(k<141),side:k>=38&&k<47?-1:k>=76&&k<86?1:0,
    boost:k===9||k===106,boostHeld:k>=9&&k<60||k>=106&&k<140,
    jump:k===65,jumpHeld:k>=65&&k<71,evade:k===79,evadeHeld:k===79};
 }
 """+src[b:]
if os.getenv('CITY_FRONT')=='1':
 src=src.replace('const pil=rangeState(',P('src/boulevard.js').read_text()+'\n'+P('src/front-space.js').read_text()+'\n const pil=rangeState(')
 src=src.replace('pil.sea=true;', '').replace('const pil=rangeState(lab.rig.profile.scale,0,true);','const pil=rangeState(lab.rig.profile.scale,0,true);pil.front=true;')
 if tape=='cruise':
  a=src.index(' function cruiseTape(');b=src.index('// CITY FRONT / local space',a)
  src=src[:a]+"""
 function cruiseTape(i){
  const k=i/5;
  if(ROOF_RUN)return {jump:k===0,jumpHeld:k<27,side:k>=21&&k<27?-1:0,
    boost:k===21,boostHeld:k>=21&&k<27};
  return {forward:+(k<71),boost:k===9,boostHeld:k>=9&&k<70};
 }
 """+src[b:]
  src=src.replace('ROOF_RUN','true' if os.getenv('ROOFTOP')=='1' else 'false')
  src=src.replace('pil.bound=320;pil.depth=480;', 'pil.front=true;pil.x=frontAxis;pil.bound=pil.depth=600;')
  if os.getenv('CITY_WEATHER')=='1':
   # The Python tuple schedule has already been written as JS arrays.
   # Match the 10-second OfflineAudioContext so rain and boost after
   # 4.8 s receive gain envelopes as well.
   src=src.replace('[[0,0,48]]','[[0,0,100]]')
   assert '[[0,0,100]]' in src and 'rate*10' in src
   src=src.replace('const audio=await ctx.startRendering()', 'if(pil.time<9.9||pil.seaRain<.99||pil.z>310)throw Error("Weather sound replay incomplete");const audio=await ctx.startRendering()')
   a=src.index(' function cruiseTape(');b=src.index('// CITY FRONT / local space',a)
   src=src[:a]+'''
 function cruiseTape(i){
  const k=i/5;
  const u=Math.max(0,Math.min(1,(i/120-113/24)/1.36));
  pil.seaRain=u*u*(3-2*u);
  return {forward:+(k>=155),boost:k===159,boostHeld:k>=159};
 }
 '''+src[b:]
  if os.getenv('BREACH')=='1':
   a=src.index(' function cruiseTape(');b=src.index('// CITY FRONT / local space',a)
   src=src[:a]+"""
 function cruiseTape(i){
  const k=i/5;
  return {attack:k===7,attackHeld:k>=7&&k<49,forward:+(k>=148&&k<179),boost:k===152,boostHeld:k>=152&&k<177};
 }
 """+src[b:]
   src=src.replace('pil.x=frontAxis;', 'pil.x=499;pil.yaw=pil.camYaw=Math.atan2(-68,-6);').replace('pil.z=386;', 'pil.z=379;')
   src=src.replace('const audio=await ctx.startRendering()', 'if(!pil.district.crashes)throw Error("Missing collapse in audio replay");const audio=await ctx.startRendering()')
if tape in ('break','burn'):
 src=src.replace('const pil=rangeState()',P('src/encounter.js').read_text()+'\n const pil=rangeState(6.4,0,true);openDrill(pil);pil.autoFocus=true')
if tape in ('lift','cross'):
 env=P('src/fitting.js').read_text().split('const fitting=')[0]
 src=src.replace('const pil=rangeState()',env+'const pil=rangeState()')
src=src.replace('actionTape(tick++)' ,tape+'Tape(tick++)')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv("CHROME","/tmp/chromium"),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 page=b.new_page(viewport={'width':400,'height':225})
 page.goto('about:blank')
 if tape in ('mission','rival','classicRival','dodge','guard'):
  page.add_script_tag(content='window.THREE={}; (function(exports){'+P('node_modules/three/build/three.cjs').read_text()+'})(window.THREE)')
 pcm=base64.b64decode(page.evaluate(src))
 out=P(os.getenv('OUT','../inertia30' if travel else '../cuts30'));out.mkdir(exist_ok=True,parents=True)
 with wave.open(str(out/'servo.wav'),'wb') as w:
  w.setparams((2,2,44100,0,'NONE','NONE'))
  w.writeframes(pcm)
 b.close()
 print('Stereo PCM',len(pcm),'bytes')
