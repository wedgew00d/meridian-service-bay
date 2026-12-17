"""Capture actual WebGL frames for the 1.33 review and the mixed-weather reel.
Use CHROME to specify Chromium. Use --pairs for 5x4 matched stills.
The recording steps the pilot at 120 Hz and samples 24 times per second.
"""
from pathlib import Path as P
from playwright.sync_api import sync_playwright
import base64,os,subprocess,sys,time,wave
shots='--pairs' in sys.argv
out=P(os.environ.get('OUT','../weather-pairs' if shots else '../weather-film'))
out.mkdir(exist_ok=True)
chrome=os.environ.get('CHROME','/tmp/chromium')
keys={0:('w',1),9:('x',1),60:('x',0),65:('Space',1),71:('Space',0),76:('d',1),79:('z',1),80:('z',0),86:('d',0),106:('x',1),146:('a',1),154:('a',0),163:('x',0),182:('x',1),207:('d',1),209:('Shift',1),210:('Shift',0),217:('d',0),230:('w',0),231:('x',0)}
bands=['clear','sunset','night','rain']
def capture():
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=chrome,args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
  w,h=map(int,os.getenv('RES','1280x720' if shots else '800x450').split('x'))
  p=b.new_page(viewport={'width':w,'height':h})
  err=[]
  p.on('pageerror',lambda e:err.append(str(e)))
  p.on('console',lambda m:err.append(m.text[:550]) if m.type=='error' else None)
  p.set_default_timeout(125000)
  p.goto(P('ocean.html').resolve().as_uri()+'?test=1')
  p.evaluate("()=>{let q=document.querySelector('#quality');q.value='mid';q.onchange();meridian.pilot.enter()}")
  p.wait_for_timeout(400)
  def save(path,action='pilotRender()'):
   data=p.evaluate("()=>{"+action+";return document.getElementById('view').toDataURL('image/jpeg',.979)}")
   assert not err,err
   path.write_bytes(base64.b64decode(data.split(',')[1]))
  def compare(pose):
   s=p.evaluate('meridian.pilot.info()')
   assert s['paused'] and s['weather']=='clear'
   for band in bands:
    x=p.evaluate('meridian.pilot.info()')
    assert x['weather']==band and x['weatherMix'][bands.index(band)]==1
    assert all(x[k]==s[k] for k in ['x','z','t','velocity','height','yaw','energy','state','water','shots','focus'])
    save(out/(pose+'-'+band+'.jpg'))
    p.keyboard.press('/')
   print('Matched',pose,flush=True)
  start=time.monotonic()
  if shots:
   p.evaluate('pilotStep(.82)')
   # Briefing uses the native button clock. Stop motion for immediate changes.
   p.emulate_media(reduced_motion='reduce')
   for band in bands:
    assert p.evaluate('meridian.pilot.info().weather')==band
    save(out/('port-'+band+'.jpg'))
    p.locator('#weather').click()
   p.emulate_media(reduced_motion='no-preference')
   p.locator('#sail').click()
   p.keyboard.down('w');p.evaluate('pilotStep(.38)');p.keyboard.down('x');p.evaluate('pilotStep(.64)')
   p.keyboard.press('c');compare('wake')
   p.keyboard.press('c');p.keyboard.down('w');p.keyboard.down('x');p.keyboard.down('Space');p.evaluate('pilotStep(.38)')
   p.keyboard.up('Space');p.keyboard.up('x');p.keyboard.up('w');p.evaluate('pilotStep(.1)')
   p.keyboard.press('c');compare('climb')
   p.select_option('#pilotCourse','skyway',force=True)
   p.evaluate("pilotTake(70/24,'mission')")
   p.keyboard.press('c');compare('sortie')
   p.select_option('#pilotCourse','eclipse',force=True)
   p.locator('#sortieWatch').click()
   p.evaluate('pilotStep(3.3)')
   p.keyboard.press('c');compare('titan')
  else:
   p.locator('#sail').click()
   for i in range(300):
    frame=out/f'frame{i:03d}.jpg'
    if i<240:
     if i in keys:
      key,down=keys[i]
      (p.keyboard.down if down else p.keyboard.up)(key)
     if i in (22,89,158):p.keyboard.press('/')
     p.evaluate("pilotStep(1/24)")
     if '--resume' not in sys.argv or not frame.exists():save(frame)
    else:
     if i==240:
      p.keyboard.press('c')
      p.select_option('#pilotCourse','climate-night',force=True)
      p.select_option('#pilotCourse','skyway',force=True)
     if '--resume' not in sys.argv or not frame.exists():save(frame,f"pilotTake({i-240+28}/24,'mission')")
    if i%12==0:
     s=p.evaluate('meridian.pilot.info()')
     print(i,s['weather'],round(s['z'],2),round(s['height'],2),round(time.monotonic()-start,1),flush=True)
  b.close()

def encode():
 for tape in ['cruise','mission']:
  audio=out/tape/'servo.wav'
  if '--reuse-audio' in sys.argv and audio.is_file():continue
  subprocess.run([sys.executable,'test/audio-lab.py'],check=True,env=dict(os.environ,TAPE=tape,OCEAN='1',MIXED='1',SKYWAY='1',SURFACE='1',WEATHER='1',OUT=str(audio.parent)))
 with wave.open(str(out/'cruise/servo.wav')) as a,wave.open(str(out/'mission/servo.wav')) as b,wave.open(str(out/'mix.wav'),'wb') as mix:
  mix.setparams(a.getparams());rate=a.getframerate()
  assert a.getnframes()==10*rate
  mix.writeframes(a.readframes(rate*10));b.setpos(round(28*rate/24));mix.writeframes(b.readframes(round(2.5*rate)))
 if '--audio-only' in sys.argv:return
 subprocess.run(['ffmpeg','-loglevel','error','-y','-framerate','24','-i',str(out/'frame%03d.jpg'),'-i',str(out/'mix.wav'),
  '-vf','scale=1280:720:flags=lanczos,setsar=1,fade=t=out:st=12.21:d=0.29',
  '-af','afade=t=out:st=12.21:d=0.29','-pix_fmt','yuv420p','-c:v','libx264','-threads','4','-crf','20','-maxrate','8200k','-bufsize','10500k','-preset','medium',
  '-c:a','aac','-b:a','160k','-metadata','title=MERIDIAN v1.33.0 / OCEAN FRONT','-movflags','+faststart','media/Meridian-v1330.mp4'],check=True)
def stills():
 gallery=P('media/ocean-1330');gallery.mkdir(exist_ok=True)
 for scene in ['port','wake','climb','sortie','titan']:
  for band in bands:
   name=scene+'-'+band
   subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(out/(name+'.jpg')),'-quality','93',str(gallery/(name+'.webp'))],check=True)
 for n,name in enumerate(['wake-sunset','wake-clear','wake-night','wake-rain','climb-sunset','titan-night','sortie-rain']):
  subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(out/(name+'.jpg')),'-vf','scale=640:360:flags=lanczos','-quality','90',str(gallery/f'{n:03d}.webp')],check=True)
if __name__=='__main__':
 if '--encode' not in sys.argv and '--from-pairs' not in sys.argv:capture()
 if shots:stills()
 elif '--capture' not in sys.argv:encode()
