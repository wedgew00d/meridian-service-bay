"""Record the actual WebGL client with a fixed pilot clock.
CHROME=/path/to/chromium python3 test/stratos-film.py [--city | --front] [--stills]
"""
from pathlib import Path as P
from playwright.sync_api import sync_playwright
import os,base64,subprocess,sys,time,wave
front='--front' in sys.argv
city='--city' in sys.argv
out=P(os.getenv('OUT','../front-film' if front else '../metropolis-film' if city else '../stratos-film'))
out.mkdir(exist_ok=True,parents=True)
# Match the three OfflineAudioContext inputs in audio-lab.py.
keys={0:('w',1),9:('x',1),38:('a',1),47:('a',0),60:('x',0),
      65:('Space',1),71:('Space',0),76:('d',1),79:('z',1),80:('z',0),86:('d',0),
      106:('x',1),140:('x',0),141:('w',0)}
clips=[('cruise',144,0),('mission',60,27),('eclipse',96,448)]
stills={31:'clear',44:'turn',76:'climb',96:'cruise',154:'rain',214:'night',264:'burst'}
if city:
 stills={4:'moon',45:'bank',86:'step',135:'bay',154:'sortie',213:'ring',264:'blast'}
if front:
 clips=[('cruise',72,0),('rooftop',88,0),('mission',42,27),('eclipse',62,474)]
 keys={0:('w',1),9:('x',1),70:('x',0),71:('w',0)}
 roof={0:[('Space',1)],21:[('a',1),('x',1)],27:[('x',0),('a',0),('Space',0)]}
 stills={4:'avenue',42:'boost',108:'climb',141:'rooftop',170:'sortie',210:'ring',245:'blast'}
photos='--stills' in sys.argv
def capture():
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),
    args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
  w,h=map(int,os.getenv('RES','1280x720' if photos else '800x450').split('x'))
  p=b.new_page(viewport={'width':w,'height':h})
  err=[]
  p.on('pageerror',lambda e:err.append(str(e)))
  p.on('console',lambda m:err.append(m.text[:850]) if m.type=='error' else None)
  p.set_default_timeout(125000)
  p.goto(P('city-front.html' if front else 'metropolis.html' if city else 'sky.html').resolve().as_uri()+'?test=1')
  p.evaluate("()=>{let q=document.querySelector('#quality');q.value='mid';q.onchange();meridian.pilot.enter()}")
  p.wait_for_timeout(545)
  start=time.monotonic()
  i=0
  for mode,n,offset in clips:
   if mode=='cruise':
    p.click('#sail')
   elif mode=='rooftop':
    p.keyboard.press('r')
   else:
    p.keyboard.press('c')
    if not front:p.select_option('#pilotCourse','climate-'+('rain' if not city and mode=='mission' else 'night'),force=True)
    p.select_option('#pilotCourse','skyway' if mode=='mission' else 'eclipse',force=True)
    p.click('#sortieWatch')
    p.evaluate('(s)=>pilotStep(s)',offset/24)
   for j in range(n):
    if mode=='rooftop':
     for name,down in roof.get(j,[]):(p.keyboard.down if down else p.keyboard.up)(name)
    if mode=='cruise':
     if i in keys:
      name,down=keys[i]
      (p.keyboard.down if down else p.keyboard.up)(name)
     if not (front or city) and i==52:p.keyboard.press('/')
    s=p.evaluate('pilotStep(1/24)')
    assert s['front'] if front else s['sky'] and s['flight']['enabled']
    if mode=='rooftop' and j>=55:assert s['street']['level']=='roof'
    if mode not in ('cruise','rooftop'):
     assert s['demo'] and s['weather']==('clear' if front else 'rain' if not city and mode=='mission' else 'night')
     assert abs((j+1+offset)/24-s['t'])<.01
    path=out/f'frame{i:03d}.jpg'
    if photos:
     if i not in stills:
      i+=1
      continue
     path=out/(stills[i]+'.jpg')
    if '--resume' not in sys.argv or not path.exists():
     data=p.evaluate("()=>{pilotRender();return document.getElementById('view').toDataURL('image/jpeg',.982)}")
     path.write_bytes(base64.b64decode(data.split(',')[1]))
     if photos:
      dest=P('media/city-front-1370' if front else 'media/metropolis-1350' if city else 'media/stratos-1340')
      dest.mkdir(exist_ok=True)
      for file,width in [(stills[i],1280),(f'{list(stills).index(i):03d}',640)]:
       subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(path),'-vf',f'scale={width}:-2:flags=lanczos','-quality','92',str(dest/(file+'.webp'))],check=True)
      print('Saved',path,flush=True)
    assert not err,err
    if not i%12:print(i,mode,s['weather'],round(s['height'],2),round(time.monotonic()-start,1),flush=True)
    i+=1
  b.close()

def encode():
 for mode,n,k in clips:
  if '--reuse-audio' in sys.argv and (out/mode/'servo.wav').exists():continue
  subprocess.run([sys.executable,'test/audio-lab.py'],check=True,env=dict(os.environ,
    TAPE='mission' if mode=='eclipse' else 'cruise' if mode=='rooftop' else mode,ROOFTOP=str(int(mode=='rooftop')),ECLIPSE=str(int(mode=='eclipse')),OCEAN='1',
    SKYWAY='1',MIXED='1',SURFACE='1',WEATHER='1',STRATOS=str(int(not front)),CITY_FRONT=str(int(front)),METROPOLIS=str(int(city)),OUT=str(out/mode)))
 with wave.open(str(out/'mix.wav'),'wb') as mix:
  for j,(mode,n,k) in enumerate(clips):
   with wave.open(str(out/mode/'servo.wav')) as a:
    if not j:mix.setparams(a.getparams())
    rate=a.getframerate()
    a.setpos(round(k*rate/24))
    mix.writeframes(a.readframes(round(n*rate/24)))
 if '--audio-only' in sys.argv:return
 end=sum(n for _,n,_ in clips)/24-.29
 subprocess.run(['ffmpeg','-loglevel','error','-y','-framerate','24','-i',str(out/'frame%03d.jpg'),'-i',str(out/'mix.wav'),
   '-vf',f'scale=1280:720:flags=lanczos,setsar=1,fade=t=out:st={end}:d=0.29',
   '-af',f'afade=t=out:st={end}:d=0.29','-pix_fmt','yuv420p','-c:v','libx264','-threads','4',
   '-crf','18','-maxrate','7450k','-bufsize','8600k','-preset','medium','-c:a','aac','-b:a','160k',
   '-metadata','title=MERIDIAN v1.37.0 / CITY FRONT' if front else 'title=MERIDIAN v1.35.0 / METROPOLIS' if city else 'title=MERIDIAN v1.34.0 / STRATOS','-movflags','+faststart','media/Meridian-v1370.mp4' if front else 'media/Meridian-v1350.mp4' if city else 'media/Meridian-v1340.mp4'],check=True)
if __name__=='__main__':
 if '--encode' not in sys.argv and '--audio-only' not in sys.argv:capture()
 if not photos and '--capture' not in sys.argv:encode()
