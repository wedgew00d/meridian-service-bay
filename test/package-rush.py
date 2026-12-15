"""Encode the 15 s highlights; all captions use the actual simulation clock."""
from pathlib import Path as P
import json,os,subprocess as sp,sys,wave
sky=os.getenv('SKYWAY')=='1'
src=P(os.getenv('OUT','../take1261' if sky else '../take125'))
def ff(*args):
 sp.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-filter_threads','2','-threads','2',*map(str,args)],check=True)
out=P('media/skyway-1261' if sky else 'media/rush');out.mkdir(exist_ok=True)
if 'gallery' in sys.argv:
 for i,t in enumerate([3310,175,1345,1745,4140,5025,6620] if sky else [215,0,130,655,1040,1645,3085]):
  ff('-i',src/f'mission{t:04d}.jpg','-vf','scale=640:360:flags=lanczos','-c:v','libwebp','-quality','91',out/f'{i:03d}.webp')
 sys.exit(0)
cuts=[(0,2),(9.5,11.5),(14,15),(26.75,28.75),(34,35),(40.25,43.25),(54,57)] if sky else [(0,2.5),(3.75,6.25),(6.75,10.5),(12.75,14.5),(24,27.5)]
frames=[0]*24+[i for a,b in cuts for i in range(int(a*120),int(b*120),5)]
assert len(frames)==360
stats=[json.loads((src/f'mission{i:04d}.json').read_text()) for i in frames]
report=stats[-1]['mission']['report']
assert report and report['win'] and report['kills']==(96 if sky else 18) and report['best']==(48 if sky else 18) and report['rank']=='S'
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
title('MERIDIAN     /     MISSION  03' if sky else 'MERIDIAN     /     MISSION  02',68,241,21,blue,0,23)
title('SKYWAY' if sky else 'RIPTIDE',64,289,66,white,0,23)
title('暁の回廊' if sky else '閃光の掃討戦',68,382,33,white,0,23,True)
title('KITE    ×    96        /        CARMINE' if sky else 'KITE    ×    18        /        CARMINE',68,462,18,blue,0,23)
title('MERIDIAN     /     v1.26.1' if sky else 'MERIDIAN     /     v1.25.0',32,673,17,blue,24,359)
captions=[
 (24,'第１波　　主目標を撃ちながら、誘導弾を左右へ',white),
 (84,'第２波　　縦列を狙い、チャージを放す',white),
 (122,'３機貫通',blue),
 (144,'第３波　　撃破直後に再入力で、次の敵へ',white),
 (218,'１８連続撃破',blue),
 (234,'高機動機 CARMINE　乱入',red),
 (276,'一騎打ち　／　最後の一撃',white),
 (318,'MISSION  CLEAR    /    RANK  S',blue)]
if sky:
 captions=[
  (24,'Ａ区　／　左右に広がる編隊',white),
  (72,'金色の誘導ラインをたどって高速巡航',blue),
  (120,'Ｂ区　／　縦列を突破',white),
  (144,'Ｃ区　／　４８機が一斉に接近',white),
  (192,'連動射撃で後衛を掃討',white),
  (216,'高機動機 CARMINE　上空から突入',red),
  (253,'甲板すれすれで急制動　／　戦闘開始',red),
  (288,'一騎打ち　／　決着',white),
  (335,'MISSION  CLEAR    /    RANK  S',blue)]
for i,(n,label,c) in enumerate(captions):
 end=captions[i+1][0]-1 if i+1<len(captions) else 359
 title(label,'(w-tw)/2',669,24,c,n,end,n!=(335 if sky else 318))
def reading(s):
 a=s['rival']
 if not a:return ('KITE     %02d / 96' if sky else 'KITE     %02d / 18')%s['mission']['kills']
 return 'CARMINE    HP  %03d'%a['hp']
start=24
for n in range(24,360):
 if n==359 or reading(stats[n+1])!=reading(stats[n]):
  title(reading(stats[n]),'w-tw-32',674,18,red if stats[n]['rival'] else blue,start,n)
  start=n+1
filters+=['fade=t=in:d=0.09','fade=t=out:st=14.82:d=0.18']
script=src/'filter.txt';script.write_text(','.join(filters))
ff('-framerate','24','-i',src/'cut%04d.jpg','-i',src/'edit.wav','-filter_script:v',script,
   '-af','afade=t=out:st=14.66:d=0.34','-pix_fmt','yuv420p','-c:v','libx264','-threads','3','-crf','20','-maxrate','5300k','-bufsize','4800k','-preset','medium',
   '-c:a','aac','-b:a','160k','-metadata','title=MERIDIAN v1.26.1 / SKYWAY' if sky else 'title=MERIDIAN v1.25.0 / RIPTIDE','-movflags','+faststart','media/Meridian-v1261.mp4' if sky else 'media/Meridian-v1250.mp4')
