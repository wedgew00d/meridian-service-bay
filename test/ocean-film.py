"""Offline HUD-free video of actual OCEAN FRONT gameplay, 120Hz sim at 24fps.
From the repository root with Playwright and FFmpeg. CHROME sets the executable.
"""
import base64,os,sys,subprocess,time,wave
from pathlib import Path as P
from playwright.sync_api import sync_playwright
out=P(os.environ.get('OUT','../ocean-film'))
out.mkdir(exist_ok=True)
# Input sequence for the first four seconds. Keys match the control manual.
keys={0:('w',1),16:('x',1),42:('a',1),55:('a',0),57:('Space',1),66:('Space',0),83:('z',1),84:('z',0)}
# Each pair is a half-open frame range, at 24 Hz in the operation replay.
cuts=[(26,74),(222,258),(434,470),(1243,1279)]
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
  for i in range(96+len(frames)):
   target=out/f'view{i:03d}.jpg'
   if i<96:
    if i in keys:
     k,down=keys[i]
     (p.keyboard.down if down else p.keyboard.up)(k)
    action='pilotStep(1/24);pilotRender()'
   else:
    if i==96:
     p.keyboard.up('w');p.keyboard.up('x')
     p.select_option('#pilotCourse','skyway',force=True)
    action=f"pilotTake({frames[i-96]}/24,'mission')"
   if target.exists() and i<96:
    p.evaluate("pilotStep(1/24)");continue
   if target.exists():continue
   data=p.evaluate("()=>{"+action+";return document.getElementById('view').toDataURL('image/jpeg',.975)}")
   assert not errors,errors
   target.write_bytes(base64.b64decode(data.split(',')[1]))
   if i%12==0: print(i,round(time.monotonic()-start,1),flush=True)
  b.close()

def encode():
 gallery=P('media/ocean-1310')
 gallery.mkdir(exist_ok=True)
 for i,frame in enumerate([38,53,77,113,156,199,220]):
  subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(out/f'view{frame:03d}.jpg'),
   '-vf','scale=640:360:flags=lanczos','-quality','92',str(gallery/f'{i:03d}.webp')],check=True)
 for tape in ['cruise','mission']:
  env=dict(os.environ,OUT=str(out/tape),OCEAN='1',SKYWAY='1',TAPE=tape,MIXED='1')
  subprocess.run([sys.executable,'test/audio-lab.py'],env=env,check=True)
 with wave.open(str(out/'cruise/servo.wav')) as initial,wave.open(str(out/'mission/servo.wav')) as src,wave.open(str(out/'mix.wav'),'wb') as dst:
  dst.setparams(src.getparams());rate=src.getframerate()
  dst.writeframes(initial.readframes(4*rate))
  for a,b in cuts:
   src.setpos(round(rate*a/24));dst.writeframes(src.readframes(round(rate*(b-a)/24)))
 subprocess.run(['ffmpeg','-loglevel','error','-y','-framerate','24','-i',str(out/'view%03d.jpg'),'-i',str(out/'mix.wav'),
  '-vf','scale=1280:720:flags=lanczos,setsar=1,fade=t=out:st=10.25:d=0.25',
  '-af','afade=t=out:st=10.25:d=0.25','-pix_fmt','yuv420p','-c:v','libx264','-threads','4','-crf','21','-maxrate','8200k','-bufsize','10500k','-preset','medium',
  '-c:a','aac','-b:a','160k','-metadata','title=MERIDIAN v1.31.0 / OCEAN FRONT','-movflags','+faststart','media/Meridian-v1310.mp4'],check=True)
if __name__=='__main__':
 if '--encode' not in sys.argv:capture()
 if '--capture' not in sys.argv:encode()
