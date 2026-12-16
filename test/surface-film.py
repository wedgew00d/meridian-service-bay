"""Offline HUD-free video of actual OCEAN FRONT surface study, 120Hz sim at 24fps.
From the repository root with Playwright and FFmpeg. CHROME sets the executable.
"""
import base64,os,sys,subprocess,time,wave
from pathlib import Path as P
from playwright.sync_api import sync_playwright
out=P(os.environ.get('OUT','../surface-film'))
out.mkdir(exist_ok=True)
# Input sequence for the first 7.5 seconds. Keys match the control manual.
keys={0:('w',1),10:('x',1),29:('a',1),33:('w',0),42:('x',0),49:('a',0),52:('Space',1),59:('Space',0),70:('d',1),71:('z',1),72:('z',0),76:('d',0),119:('w',1),125:('Shift',1),126:('Shift',0),144:('w',0),149:('a',1),150:('z',1),151:('z',0),157:('a',0)}
# Each pair is a half-open frame range, at 24 Hz in the operation replay.
cuts=[(28,88)]
clips=[25,38,55,76,93,130,157,222]
frames=sum((list(range(a,b)) for a,b in cuts),[])
chrome=os.environ.get('CHROME','/tmp/chromium')
def capture():
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=chrome,args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
  w,h=map(int,os.getenv('RES','800x450').split('x'))
  p=b.new_page(viewport={'width':w,'height':h})
  errors=[]
  p.on('console',lambda m:errors.append(m.text[:590]) if m.type=='error' else None)
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.set_default_timeout(120000)
  p.goto(P('ocean.html').resolve().as_uri()+'?test=1')
  p.evaluate("""()=>{let q=document.querySelector('#quality');q.value='mid';q.onchange();meridian.pilot.enter()}""")
  p.wait_for_timeout(240)
  p.locator('#sail').click()
  start=time.monotonic()
  for i in range(180+len(frames)):
   target=out/f'view{i:03d}.jpg'
   if i<180:
    if i in keys:
     k,down=keys[i]
     (p.keyboard.down if down else p.keyboard.up)(k)
    action='pilotStep(1/24);pilotRender()'
   else:
    if i==180:
     p.select_option('#pilotCourse','skyway',force=True)
    action=f"pilotTake({frames[i-180]}/24,'mission')"
   if '--pairs' in sys.argv and i not in clips and i<180:
    p.evaluate("pilotStep(1/24)");continue
   if '--pairs' in sys.argv and i not in clips:
    p.evaluate("()=>{"+action+"}");continue
   data=p.evaluate("()=>{"+action+";return document.getElementById('view').toDataURL('image/jpeg',.975)}")
   assert not errors,errors
   if '--pairs' in sys.argv:
    target=out/f'new{i:03d}.jpg'
    before=p.evaluate("meridian.pilot.info()")
    assert before['water']
    p.keyboard.press('.')
    old=p.evaluate("()=>{pilotRender();return document.getElementById('view').toDataURL('image/jpeg',.975)}")
    after=p.evaluate("meridian.pilot.info()")
    assert after['water']==None and all(before[k]==after[k] for k in ('t','x','z','velocity','height','state'))
    (out/f'old{i:03d}.jpg').write_bytes(base64.b64decode(old.split(',')[1]))
    p.keyboard.press('.')
    assert p.evaluate("meridian.pilot.info().water")==before["water"]
    print('pair',i,before['water'],flush=True)
   target.write_bytes(base64.b64decode(data.split(',')[1]))
   if i%12==0: print(i,round(time.monotonic()-start,1),flush=True)
  b.close()

def encode():
 gallery=P('media/ocean-1320')
 gallery.mkdir(exist_ok=True)
 for tape in ['cruise','mission']:
  env=dict(os.environ,OUT=str(out/tape),OCEAN='1',SKYWAY='1',SURFACE='1',TAPE=tape,MIXED='1')
  subprocess.run([sys.executable,'test/audio-lab.py'],env=env,check=True)
 with wave.open(str(out/'cruise/servo.wav')) as initial,wave.open(str(out/'mission/servo.wav')) as src,wave.open(str(out/'mix.wav'),'wb') as dst:
  dst.setparams(src.getparams());rate=src.getframerate()
  dst.writeframes(initial.readframes(round(7.5*rate)))
  for a,b in cuts:
   src.setpos(round(rate*a/24));dst.writeframes(src.readframes(round(rate*(b-a)/24)))
 subprocess.run(['ffmpeg','-loglevel','error','-y','-framerate','24','-i',str(out/'view%03d.jpg'),'-i',str(out/'mix.wav'),
  '-vf','scale=1280:720:flags=lanczos,setsar=1,fade=t=out:st=9.75:d=0.25',
  '-af','afade=t=out:st=9.75:d=0.25','-pix_fmt','yuv420p','-c:v','libx264','-threads','4','-crf','21','-maxrate','8200k','-bufsize','10500k','-preset','medium',
  '-c:a','aac','-b:a','160k','-metadata','title=MERIDIAN v1.32.0 / OCEAN FRONT','-movflags','+faststart','media/Meridian-v1320.mp4'],check=True)
if __name__=='__main__':
 if '--encode' not in sys.argv and '--from-pairs' not in sys.argv:capture()
 if '--pairs' in sys.argv or '--from-pairs' in sys.argv:
  folder=P('media/ocean-1320')
  folder.mkdir(exist_ok=True)
  for num in clips:
   for side in ['new','old']:
    name=f'{side}{num:03d}'
    subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(out/(name+'.jpg')),'-quality','94',str(folder/(name+'.webp'))],check=True)
  for i,num in enumerate([25,38,55,76,93,130,222]):
   subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(out/f'new{num:03d}.jpg'),'-vf','scale=640:360:flags=lanczos','-quality','90',str(folder/f'{i:03d}.webp')],check=True)
 elif '--capture' not in sys.argv:encode()
