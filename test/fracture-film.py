"""Record a single playable take in CITY FRONT. Run from project root.
CHROME=/path/to/chromium python3 test/fracture-film.py [--stills | --encode | --resume]
"""
from pathlib import Path as P
from playwright.sync_api import sync_playwright
import os,base64,subprocess,sys,time

out=P(os.getenv('OUT','../city-film138'))
out.mkdir(exist_ok=True,parents=True)
photos='--stills' in sys.argv
stills={5:'avenue',39:'glass',54:'beam',70:'fall',93:'shock',143:'embers',176:'crossing'}

def capture():
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),
    args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
  w,h=map(int,os.getenv('RES','1280x720' if photos else '832x468').split('x'))
  p=b.new_page(viewport={'width':w,'height':h})
  err=[]
  p.on('pageerror',lambda e:err.append(str(e)))
  p.on('console',lambda m:err.append(m.text[:1600]) if m.type=='error' else None)
  p.set_default_timeout(125000)
  p.goto(P('city-front.html').resolve().as_uri()+'?test=1')
  p.evaluate("()=>{let q=document.querySelector('#quality');q.value='mid';q.onchange();meridian.pilot.enter()}")
  p.wait_for_timeout(500)
  p.select_option('#sortieSelect','breach',force=True)
  p.mouse.move(w*.51,h*.42)
  start=time.monotonic()
  for i in range(192):
   if i==7:p.mouse.down()
   if i==49:p.mouse.up()
   if i==148:p.keyboard.down('w')
   if i==152:p.keyboard.down('x')
   if i==177:p.keyboard.up('x')
   if i==179:p.keyboard.up('w')
   s=p.evaluate('pilotStep(1/24)')
   q=s['street']
   assert q['breach'] and q['damage'] and abs((i+1)/24-s['t'])<.01
   if i==39:assert q['wallShots'] and not q['falling']
   if i==70:assert q['falling']==1
   if i==144:assert q['demolished']==1 and q['props']>0
   if i==177:assert s['x']<452
   if photos and i not in stills:continue
   path=out/(stills[i]+'.jpg' if photos else f'frame{i:03d}.jpg')
   if '--resume' not in sys.argv or not path.exists():
    data=p.evaluate("()=>{pilotRender();return document.getElementById('view').toDataURL('image/jpeg',.982)}")
    path.write_bytes(base64.b64decode(data.split(',')[1]))
    if photos:
     dest=P('media/city-front-1381')
     dest.mkdir(exist_ok=True)
     for file,width in [(stills[i],1280),(f'{list(stills).index(i):03d}',640)]:
      subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(path),'-vf',f'scale={width}:-2:flags=lanczos','-quality','92',str(dest/(file+'.webp'))],check=True)
   assert not err,err
   if photos or i%12==0:print(path.name,round(s['x'],2),q['wallShots'],q['props'],q['demolished'],round(time.monotonic()-start,1),flush=True)
  assert not err,err
  b.close()

def encode():
 subprocess.run([sys.executable,'test/audio-lab.py'],check=True,env=dict(os.environ,
    TAPE='cruise',OCEAN='1',SURFACE='1',WEATHER='1',CITY_FRONT='1',BREACH='1',OUT=str(out/'audio')))
 subprocess.run(['ffmpeg','-loglevel','error','-y','-framerate','24','-i',str(out/'frame%03d.jpg'),
   '-i',str(out/'audio/servo.wav'),'-t','8','-vf','scale=1280:720:flags=lanczos,setsar=1,fade=t=out:st=7.71:d=0.29',
   '-af','afade=t=out:st=7.71:d=0.29','-pix_fmt','yuv420p','-c:v','libx264','-threads','4',
   '-crf','18','-maxrate','7450k','-bufsize','8600k','-preset','medium','-c:a','aac','-b:a','160k',
   '-metadata','title=MERIDIAN v1.38.1 / CITY FRONT / BREACH','-movflags','+faststart','media/Meridian-v1381.mp4'],check=True)

if __name__=='__main__':
 if '--encode' not in sys.argv:capture()
 if not photos and '--capture' not in sys.argv:encode()
