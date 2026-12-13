"""Encode the browser renders, wiping only between shots of identical camera & time."""
from pathlib import Path
import os,sys,subprocess
base=Path('../capture070')
out=sys.argv[1] if len(sys.argv)>1 else 'Meridian-v070.mp4'
font=os.getenv('FONT','/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf')
names={'prev':'v0.6.0    /    PBR','now':'v0.7.0    /    PBR'}
def run(args):
 subprocess.run(['ffmpeg','-y','-loglevel','error','-filter_complex_threads','2','-filter_threads','2']+args,check=True)
def deco(title,tag,right=False):
 def label(text,y,size,color='white',x='26'):
  return f"drawtext=fontfile={font}:text='{text}':box=1:boxcolor=0x07121d@0.84:boxborderw=8:fontcolor={color}:fontsize={size}:x={x}:y={y}"
 return label(title,26,16)+','+label(tag,'h-43',16,'0xffc277','w-tw-26' if right else '26')
clips=[]
def target():
 x=base/('segment%d.mp4'%len(clips));clips.append(x);return ['-an','-pix_fmt','yuv420p','-c:v','libx264','-crf','15','-preset','veryfast','-threads','3','-video_track_timescale','30000',str(x)]
def wipe(n,title,states):
 args=[];filters=[];offset=.86
 for i,state in enumerate(states):
  args+=['-loop','1','-framerate','30','-t','1.93' if i==0 else '2.23','-i',str(base/(str(n)+'-'+state+'.jpg'))]
  filters.append(f'[{i}:v]scale=in_range=full:out_range=tv,format=yuv444p,{deco(title,names[state],i==len(states)-1)}[src{i}]')
 prev='src0'
 for i in range(1,len(states)):
  filters.append(f'[{prev}][src{i}]xfade=transition=wipeleft:duration=0.97:offset={offset:.2f}[mix{i}]')
  offset+=1.27;prev=f'mix{i}'
 run(args+['-filter_complex',';'.join(filters),'-map','['+prev+']']+target())
def track(n,title,look):
 run(['-framerate','30','-i',str(base/('cut%d-%%03d.jpg'%n)),'-vf','fps=30,scale=in_range=full:out_range=tv,format=yuv444p,'+deco(title,'v0.7.0    /    '+look)]+target())
wipe(0,'MERIDIAN    /    ORBITAL SERVICE BAY',['prev','now'])
wipe(25,'01    /    VISOR     +     HIGHLIGHT ROLLOFF',['prev','now'])
wipe(11,'02    /    ARMOUR     +     DEPTH OF FIELD',['prev','now'])
track(0,'02    /    PAINT TO BACKGROUND','FOCUS PULL')
wipe(26,'03    /    DECK LIGHTS     +     HALATION',['prev','now'])
track(1,'03    /    DECK TO STAIRS','FOCUS PULL')
wipe(27,'04    /    ORBITAL WINDOW     +     FINE EDGES',['prev','now'])
(base/'reel.txt').write_text(''.join('file '+f.name+'\n' for f in clips))
run(['-f','concat','-safe','0','-i',str(base/'reel.txt'),'-c','copy','-movflags','+faststart',out])
