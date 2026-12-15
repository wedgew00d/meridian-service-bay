"""Encode the 20 s highlights; all captions use the actual simulation clock."""
from pathlib import Path as P
import json,os,subprocess as sp,sys,wave
src=P(os.getenv('OUT','../take1241'))
def ff(*args):
 sp.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-filter_threads','2','-threads','2',*map(str,args)],check=True)
out=P('media/mission');out.mkdir(exist_ok=True)
if 'gallery' in sys.argv:
 for i,t in enumerate([210,0,825,1795,2340,3420,3870]):
  ff('-i',src/f'mission{t:04d}.jpg','-vf','scale=640:360:flags=lanczos','-c:v','libwebp','-quality','91',out/f'{i:03d}.webp')
 sys.exit(0)
cuts=[(0,3.5),(6,8.5),(13.5,16),(17,21),(26.5,33)]
frames=[0]*24+[i for a,b in cuts for i in range(int(a*120),int(b*120),5)]
assert len(frames)==480
stats=[json.loads((src/f'mission{i:04d}.json').read_text()) for i in frames]
report=stats[-1]['mission']['report']
assert report and report['win'] and report['kills']==9 and report['rank']=='S'
for j,t in enumerate(frames):
 path=src/f'cut{j:04d}.jpg'
 if path.is_symlink():path.unlink()
 path.symlink_to(f'mission{t:04d}.jpg')
with wave.open(str(src/'servo.wav')) as sound,wave.open(str(src/'edit.wav'),'wb') as dest:
 dest.setparams(sound.getparams())
 r=sound.getframerate()
 dest.writeframes(bytes(4*r))
 for a,b in cuts:
  sound.setpos(round(r*a));dest.writeframes(sound.readframes(round(r*(b-a))))
filters=['scale=1280:720:flags=lanczos','setsar=1']
blue='0x90ffeb';red='0xff827e';white='0xf1faff'
def title(s,x,y,size,c,first,last,jp=False):
 font='/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc' if jp else '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
 filters.append(f"drawtext=fontfile={font}:text='{s}':expansion=none:fontsize={size}:fontcolor={c}:x={x}:y={y}:shadowx=1:shadowy=2:shadowcolor=black@.55:enable='between(n,{first},{last})'")
filters+=["drawbox=x=0:y=0:w=635:h=ih:color=0x031121@0.77:t=fill:enable='lte(n,23)'",
 "drawbox=x=0:y=647:w=iw:h=73:color=0x031121@0.92:t=fill:enable='gte(n,24)'",
 "drawbox=x=0:y=647:w=iw:h=1:color=0xbaf6ff@.39:t=fill:enable='gte(n,24)'"]
title('MERIDIAN     /     MISSION  01',68,241,21,blue,0,23)
title('BREAKWATER',64,289,66,white,0,23)
title('薄明の迎撃線',68,382,33,white,0,23,True)
title('DECK 07    /    320 × 320 M',68,462,18,blue,0,23)
title('MERIDIAN     /     v1.24.1',32,667,15,blue,24,479)
title('01     BREAKWATER',32,691,13,white,24,479)
captions=[(24,'第一波　／　第七甲板で迎撃開始'),(108,'第二波　／　上空から増援'),(168,'第三波　／　次の編隊へ連続ロック'),
 (228,'警戒　／　未確認機が急速接近'),(268,'CARMINE 乱入　／　一騎打ちへ'),
 (324,'ステップで誘導を切って反撃'),(358,'CARMINE II　／　限界駆動'),(422,'敵機撃破　／　作戦完了'),
 (465,'MISSION CLEAR     /     RANK  '+report['rank'])]
for i,(n,label) in enumerate(captions):
 end=captions[i+1][0]-1 if i+1<len(captions) else 479
 title(label,'(w-tw)/2',669,24,red if n in [228,268,358] else blue if n>=422 else white,n,end,n!=465)
def reading(s):
 a=s['rival']
 if not a:return 'KITE     %02d / 09'%s['mission']['kills']
 return 'CARMINE    HP  %03d'%a['hp']
start=24
for n in range(24,480):
 if n==479 or reading(stats[n+1])!=reading(stats[n]):
  title(reading(stats[n]),'w-tw-32',674,18,red if stats[n]['rival'] else blue,start,n)
  start=n+1
filters+=['fade=t=in:d=0.09','fade=t=out:st=19.82:d=0.18']
script=src/'filter.txt';script.write_text(','.join(filters))
ff('-framerate','24','-i',src/'cut%04d.jpg','-i',src/'edit.wav','-filter_script:v',script,
   '-af','afade=t=out:st=19.66:d=0.34','-pix_fmt','yuv420p','-c:v','libx264','-threads','3','-crf','19','-preset','fast',
   '-c:a','aac','-b:a','160k','-metadata','title=MERIDIAN v1.24.1 / BREAKWATER','-movflags','+faststart','media/Meridian-v1241.mp4')
