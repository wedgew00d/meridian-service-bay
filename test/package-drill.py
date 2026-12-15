"""Regenerate the offline filmstrip and the two in-engine drill takes with FFmpeg."""
import os,subprocess,sys
from pathlib import Path as P
src=P(os.getenv('OUT','../drill119'))
def ff(*args):
 subprocess.run(['ffmpeg','-y','-v','error','-threads','2','-filter_threads','2',*map(str,args)],check=True)
def title(s,x,y,size,c,jp=False):
 font='/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc' if jp else '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
 return f"drawtext=fontfile={font}:text='{s}':expansion=none:fontsize={size}:fontcolor={c}:x={x}:y={y}"
clips=['break','burn']
if len(sys.argv)==1 or sys.argv[1]=='stills':
 path=P('media/drill')
 path.mkdir(exist_ok=True)
 for i,frame in enumerate(['break036','break023','break047','break055','break074','break081','burn055']):
  ff('-i',src/(frame+'.jpg'),'-vf','scale=640:360:flags=lanczos','-c:v','libwebp','-quality','90','-threads','1',path/f'{i:03d}.webp')
if len(sys.argv)==1 or sys.argv[1]=='movie':
 for i,clip in enumerate(clips):
  tone=['0xffc37d','0x8cefff'][i]
  label=['姿勢を崩して、間合いで溜め斬り','横ステップで移動しながら照射'][i]
  # 115 frames per angle. Preserve the timing from the flight controller.
  design=['scale=1280:720:flags=lanczos','setsar=1',
    'drawbox=x=0:y=ih-69:w=iw:h=69:color=0x050f1a@0.86:t=fill',
    'drawbox=x=28:y=672:w=4:h=27:color='+tone+':t=fill',
    title(f'0{i+1}    /    AT-12 S',48,677,18,tone),title(label,231,673,24,'0xeffaff',True),
    title('MERIDIAN     /     v1.19.0','w-tw-32',678,16,'0xacbfd4'),
    "drawbox=x=0:y=ih-3:w=iw:h=3:color=0x162831:t=fill",
    "drawbox=x=0:y=ih-3:w=iw/2:h=3:color="+tone+"@0.32:t=fill" if i else 'null',
    'fade=t=in:st=0:d=0.085','fade=t=out:st=4.57:d=0.21']
  ff('-framerate','24','-i',src/(clip+'%03d.jpg'),'-vf',','.join(design),'-frames:v','115','-pix_fmt','yuv420p','-c:v','libx264','-threads','3','-crf','16','-preset','fast',src/(clip+'.mp4'))
 (src/'list.txt').write_text("file 'break.mp4'\nfile 'burn.mp4'\n")
 graph=';'.join('[%s:a]atrim=end_sample=211312,asetpts=PTS-STARTPTS,afade=t=in:st=0:d=0.06,afade=t=out:st=4.56:d=0.22[a%s]'%(j,j) for j in (1,2))+';[a1][a2]concat=n=2:v=0:a=1[mix]'
 ff('-f','concat','-safe','0','-i',src/'list.txt','-i',src/'break/servo.wav','-i',src/'burn/servo.wav',
   '-filter_complex',graph,'-map','0:v','-map','[mix]','-c:v','copy','-c:a','aac','-b:a','160k','-movflags','+faststart','media/Meridian-v1190.mp4')
