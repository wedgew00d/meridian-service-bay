"""Build the v1.18 playtest reel and the offline HTML photographs from in-game frames."""
from pathlib import Path as P
import argparse,subprocess as sub,wave
import numpy as np

parser=argparse.ArgumentParser()
parser.add_argument('--hero',type=P,default=P('../hero118'))
parser.add_argument('--takes',type=P,default=P('../run118'))
parser.add_argument('--pcm',type=P,default=P('../sound118'))
parser.add_argument('--work',type=P,default=P('../compose118'))
parser.add_argument('--part',choices=['intro','plate','reel','fallback','all'],default='all')
a=parser.parse_args();frames=a.takes;h=a.hero;out=P('media');w=a.work;w.mkdir(exist_ok=True,parents=True)
def ff(*args):
 sub.run(['ffmpeg','-hide_banner','-loglevel','error','-threads','2','-filter_complex_threads','2','-y',*map(str,args)],check=True)
def title(t,x,y,size,color='0xe3edf4',jp=False):
 font='/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc' if jp else '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
 return f"drawtext=fontfile={font}:text='{t}':expansion=none:fontsize={size}:fontcolor={color}:x={x}:y={y}"
def still(p,dest):
 ff('-i',p,'-vf','scale=640:360:flags=lanczos','-c:v','libwebp','-quality','91','-threads','1',dest)
navy='0x06111d';aqua='0x9febff'
rate=44100
params=['-r','24','-vcodec','libx264','-preset','fast','-crf','14','-threads','2','-pix_fmt','yuv420p']
if a.part in ['intro','all']:
 # The identical centred crop removes the empty edges of both 16:9 cameras.
 titles=[title('01    /    JUMP     +16%',26,14,15,'0x7394aa'),title('02    /    JUMP     +16%',666,14,15,aqua),
         title('従来の姿勢',26,37,22,jp=True),title('新しい姿勢',666,37,22,aqua,True),title('AT–12 S    /    v1.18.0','w-tw-28',29,19)]
 ff('-framerate','24','-i',frames/'previous%03d.jpg','-framerate','24','-i',frames/'rise%03d.jpg',
  '-filter_complex','[0:v]crop=390:396,scale=640:650:flags=lanczos,setsar=1[q];[1:v]crop=390:396,scale=640:650:flags=lanczos,setsar=1[r];'+
  f'[q][r]hstack,pad=1280:720:0:70:color={navy},drawbox=x=638:y=0:w=4:h=720:color={navy}:t=fill,'+','.join(titles),
  '-frames:v','76',*params,w/'jump.mp4')
if a.part in ['plate','all']:
 for base in ('line','core'):
  # 14:10 single camera centred on the body; crop parameters in the real 1431x805 drawing buffer.
  names=['01    /    ORIGINAL','02    /    FLIGHT','03    /    AT–12 S']
  args=[];stacks=[];labels=[]
  for i,n in enumerate([116,117,118]):
   args+=['-i',h/f'{base}{n}.jpg']
   stacks.append(f'[{i}:v]crop=528:804:(iw-528)/2:0,setsar=1[f{i}];')
   labels+=[title(names[i],25+528*i,23,22,aqua if i==2 else '0xd3dfe9')]
  labels+=[title('MERIDIAN    /    v1.18.0','w-tw-23',28,14,'0x7497ac')]
  cuts=[f'drawbox=x={x}:y=0:w=4:h=872:color={navy}:t=fill' for x in (526,1054)]
  ff(*args,'-filter_complex',''.join(stacks)+f'[f0][f1][f2]hstack=inputs=3,pad=1584:872:0:68:color={navy},'+','.join(cuts+labels),
   '-q:v','2','-frames:v','1',w/f'{base}.jpg')
 (out/'Meridian-v1180-core.jpg').write_bytes((w/'core.jpg').read_bytes())
 (out/'Meridian-v1180-frame.jpg').write_bytes((w/'line.jpg').read_bytes())
if a.part in ['reel','all']:
 t=[title('MERIDIAN   /   AT–12 S     +16%','w-tw-26',24,17,aqua),title('中距離連動      背部 4発   →   腰部 4発   →   背部 4発',27,'h-46',24,jp=True),
    title('0.6x     /     v1.18.0','w-tw-26','h-43',19,aqua)]
 ff('-framerate','24','-i',frames/'relay%03d.jpg','-vf',
    'scale=1280:720:flags=lanczos,setsar=1,drawbox=x=0:y=ih-66:w=iw:h=66:color=0x06111d@0.83:t=fill,'+','.join(t),
    '-frames:v','56',*params,w/'relay.mp4')
 ff('-framerate','24','-loop','1','-i',w/'core.jpg','-framerate','24','-loop','1','-i',w/'line.jpg',
    '-filter_complex','[0:v]scale=1280:704,pad=1280:720:0:8:0x06111d,setsar=1,format=yuv444p[c];[1:v]scale=1280:704,pad=1280:720:0:8:0x06111d,setsar=1,format=yuv444p[d];[c][d]xfade=transition=wipedown:duration=0.55:offset=0.96',
    '-frames:v','75',*params,w/'shell.mp4')
 ff('-framerate','24','-loop','1','-i',h/'hero.jpg','-vf','scale=1280:720:flags=lanczos,setsar=1,'+
    title('MERIDIAN',34,43,24)+','+title('AT–12 S    /    v1.18.0',36,82,17,aqua),'-frames:v','36',*params,w/'hero.mp4')
 def wav(n):
  with wave.open(str(a.pcm/n/'servo.wav')) as f:
   assert f.getnchannels()==2 and f.getframerate()==rate
   return np.frombuffer(f.readframes(f.getnframes()),'<i2').reshape(-1,2).astype(float)
 def cut(q,n,stretch=1):
  count=round(n/24*rate); t=np.arange(count)*stretch
  data=np.column_stack([np.interp(t,np.arange(len(x)),x) for x in q.T])
  env=np.linspace(0,1,720);data[:720]*=env[:,None];data[-720:]*=env[::-1,None]
  return data
 # Only the slow detail changes rate. Use the quiet tail for the body reveals.
 jump=wav('lift');mid=wav('cross')
 raw=np.concatenate([cut(jump,76),cut(mid,56,.6),cut(jump[round(3.49*rate):],75,.38)*.43,cut(jump[round(3.45*rate):],36,.78)*.36])
 with wave.open(str(w/'mix.wav'),'wb') as f:
  f.setparams((2,2,rate,0,'NONE','NONE'));f.writeframes(raw.astype('<i2').tobytes())
 (w/'reel.txt').write_text(''.join("file '"+key+".mp4'\n" for key in ('jump','relay','shell','hero')))
 ff('-f','concat','-safe','0','-i',w/'reel.txt','-i',w/'mix.wav','-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','160k','-movflags','+faststart',out/'Meridian-v1180.mp4')
if a.part in ['fallback','all']:
 for i,key in enumerate(['hero','jump','relay','cut','beam','rear','wings']):
  still(h/(key+'.jpg'),out/f'fit-s/{i:03d}.webp')
