"""Render the full-body clip at exact times and encode an MP4 preview with synthesised drive sounds."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import time, os, subprocess, base64, sys
travel=os.getenv('TAPE')=='inertia'
out=Path(os.getenv('OUT','../inertia30' if travel else '../cuts30'));out.mkdir(exist_ok=True,parents=True)
base=bool(os.getenv('BASE_POSE'))
if base:out=out/'base';out.mkdir(exist_ok=True)
fps=int(os.getenv('FPS','30'))
w,h=map(int,os.getenv('SIZE','800x450').split('x'))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':w,'height':h});p.set_default_timeout(240000)
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 p.goto(Path('index.html').resolve().as_uri()+'?test=1&support=1'+('&pose=115' if base else ''))
 p.evaluate("""()=>{let q=document.querySelector('#quality');q.value='mid';q.onchange();meridian.pilot.enter()}""")
 start=time.time()
 stills=[14,49,65,74,80,88,134]
 if travel:stills=[14,58,65,81,85,131,135]
 selected=os.getenv('FRAMES')
 for f in (map(int,selected.split(',')) if selected else stills if os.getenv('STILLS') else range(round(fps*4.8))):
  path=out/('%03d.jpg'%f)
  if path.exists() and not os.getenv('REDRAW'):continue
  data=p.evaluate("""([t,travel])=>{
    pilotTake(t,travel?'inertia':'action');
    // Use the on-screen SVG and its true projected position, no screen-space keyframes.
    const c=window.captureSurface||=document.createElement('canvas'),src=document.getElementById('view');
    if(c.width!==innerWidth||c.height!==innerHeight){c.width=innerWidth;c.height=innerHeight}
    const g=c.getContext('2d',{willReadFrequently:true});
    g.setTransform(1,0,0,1,0,0);g.drawImage(src,0,0,c.width,c.height);
    const scope=document.getElementById('kiteScope'),r=scope.getBoundingClientRect();
    if(!scope.hidden&&(scope.classList.contains('edge')||r.left<0||r.right>c.width||r.top<0||r.bottom>c.height))throw Error('lost lock at '+t);
    const pixels=g.getImageData(0,0,c.width,c.height).data;
    let lit=0;
    for(let k=1;k<pixels.length;k+=256)if(pixels[k]>36)lit++;
    if(lit<c.width*c.height/640)throw Error('dark frame at '+t);
    if(!scope.hidden){g.save();g.translate(r.x,r.y);g.scale(r.width/100,r.height/100);
    g.shadowColor='#111a';g.shadowBlur=2;g.shadowOffsetY=1;
    g.strokeStyle=g.fillStyle='#ffd18c';
    for(const el of scope.querySelectorAll('path')){
     g.lineWidth=Number(el.getAttribute('stroke-width')||1)*100/r.width;
     const path=new Path2D(el.getAttribute('d'));
     if(el.getAttribute('fill'))g.fill(path);else g.stroke(path);
    }
    g.restore();g.translate(r.left+r.width/2,r.bottom);
    g.fillStyle='#071320dc';g.fillRect(-49,-10,98,18);
    g.fillStyle='#ffbf68';g.fillRect(-49,7,98,1);
    g.font='bold 10px monospace';g.fillText(document.getElementById('kiteName').textContent,-43,2);
    g.fillStyle='#f4faff';g.fillText(document.getElementById('kiteMeters').textContent,6,2);
    const hit=document.getElementById('pulseHit');
    if(!hit.hidden){g.fillStyle='#071320dc';g.fillRect(-30,-r.height-12,60,16);g.fillStyle='#acf6ff';g.fillText(hit.textContent,-26,-r.height);}
    g.setTransform(1,0,0,1,0,0);}
    const stats=meridian.pilot.info(),beam=stats.beamLevel>.01;
    const label=stats.cutStage?(stats.heavyCut?'BURST':'CUT 0'+stats.cutStage):stats.focus<0?'FREE':stats.attackHeld?'CHARGE':({quick:'QUICK',float:'FLOAT',coast:'COAST',rise:'RISE',fall:'FALL',idle:'READY',brake:'BRAKE',land:'LAND',apex:'APEX',lift:'LIFT'})[stats.state]||'GLIDE';
    const accent=stats.heavyCut?'#ffbe76':'#85faff';
    g.translate(0,19);g.fillStyle='#061526de';g.fillRect(241,356,318,29);
    g.fillStyle=accent;g.fillRect(241,356,2,29);g.font='bold 12px monospace';
    g.fillText(label,253,374);g.fillStyle='#eaf7ff';
    g.fillText((stats.velocity*3.6).toFixed(0).padStart(3)+' km/h',336,374);
    g.fillText(stats.distance===null?'—':stats.distance.toFixed(1)+' m',426,374);
    g.fillStyle=beam?'#b992ff':accent;g.fillText(stats.height>.5?Math.round(stats.height)+'m':stats.cutHits?'×'+stats.cutHits:'',518,374);
    return c.toDataURL('image/jpeg',.995);
  }""",[f/fps,travel])
  assert not errors,str(errors)[:800]
  path.write_bytes(base64.b64decode(data.split(',')[1]))
  if f%6==0 or os.getenv('STILLS'):print(f,round(time.time()-start,1),flush=True)
 b.close()
if selected or os.getenv('SCRATCH') or travel and os.getenv('STILLS'):
 sys.exit(0)
if travel and not base:
 subprocess.run([sys.executable,'test/audio-lab.py'],check=True)
 sys.exit(0)
if base:
 # Reuse the same input and camera rather than overlaying a second simulation.
 assert (out.parent/'143.jpg').exists() and fps==30 and (w,h)==(800,450)
 subprocess.run([sys.executable,'test/compare-pose.py',str(out.parent)],check=True)
 sys.exit(0)
# Encode offline fallback images from the WebGL frame sequence.
if fps==30 and (w,h)==(800,450):
 Path('media/cuts').mkdir(exist_ok=True)
 for f in stills:
  subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(out/f'{f:03d}.jpg'),'-vf','scale=640:360:flags=lanczos','-c:v','libwebp','-quality','90','-threads','1',f'media/cuts/{f:03d}.webp'],check=True)
if os.getenv('STILLS'):sys.exit(0)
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
for a,b,line in [(0,18,'01   背面から見た構え'),
                 (18,29,'02   横ステップからフワステへ'),
                 (29,45,'03   片膝を引き上げ、逆脚を後方へ'),
                 (45,56,'04   空中で急加速して間合いを詰める'),
                 (56,66,'05   腰を落として横一閃'),
                 (66,76,'06   前脚を引き上げて斬り上げ'),
                 (76,94,'07   空中で脚を入れ替えて叩き下ろす'),
                 (94,123,'08   三段目の入力を長押しして溜める'),
                 (123,144,'09   離すと同時に踏み込んで溜め斬り')]:
 script+=cue(a,b,'Label',line)
script+=cue(0,144,'Mono',r'{\an9\pos(775,25)}REPLAY   /   0.5x')
for j,(_,state,speed,distance,keys,hits,rounds) in enumerate(frames):
 script+=cue(j,j+1,'Mono',r'{\an1\pos(25,428)\1c&H8ED0FF&}'+(keys or 'FREE'))
 script+=cue(j,j+1,'Mono',r'{\an3\pos(775,427)}'+f'CUT {hits:02d} / {rounds:02d}    {speed:03.0f} km/h')
captions=out/'review.ass'
captions.write_text(script,encoding='utf-8')
# One tracked pass with the original audio, then the annotated slow replay.
filters=('[0:v]scale=in_range=full:out_range=tv,format=yuv420p,split[real][slow];'
 '[real]fps=30[first];'
 '[slow]setpts=2*PTS,fps=30,drawbox=y=0:w=iw:h=61:color=0x031423@0.61:t=fill,'
 'drawbox=y=ih-57:w=iw:h=57:color=0x031423@0.69:t=fill,'
 f"ass=filename='{captions}'[second];"
 '[1:a]afade=t=in:d=0.15,afade=t=out:st=4.48:d=0.32,volume=-1.4dB,asplit[clean][replay];'
 '[replay]asetrate=22050,aresample=44100,volume=-2dB[half];'
 '[first][clean][second][half]concat=n=2:v=1:a=1[v][a]')
subprocess.run(['ffmpeg','-loglevel','error','-y','-filter_complex_threads','2','-framerate',str(fps),'-i',str(out/'%03d.jpg'),'-i',str(out/'servo.wav'),'-filter_complex',filters,'-map','[v]','-map','[a]','-c:a','aac','-b:a','192k','-c:v','libx264','-preset','fast','-crf','14','-threads','2','-movflags','+faststart','media/Meridian-v1160.mp4'],check=True)
