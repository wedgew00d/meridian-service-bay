"""Encode one 18-second cold start. Keep the WebGL frames, no in-between synthesis."""
from pathlib import Path
import sys,subprocess
base=Path('../reel')
out=sys.argv[1] if len(sys.argv)>1 else '../Meridian-v0121.mp4'
assert all((base/f'{i:03d}.jpg').is_file() for i in range(180))
subprocess.run(['ffmpeg','-loglevel','error','-y','-filter_threads','2','-framerate','10','-i',str(base/'%03d.jpg'),
 '-i',str(base/'service.wav'),'-vf','scale=in_range=full:out_range=tv,fps=30,format=yuv420p',
 '-af','afade=t=in:d=0.29,afade=t=out:st=17.46:d=0.54,volume=-2dB','-c:a','aac','-b:a','192k',
 '-metadata','title=MERIDIAN / AT-12 Cold Start','-c:v','libx264','-preset','fast','-crf','14','-threads','2',
 '-movflags','+faststart',out],check=True)
print(out)
