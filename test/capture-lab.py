"""Render the full-body clip at exact times and encode an MP4 preview with synthesised drive sounds."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import time, os, subprocess, base64, sys
out=Path(os.getenv('OUT','../boost-frames'));out.mkdir(exist_ok=True,parents=True)
fps=int(os.getenv('FPS','15'))
w,h=map(int,os.getenv('SIZE','640x360').split('x'))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':w,'height':h});p.set_default_timeout(240000)
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 p.goto(Path('index.html').resolve().as_uri()+'?test=1')
 p.evaluate("""()=>{let q=document.querySelector('#quality');q.value='mid';q.onchange();meridian.motion.enter()}""")
 start=time.time()
 for f in range(round(fps*4.8)):
  path=out/('%03d.jpg'%f)
  if path.exists() and not os.getenv('REDRAW'):continue
  data=p.evaluate("""t=>{labTake(t);return document.getElementById('view').toDataURL('image/jpeg',.995)}""",f/fps)
  assert not errors,str(errors)[:800]
  path.write_bytes(base64.b64decode(data.split(',')[1]))
  if f%6==0:print(f,round(time.time()-start,1),flush=True)
 b.close()
subprocess.run([sys.executable,'test/audio-lab.py'],check=True)
subprocess.run(['ffmpeg','-loglevel','error','-y','-filter_threads','2','-framerate',str(fps),'-i',str(out/'%03d.jpg'),'-i','../boost-frames/servo.wav','-af','afade=t=in:d=0.15,afade=t=out:st=4.48:d=0.32,volume=-1.4dB','-c:a','aac','-b:a','192k','-vf','scale=in_range=full:out_range=tv,fps=30,format=yuv420p','-c:v','libx264','-preset','fast','-crf','14','-threads','2','-movflags','+faststart','media/Meridian-v150.mp4'],check=True)

# Encode offline fallback images from the WebGL frame sequence.
if fps==15 and (w,h)==(640,360):
 Path('media/boost').mkdir(exist_ok=True)
 for f in [0,9,16,24,34,44,57]:
  subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(out/f'{f:03d}.jpg'),'-c:v','libwebp','-quality','90','-threads','1',f'media/boost/{f:03d}.webp'],check=True)
