"""Render the full-body clip at exact times and encode an MP4 preview with synthesised drive sounds."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import time, os, subprocess, base64, sys
out=Path(os.getenv('OUT','../flow30'));out.mkdir(exist_ok=True,parents=True)
fps=int(os.getenv('FPS','30'))
w,h=map(int,os.getenv('SIZE','800x450').split('x'))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':w,'height':h});p.set_default_timeout(240000)
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 p.goto(Path('index.html').resolve().as_uri()+'?test=1')
 p.evaluate("""()=>{let q=document.querySelector('#quality');q.value='mid';q.onchange();meridian.pilot.enter()}""")
 start=time.time()
 stills=[47,51,59,91,121,127,134]
 for f in (stills if os.getenv('STILLS') else range(round(fps*4.8))):
  path=out/('%03d.jpg'%f)
  if path.exists() and not os.getenv('REDRAW'):continue
  data=p.evaluate("""t=>{
    pilotTake(t,'flow');
    // Use the on-screen SVG and its true projected position, no screen-space keyframes.
    const c=document.createElement('canvas'),src=document.getElementById('view');
    c.width=innerWidth;c.height=innerHeight;
    const g=c.getContext('2d');
    g.drawImage(src,0,0,c.width,c.height);
    const scope=document.getElementById('kiteScope'),r=scope.getBoundingClientRect();
    if(scope.hidden||scope.classList.contains('edge')||r.left<0||r.right>c.width||r.top<0||r.bottom>c.height)throw Error('lost lock at '+t);
    const pixels=g.getImageData(0,0,c.width,c.height).data;
    let lit=0;
    for(let k=1;k<pixels.length;k+=256)if(pixels[k]>36)lit++;
    if(lit<c.width*c.height/640)throw Error('dark frame at '+t);
    g.save();g.translate(r.x,r.y);g.scale(r.width/100,r.height/100);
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
    g.setTransform(1,0,0,1,0,0);
    const stats=meridian.pilot.info(),rush=stats.near>=0&&stats.charge===1;
    const blade=stats.state==='blade',heavy=stats.heavy,beam=stats.state==='beam';
    const label=blade?'BURST CUT':beam?stats.height>.03?'AIR BEAM':stats.steps?'STEP BEAM':'GLIDE':rush?'RELEASE':stats.attackHeld?'PULSE':stats.height>.1?'FLOAT':stats.velocity>0?'BOOST':'READY';
    const accent=rush||heavy?'#ffbe76':'#85faff';
    g.fillStyle='#061526de';g.fillRect(267,367,266,26);
    g.fillStyle=accent;g.fillRect(267,367,2,26);g.font='bold 12px monospace';
    g.fillText(label,279,384);
    if(blade){
     g.fillText(stats.cutHits?'HIT  '+stats.cutHits:'RUSH',460,384);
     for(let i=0;i<3;i++){g.fillStyle=heavy||i<stats.stage?accent:'#4e6171';g.fillRect(371+25*i,378,20,5)}
    }else{
     g.fillStyle='#43566a';g.fillRect(366,378,148,5);
     g.fillStyle=accent;g.fillRect(366,378,148*(beam?stats.beamLevel:stats.charge),5);
    }
    return c.toDataURL('image/jpeg',.995);
  }""",f/fps)
  assert not errors,str(errors)[:800]
  path.write_bytes(base64.b64decode(data.split(',')[1]))
  if f%6==0 or os.getenv('STILLS'):print(f,round(time.time()-start,1),flush=True)
 b.close()
# Encode offline fallback images from the WebGL frame sequence.
if fps==30 and (w,h)==(800,450):
 Path('media/flow').mkdir(exist_ok=True)
 for f in stills:
  subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(out/f'{f:03d}.jpg'),'-vf','scale=640:360:flags=lanczos','-c:v','libwebp','-quality','90','-threads','1',f'media/flow/{f:03d}.webp'],check=True)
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
for a,b,line in [(0,36,'01   連射しながらチャージ'),(36,49,'02   20 m を切っても連射を維持'),
                 (49,65,'03   離した瞬間に踏み込んで溜め斬り'),(65,92,'04   後退して再チャージ'),
                 (92,118,'05   左へ移動しながら満充電に'),(118,124,'06   左への慣性を残して照射'),
                 (124,129,'07   照射中に右ステップ'),(129,144,'08   ジャンプで上昇しながら照射')]:
 script+=cue(a,b,'Label',line)
script+=cue(0,144,'Mono',r'{\an9\pos(775,25)}REPLAY   /   0.5x')
for j,(_,state,speed,height,keys,energy) in enumerate(frames):
 script+=cue(j,j+1,'Mono',r'{\an1\pos(25,428)\1c&H8ED0FF&}'+(keys or 'FREE'))
 script+=cue(j,j+1,'Mono',f'EN {energy:03d}    {speed:05.1f} km/h   ALT {height:04.1f} m')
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
subprocess.run(['ffmpeg','-loglevel','error','-y','-filter_complex_threads','2','-framerate',str(fps),'-i',str(out/'%03d.jpg'),'-i',str(out/'servo.wav'),'-filter_complex',filters,'-map','[v]','-map','[a]','-c:a','aac','-b:a','192k','-c:v','libx264','-preset','fast','-crf','14','-threads','2','-movflags','+faststart','media/Meridian-v1131.mp4'],check=True)
