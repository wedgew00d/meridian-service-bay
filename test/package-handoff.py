"""Juxtapose two native renders and their measured camera tracks, without interpolation."""
import json,subprocess,sys,shutil,tempfile
from pathlib import Path as P
sources=[P(p) for p in sys.argv[1:3]]
frames=[json.loads((s/'frames.json').read_text()) for s in sources]
assert frames[0]==frames[1] and len(frames[0])==222, 'The pilot or lock path changed'
times=list(range(1640,2168,4))+list(range(1988,2108))+[2107]*36
cyan='#89ffeb'
warm='#ffac84'
tracks=[{q['tick']:q for q in json.loads((s/'trace.json').read_text())} for s in sources]
for trace,run in zip(tracks,frames):
 for t,phase,_,x,z,_,yaw,*rest in run:
  assert [phase,x,z,yaw]==[trace[t][k] for k in ('phase','x','z','yaw')]
at=next(t for t,q in tracks[0].items() if q['phase']=='boss')
assert at==2058 and tracks[1][at]['phase']=='boss'
def text(x,y,size,label,col='#ecf6ff',font='Noto Sans CJK JP',weight=700,anchor='start'):
 return f'<text x="{x}" y="{y}" fill="{col}" font-weight="{weight}" font-family="{font}" font-size="{size}" text-anchor="{anchor}">{label}</text>'
def line(x,y,x2,y2,col,width=1):
 return f'<path d="M{x} {y} L{x2} {y2}" stroke="{col}" stroke-width="{width}"/>'
svg=['<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720">',
 text(28,39,21,'M E R I D I A N',cyan,'DejaVu Sans'),text(230,39,17,'/    BREAKWATER     01','#a2bacd','DejaVu Sans'),
 text(1252,39,19,'緊急警報から CARMINE 乱入まで',anchor='end'),line(28,58,1252,58,'#365061'),
 line(640,68,640,672,'#122838',3)]
for j,(col,ver,name) in enumerate([(warm,'v1.24.0','修正前'),(cyan,'v1.24.1','修正後')]):
 offset=j*640
 left=offset+58
 trace=tracks[j]
 def X(t):return left+(t-1640)*550/528
 svg+=[text(offset+28,94,22,ver,col,'DejaVu Sans'),text(offset+145,94,19,name),
  line(offset,109,offset+640,109,col,3),
  text(offset+28,512,19,'乱入した瞬間のカメラ回転量'),
  text(offset+607,515,33,f"{trace[at]['degrees']:.2f}°",col,'DejaVu Sans',anchor='end')]
 for d in [40,20,0]:
  y=620-2*d
  svg+=[line(left,y,left+550,y,'#3b5061'),text(left-10,y+5,13,f'{d}°','#b2c6d4','DejaVu Sans',400,'end')]
 for t,label in [(1712,'9 機目撃破'),(2058,'CARMINE 乱入')]:
  x=X(t)
  svg+=[line(x,536,x,627,'#6c828f'),text(x,650,15,label,'#c5d6e0',anchor='middle')]
 points=' '.join(f"{X(t):.2f},{620-2*q['degrees']:.2f}" for t,q in trace.items())
 svg+=[f'<polyline points="{points}" stroke="{col}" stroke-width="2.3" fill="none" stroke-linejoin="round"/>',
       f'<circle cx="{X(at)}" cy="{620-2*trace[at]["degrees"]}" r="4" fill="{col}"/>']
svg+=[line(28,668,1252,668,'#365061'),text(28,700,17,'同一入力　／　射撃を継続し、9 機目の撃破直後に右ブースト','#dbe7ed'),
  text(1252,700,16,'グラフは 1/120 秒ごとの視点の変化量','#aabfcc',anchor='end'),'</svg>']
with tempfile.TemporaryDirectory() as scratch:
 tmp=P(scratch);layout=tmp/'layout.svg';layout.write_text(''.join(svg))
 args=['ffmpeg','-hide_banner','-loglevel','error','-y','-filter_complex_threads','2']
 for i,d in enumerate(sources):
  for n,t in enumerate(times):
   filename=f'{(t-1640)//4:03d}.jpg' if t%4==0 else f't{t}.jpg'
   shutil.copyfile(d/filename,tmp/f'{i}-{n:03d}.jpg')
  args+=['-framerate','30','-i',str(tmp/f'{i}-%03d.jpg')]
 args+=['-i',str(layout)]
 filters=['[0:v][1:v]hstack,pad=1280:720:0:110:color=0x06131e[clips];[clips][2:v]overlay=eof_action=repeat']
 font='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
 for label,a,b in [('1.00 x',0,131),('0.25 x',132,251),('HOLD',252,287)]:
  filters.append(f"drawtext=fontfile={font}:text='{label}':fontsize=18:fontcolor=white:x=(w-tw)/2:y=24:enable='between(n,{a},{b})'")
 for left in [58,698]:
  x=f'{left}-2+550/528*if(lt(n,132),4*n,min(467,348+n-132))'
  filters.append(f"drawtext=fontfile={font}:text='▼':fontsize=16:fontcolor=white:x='{x}-tw/2+2':y=521")
 subprocess.run(args+['-filter_complex',','.join(filters),'-pix_fmt','yuv420p','-c:v','libx264','-preset','fast','-crf','17','-threads','3','-movflags','+faststart','-metadata','title=MERIDIAN / Camera handoff v1.24.0 vs v1.24.1','media/Meridian-Camera-v1240-v1241.mp4'],check=True)
