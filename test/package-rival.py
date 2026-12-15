"""Cut the game capture at real time. Each bar follows the corresponding fixed tick."""
import json,math,os,subprocess,sys
from pathlib import Path as P
src=P(os.getenv('OUT','../duel121'))
def ff(*args):
 subprocess.run(['ffmpeg','-y','-v','error','-threads','2','-filter_threads','2',*map(str,args)],check=True)
def label(s,x,y,size,c,jp=False):
 font='/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc' if jp else '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
 return f"drawtext=fontfile={font}:text='{s}':expansion=none:fontsize={size}:fontcolor={c}:x={x}:y={y}"
if len(sys.argv)==1 or sys.argv[1]=='stills':
 path=P('media/rival')
 path.mkdir(exist_ok=True)
 for i,n in enumerate([253,48,100,115,186,200,310]):
  ff('-i',src/f'rival{n:03d}.jpg','-vf','scale=640:360:flags=lanczos','-c:v','libwebp','-quality','92','-threads','1',path/f'{i:03d}.webp')
if len(sys.argv)>1 and sys.argv[1]=='stills':sys.exit(0)
frames=348
stats=[json.loads((src/f'rival{j:03d}.json').read_text()) for j in range(frames)]
assert all(abs(d['t']-i/24)<1e-7 for i,d in enumerate(stats))
end=stats[-1]
assert end['rival']['result']=='win' and end['state']['cuts']==3 and end['rival']['counters']==2
blue='0x83f3ff';red='0xff697e';white='0xfcfaff'
overlay=['scale=1280:720:flags=lanczos','setsar=1',
 'drawbox=x=0:y=639:w=iw:h=81:color=0x030d18@0.92:t=fill',
 'drawbox=x=0:y=639:w=iw:h=1:color=0xb4d6ee@0.3:t=fill',
 label('MERIDIAN     /     v1.21.0','(w-tw)/2',651,14,'0xadc3d5')]
cues=[(0,'一騎打ち　／　黒と赤のライバル機'),
 (43,'横ステップで誘導を切り、空中へ'),
 (84,'照射の予告を見て、射線の外へ'),
 (109,'照射後の隙にチャージ射撃'),
 (142,'シールドを割って距離を詰める'),
 (173,'空中からの斬撃をシールドで受ける'),
 (218,'次の一撃に備えてチャージ'),
 (243,'横にかわして、すぐに踏み込む'),
 (268,'溜め斬りから三連斬りへ'),
 (310,f"VICTORY     /     {end['rival']['finish']:.1f} s")]
for i,(start,text) in enumerate(cues):
 stop=cues[i+1][0] if i+1<len(cues) else frames
 final=i==len(cues)-1
 overlay.append(label(text,'(w-tw)/2',676,23,blue if final else white,not final)+f":enable='between(n,{start},{stop-1})'")
for x,key,name,c in [(30,'state','AT–12 S    /    PILOT',blue),(958,'rival','CARMINE    /    RIVAL',red)]:
 overlay.extend([label(name,x,651,15,c),f'drawbox=x={x}:y=716:w=292:h=3:color={c}@0.8:t=fill'])
 for tag,prop,cap,y,col in [('SH','shield',60,674,c),('HP','hp',120,694,'0xfff1d4')]:
  overlay.extend([label(tag,x,y,13,col),f'drawbox=x={x+33}:y={y+3}:w=216:h=5:color=0x2f4051:t=fill'])
  first=0
  for i,st in enumerate(stats):
   val=math.ceil(st[key][prop])
   if i+1<frames and math.ceil(stats[i+1][key][prop])==val:continue
   on=f":enable='between(n,{first},{i})'"
   overlay.append(label(str(val),x+260,y,13,col)+on)
   if val:overlay.append(f'drawbox=x={x+33}:y={y+3}:w={max(1,round(216*val/cap))}:h=5:color={col}:t=fill'+on)
   first=i+1
overlay+=['fade=t=in:st=0:d=0.1','fade=t=out:st=14.28:d=0.21']
filterfile=src/'labels.txt'
filterfile.write_text(','.join(overlay))
ff('-framerate','24','-i',src/'rival%03d.jpg','-i',src/'servo.wav','-filter_script:v',filterfile,
   '-af','afade=t=in:st=0:d=0.05,afade=t=out:st=14.2:d=0.29','-t','14.5','-pix_fmt','yuv420p',
   '-c:v','libx264','-threads','3','-crf',os.getenv('CRF','19'),'-preset','medium','-c:a','aac','-b:a','160k',
   '-metadata','title=MERIDIAN v1.21.0 / CARMINE','-movflags','+faststart','media/Meridian-v1210.mp4')

