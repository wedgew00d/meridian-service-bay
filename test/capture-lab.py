"""Render the full-body clip at exact times and encode an MP4 preview with synthesised drive sounds."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import time, os, subprocess, base64, sys
out=Path(os.getenv('OUT','../cruise30'));out.mkdir(exist_ok=True,parents=True)
fps=int(os.getenv('FPS','30'))
w,h=map(int,os.getenv('SIZE','800x450').split('x'))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':w,'height':h});p.set_default_timeout(240000)
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 p.goto(Path('index.html').resolve().as_uri()+'?test=1')
 p.evaluate("""()=>{let q=document.querySelector('#quality');q.value='mid';q.onchange();meridian.pilot.enter()}""")
 start=time.time()
 for f in range(round(fps*4.8)):
  path=out/('%03d.jpg'%f)
  if path.exists() and not os.getenv('REDRAW'):continue
  data=p.evaluate("""t=>{pilotTake(t);return document.getElementById('view').toDataURL('image/jpeg',.995)}""",f/fps)
  assert not errors,str(errors)[:800]
  path.write_bytes(base64.b64decode(data.split(',')[1]))
  if f%6==0:print(f,round(time.time()-start,1),flush=True)
 b.close()
subprocess.run([sys.executable,'test/audio-lab.py'],check=True)
# Review pass at half speed with the input edge held in the legend for 125 ms.
import json
frames=json.loads(subprocess.check_output(['node','test/chase-tape.js']))
script="""[Script Info]
ScriptType: v4.00+
PlayResX: 800
PlayResY: 450
ScaledBorderAndShadow: yes
[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Label,Noto Sans CJK JP,22,&H00FFFFFF,&H00FFFFFF,&H000C0806,&H90000000,-1,0,0,0,100,100,1,0,1,0.7,1,7,25,25,15,1
Style: Mono,DejaVu Sans Mono,17,&H00FFE89D,&H00FFFFFF,&H000C0806,&H90000000,-1,0,0,0,100,100,1,0,1,0.6,1,3,25,25,22,1
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
def stamp(frame):
 t=round(frame/15*100)
 return f'0:00:{t//100:02d}.{t%100:02d}'
def cue(a,b,style,text):
 return f'Dialogue: 0,{stamp(a)},{stamp(b)},{style},,0,0,0,,{text}\n'
for a,b,line in [(0,23,'01   右に２回入力 → フワステ'),(23,58,'02   空中で左に２回入力 → フワステ'),
                 (58,87,'03   R2 を押したまま着地・旋回'),(87,99,'04   噴射を続けて跳躍'),(99,144,'05   R2 を離して慣性で飛ぶ')]:
 script+=cue(a,b,'Label',line)
script+=cue(0,144,'Mono',r'{\an9\pos(775,25)}REPLAY   /   0.5x')
for j,(_,state,speed,height,keys,energy) in enumerate(frames):
 script+=cue(j,j+1,'Mono',r'{\an1\pos(25,428)\1c&H8ED0FF&}'+(keys or 'FREE'))
 script+=cue(j,j+1,'Mono',f'EN {energy:03d}    {speed:05.1f} km/h   ALT {height:04.1f} m')
captions=out/'review.ass'
captions.write_text(script,encoding='utf-8')
# One clean pass with the original audio, then the annotated slow replay.
filters=('[0:v]scale=in_range=full:out_range=tv,format=yuv420p,split[real][slow];'
 '[real]fps=30[first];'
 '[slow]setpts=2*PTS,fps=30,drawbox=y=0:w=iw:h=61:color=0x031423@0.61:t=fill,'
 'drawbox=y=ih-57:w=iw:h=57:color=0x031423@0.69:t=fill,'
 f"ass=filename='{captions}'[second];"
 '[1:a]afade=t=in:d=0.15,afade=t=out:st=4.48:d=0.32,volume=-1.4dB,asplit[clean][replay];'
 '[replay]asetrate=22050,aresample=44100,volume=-2dB[half];'
 '[first][clean][second][half]concat=n=2:v=1:a=1[v][a]')
subprocess.run(['ffmpeg','-loglevel','error','-y','-filter_complex_threads','2','-framerate',str(fps),'-i',str(out/'%03d.jpg'),'-i','../cruise30/servo.wav','-filter_complex',filters,'-map','[v]','-map','[a]','-c:a','aac','-b:a','192k','-c:v','libx264','-preset','fast','-crf','14','-threads','2','-movflags','+faststart','media/Meridian-v192.mp4'],check=True)

# Encode offline fallback images from the WebGL frame sequence.
if fps==30 and (w,h)==(800,450):
 Path('media/cruise').mkdir(exist_ok=True)
 for f in [0,10,21,40,83,103,131]:
  subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(out/f'{f:03d}.jpg'),'-vf','scale=640:360:flags=lanczos','-c:v','libwebp','-quality','90','-threads','1',f'media/cruise/{f:03d}.webp'],check=True)
