"""Assemble both recorded flight takes with their real shield/HP values, and gallery stills."""
import json,math,os,subprocess,sys
from pathlib import Path as P
src=P(os.getenv('OUT','../duel1201'))
def ff(*args):
 subprocess.run(['ffmpeg','-y','-v','error','-threads','2','-filter_threads','2',*map(str,args)],check=True)
def title(s,x,y,size,c,jp=False):
 font='/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc' if jp else '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
 return f"drawtext=fontfile={font}:text='{s}':expansion=none:fontsize={size}:fontcolor={c}:x={x}:y={y}"
if len(sys.argv)==1 or sys.argv[1]=='stills':
 path=P('media/duel')
 path.mkdir(exist_ok=True)
 for i,frame in enumerate(['guard072','dodge054','dodge057','dodge074','dodge094','dodge107','dodge121']):
  ff('-i',src/(frame+'.jpg'),'-vf','scale=640:360:flags=lanczos','-c:v','libwebp','-quality','92','-threads','1',path/f'{i:03d}.webp')
if len(sys.argv)>1 and sys.argv[1]=='stills':sys.exit(0)
clips=['dodge','guard']
lengths=[144,196]
text=[
 [(0,'赤い光弾が自機を追う'),(55,'横ステップで誘導切断　／　フワステから反撃'),(87,'姿勢を崩して接近　／　溜め斬り')],
 [(0,'同じ攻撃をシールドで受ける'),(67,'装甲に青い六角形が走り、２発を吸収'),(122,'次の攻撃をステップでかわして再充填')]]
for i,clip in enumerate(clips):
 frames=lengths[i];tone=['0x91ffdf','0x8cefff'][i]
 name=['01     STEP','02     SHIELD'][i]
 overlay=['scale=1280:720:flags=lanczos','setsar=1',
  'drawbox=x=0:y=ih-77:w=iw:h=77:color=0x030f19@0.89:t=fill',
  'drawbox=x=28:y=666:w=4:h=29:color='+tone+':t=fill',
  title(name,48,671,19,tone),
  title('MERIDIAN    /    v1.20.1',1035,675,15,'0xaac4d6'),
  'drawbox=x=0:y=ih-3:w=iw:h=3:color='+tone+'@0.66:t=fill']
 for j,(start,title_ja) in enumerate(text[i]):
  end=text[i][j+1][0]-1 if j+1<len(text[i]) else frames-1
  overlay.append(title(title_ja,215,668,24,'0xf1fbff',True)+f":enable='between(n,{start},{end})'")
 stats=[json.loads((src/f'{clip}{j:03d}.json').read_text())['state'] for j in range(frames)]
 assert stats[-1]['cuts']==1 and stats[-1]['hits']==2*i and stats[-1]['shield']==60
 for k,prop,cap,y,c in [('SH','shield',60,658,'0x77f0ff'),('HP','hp',120,687,'0xffe6b8')]:
  overlay.extend([title(k,786,y,15,c),f'drawbox=x=821:y={y+4}:w=129:h=5:color=0x2a3c4d:t=fill'])
  start=0
  for j in range(frames):
   value=math.ceil(stats[j][prop])
   if j<frames-1 and math.ceil(stats[j+1][prop])==value:continue
   on=f":enable='between(n,{start},{j})'"
   overlay.append(title(str(value),961,y,15,c)+on)
   if value:overlay.append(f'drawbox=x=821:y={y+4}:w={round(129*value/cap)}:h=5:color={c}:t=fill'+on)
   start=j+1
 overlay+=['fade=t=in:st=0:d=0.11',f'fade=t=out:st={frames/24-.19}:d=0.18']
 ff('-framerate','24','-i',src/(clip+'%03d.jpg'),'-vf',','.join(overlay),'-frames:v',frames,'-pix_fmt','yuv420p','-c:v','libx264','-threads','3','-crf',os.getenv('CRF','19'),'-preset','slow',src/(clip+'.mp4'))
(src/'list.txt').write_text("file 'dodge.mp4'\nfile 'guard.mp4'\n")
graph=';'.join(f'[{j+1}:a]atrim=end_sample={round(44100*n/24)},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=0.07,afade=t=out:st={n/24-.26}:d=0.25[a{j}]' for j,n in enumerate(lengths))+';[a0][a1]concat=n=2:v=0:a=1[mix]'
ff('-f','concat','-safe','0','-i',src/'list.txt','-i',src/'dodge/servo.wav','-i',src/'guard/servo.wav','-filter_complex',graph,'-map','0:v','-map','[mix]','-c:v','copy','-c:a','aac','-b:a','160k','-movflags','+faststart','media/Meridian-v1201.mp4')
