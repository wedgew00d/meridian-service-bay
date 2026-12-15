"""Make the offline stills, A/B plate, and a 24 Hz movie from the rendered flight rig."""
from pathlib import Path as P
import wave, runpy, subprocess, argparse
import numpy as np

parser=argparse.ArgumentParser()
parser.add_argument('stills',type=P)
parser.add_argument('take',type=P,nargs='?')
parser.add_argument('sound',type=P,nargs='?')
args=parser.parse_args()
media=P('media')
(media/'fit').mkdir(exist_ok=True)
stills=args.stills
def ff(*a):
 subprocess.run(['ffmpeg','-loglevel','error','-threads','2','-filter_complex_threads','2','-y',*a],check=True)
for i,key in enumerate(('hero','gun','beam','cut','hip','bay','wings')):
 ff('-i',stills/(key+'.jpg'),'-vf','scale=640:360:flags=lanczos','-c:v','libwebp','-quality','91','-threads','1',media/f'fit/{i:03d}.webp')
# Two frames from the same rig, same gear and same time, with just the flight skin changed.
label='fontfile=/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf:fontsize=22:y=23'
plate=media/'Meridian-v1170-body.jpg'
ff('-i',stills/'old.jpg','-i',stills/'hero.jpg','-filter_complex',
 '[0:v]crop=984:804:146:0[a];[1:v]crop=984:804:146:0[b];'
 '[a][b]hstack,pad=1968:874:0:70:color=0x071422,drawbox=x=982:y=0:w=4:h=874:color=0x071422:t=fill,'
 f"drawtext={label}:text='01    /    ORIGINAL     +16%':expansion=none:x=32:fontcolor=0xdddddf,"
 f"drawtext={label}:text='02    /    FLIGHT SHELL     +16%':expansion=none:x=1016:fontcolor=0x96edff,"
 f"drawtext={label}:text='MERIDIAN    /    v1.17.0':x=w-tw-32:fontcolor=0x98afba",
 '-q:v','2','-frames:v','1',plate)
if not args.take:quit()
cues=runpy.run_path('test/capture-kit.py')['cues']
titles=['右前腕　連射からチャージ照射へ','背部ポッド　時間差で二度展開','腰部バルカン　左右交互に連動','誘導レーザー　六枚のフィンを展開','操縦視点　三連斬り','サーベル　踏み込んで溜め斬り']
take=args.take
# Keep video and Web Audio on the same fixed-step clock at each cut.
pcm={}
rate=44100
for key in ['action','fan','relay']:
 with wave.open(str(args.sound/key/'servo.wav')) as f:
  assert f.getframerate()==rate and f.getnchannels()==2 and f.getsampwidth()==2
  pcm[key]=np.frombuffer(f.readframes(f.getnframes()),'<i2').reshape((-1,2))
fmt="""[Script Info]
ScriptType: v4.00+
PlayResX: 768
PlayResY: 432
ScaledBorderAndShadow: yes
[V4+ Styles]
Format: Name,Fontname,Fontsize,PrimaryColour,SecondaryColour,OutlineColour,BackColour,Bold,Italic,Underline,StrikeOut,ScaleX,ScaleY,Spacing,Angle,BorderStyle,Outline,Shadow,Alignment,MarginL,MarginR,MarginV,Encoding
Style: Name,Noto Sans CJK JP,20,&H00FFFFFF,&H00FFFFFF,&H000F0A05,&H90000000,-1,0,0,0,100,100,0,0,1,0,0,1,17,0,14,1
Style: Ver,DejaVu Sans,13,&H00FFEBA7,&H00FFFFFF,&H000F0A05,&H90000000,-1,0,0,0,100,100,1,0,1,0,0,3,0,17,17,1
[Events]
Format: Layer,Start,End,Style,Name,MarginL,MarginR,MarginV,Effect,Text
Dialogue: 0,0:00:00.00,0:00:10.00,Ver,,0,0,0,,MERIDIAN   /   1.17.0
"""
frames=0
stereo=[]
for i,(_,tick,count,tape) in enumerate(cues):
 a=frames/24
 frames+=count
 b=frames/24
 fmt+=f'Dialogue: 0,0:00:{a:05.2f},0:00:{b:05.2f},Name,,0,0,0,,0{i+1}    /    {titles[i]}\n'
 launch=round(tick/120*rate)
 clip=pcm[tape][launch:launch+round(b*rate)-round(a*rate)].astype(float)
 fade=np.linspace(0,1,round(.014*rate))[:,None]
 clip[:len(fade)]*=fade
 clip[-len(fade):]*=fade[::-1]
 stereo.append(clip)
assert all((take/f'{i:03d}.jpg').exists() for i in range(frames))
ass=take/'fit.ass'
ass.write_text(fmt,encoding='utf-8')
audio=take/'equipment.wav'
with wave.open(str(audio),'wb') as f:
 f.setparams((2,2,rate,0,'NONE','NONE'));f.writeframes(np.vstack(stereo).astype('<i2').tobytes())
ff('-framerate','24','-i',take/'%03d.jpg','-i',audio,'-vf',
 f"scale=768:432:in_range=full:out_range=tv,format=yuv420p,drawbox=x=0:y=386:w=768:h=46:color=0x061320@.82:t=fill,ass=filename='{ass}'",
 '-c:v','libx264','-threads','3','-preset','fast','-crf','15','-c:a','aac','-b:a','160k','-movflags','+faststart','-shortest',media/'Meridian-v1170.mp4')
