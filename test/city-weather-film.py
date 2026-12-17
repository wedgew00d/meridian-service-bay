"""Capture the standalone CITY FRONT player, deterministic 24 fps playback.
Run from the project root. Set CHROME if necessary. Use --stills to
regenerate the preflight gallery, --encode to reuse captured frames.
"""
from pathlib import Path as P
from playwright.sync_api import sync_playwright
import base64,os,subprocess,sys,time
out=P(os.getenv('OUT','../city-film139'))
out.mkdir(exist_ok=True,parents=True)
gallery=P('media/city-front-1390')
photos='--stills' in sys.argv
movie=P('media/Meridian-v1390.mp4')
modes=('clear','sunset','night','rain')
def capture():
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),
   args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
  w,h=map(int,os.getenv('RES','1280x720' if photos else '832x468').split('x'))
  p=b.new_page(viewport={'width':w,'height':h})
  err=[]
  p.on('pageerror',lambda e:err.append(str(e)))
  p.on('console',lambda m:err.append(m.text[:1400]) if m.type=='error' else None)
  p.set_default_timeout(120000)
  start=time.monotonic()
  def boot(mode,weather):
   p.goto(P(os.getenv('APP','city-front.html')).resolve().as_uri()+'?test=1&course='+mode+'&weather='+weather)
   p.evaluate("()=>{let q=document.querySelector('#quality');q.value='mid';q.onchange();meridian.pilot.enter()}")
   p.wait_for_timeout(520)
   assert p.evaluate('meridian.version')=='1.39.0'
   assert not err,err
  def step(t):return p.evaluate('n=>pilotStep(n)',t)
  def render(i,name=''):
   path=out/(name+'.jpg' if photos else f'frame{i:03d}.jpg')
   if '--resume' not in sys.argv or not path.exists():
    data=p.evaluate("()=>{pilotRender();return document.getElementById('view').toDataURL('image/jpeg',.982)}")
    path.write_bytes(base64.b64decode(data.split(',')[1]))
   if photos:
    gallery.mkdir(exist_ok=True)
    for label,width in [(name,1280),(f'{i:03d}',640)]:
     subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(path),'-vf',f'scale={width}:-2:flags=lanczos',
       '-quality','93',str(gallery/(label+'.webp'))],check=True)
   assert not err,err
   if photos or i%12==0:print(path.name,round(time.monotonic()-start,1),flush=True)
  if photos:
   boot('cruise','clear')
   step(.375);p.keyboard.press('c')
   for i,name in enumerate(modes):
    if i:p.keyboard.press('/')
    s=step(0)
    assert s['paused'] and s['weather']==name and abs(s['t']-.375)<.001
    render(i,name)
   p.keyboard.press('c')
   for k in ['w','x']:p.keyboard.down(k)
   s=step(.55)
   assert s['street']['weatherFX']['spray']>0
   render(4,'splash')
   for k in ['w','x']:p.keyboard.up(k)
  elif '--second' not in sys.argv:
   boot('cruise','clear')
   fades='--fades' in sys.argv
   for i in range(146 if fades else 204):
    if i in [15,64,113]:p.keyboard.press('/')
    if i==155:p.keyboard.down('w')
    if i==159:p.keyboard.down('x')
    s=step(1/24)
    assert s['street'] and abs(s['t']-(i+1)/24)<.01
    if i==103:assert s['weatherMix']==[0,0,1,0]
    if i==151:assert s['weatherMix']==[0,0,0,1]
    if i==182:assert s['street']['weatherFX']['spray']>0 and s['velocity']>48
    if not fades or any(k<=i<k+33 for k in [15,64,113]):render(i)
   for k in ['w','x']:p.keyboard.up(k)
  if '--first' not in sys.argv:
   boot('breach','night')
   p.mouse.move(w*.51,h*.42)
   for i in range(108):
    if i==7:p.mouse.down()
    if i==49:p.mouse.up()
    s=step(1/24)
    q=s['street']
    assert s['weather']=='night' and q['breach'] and q['damage']
    if i==39:assert q['wallShots'] and not q['falling']
    if i==70:assert q['falling']==1
    if not photos:render(i+204)
    elif i==5:render(5,'arcade')
    elif i==70:render(6,'collapse')
  assert not err,err
  b.close()

def encode():
 for name,opts in [('road',dict(CITY_WEATHER='1')),('loss',dict(BREACH='1'))]:
  subprocess.run([sys.executable,'test/audio-lab.py'],check=True,env=dict(os.environ,
   TAPE='cruise',OCEAN='1',SURFACE='1',WEATHER='1',CITY_FRONT='1',OUT=str(out/name),**opts))
 subprocess.run(['ffmpeg','-loglevel','error','-y','-framerate','24','-i',str(out/'frame%03d.jpg'),
  '-i',str(out/'road/servo.wav'),'-i',str(out/'loss/servo.wav'),'-filter_complex',
  # Align the idle level of the two individually peak-normalised takes.
  '[1:a]atrim=duration=8.5,volume=-2.7dB,afade=t=out:st=8.36:d=0.14[a];[2:a]atrim=duration=4.5,afade=t=in:st=0:d=0.05[b];[a][b]concat=n=2:v=0:a=1,afade=t=out:st=12.64:d=0.36[aout]',
  '-map','0:v','-map','[aout]','-t','13','-vf','scale=1280:720:flags=lanczos,setsar=1,fade=t=out:st=12.64:d=0.36',
  '-pix_fmt','yuv420p','-c:v','libx264','-threads','4','-crf','17','-maxrate','7900k','-bufsize','9200k','-preset','medium',
  '-c:a','aac','-b:a','160k','-metadata','title=MERIDIAN v1.39.0 / CITY FRONT / Light and rain','-movflags','+faststart',str(movie)],check=True)

if __name__=='__main__':
 if '--encode' not in sys.argv:capture()
 if not photos and not any(k in sys.argv for k in ['--capture','--first','--second']):encode()
