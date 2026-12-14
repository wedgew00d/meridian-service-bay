"""Mux the browser frames in order. Keep each distinct pose, with no generated in-betweens."""
from pathlib import Path
import os,sys,subprocess
base=Path('../capture0100')
out=sys.argv[1] if len(sys.argv)>1 else '../Meridian-v0100.mp4'
font=os.getenv('FONT','/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf')
labels=[(0,8,'01   /   CEL    +    BAY 01'),(9,20,'37   /   CEL    +    CONTOUR'),(21,30,'08   /   HYBRID    +    CERAMIC'),(31,55,'39   /   FLOW    +    CROSS DRAFT'),(56,71,'40   /   FLOW    +    BACKLIGHT')]
assert all((base/f'{i:03d}.jpg').is_file() for i in range(72))
filters=['scale=in_range=full:out_range=tv','format=yuv444p','drawbox=x=0:y=ih-26:w=iw:h=26:color=0x050e17@0.84:t=fill',
 'drawbox=x=14:y=ih-17:w=3:h=9:color=0xf5a34c:t=fill']
def label(text,x,color):
 return f"drawtext=fontfile={font}:text='{text}':fontsize=11:fontcolor={color}:x={x}:y=h-18"
for start,end,name in labels:
 filters.append(label(name,'25','0xe5f1fc')+f":enable='between(n,{start},{end})'")
filters+=[label('MERIDIAN   /   0.10.0','w-tw-14','0xffc380'),'fps=30','format=yuv420p']
subprocess.run(['ffmpeg','-loglevel','error','-y','-filter_threads','2','-framerate','10','-i',str(base/'%03d.jpg'),
 '-i',str(base/'service.wav'),'-vf',','.join(filters),'-af','afade=t=out:st=6.84:d=0.36','-c:a','aac','-b:a','160k',
 '-c:v','libx264','-preset','fast','-crf','14','-threads','2','-movflags','+faststart',out],check=True)
print(out)
