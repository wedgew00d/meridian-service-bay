"""Build the seven first-paint stills and native, self-contained preview video."""
from pathlib import Path
from record import marks
import subprocess
base=Path('../reel')
dest=Path('media/startup')
dest.mkdir(exist_ok=True,parents=True)
def ffmpeg(*args):
    subprocess.run(['ffmpeg','-nostdin','-loglevel','error','-y','-filter_threads','1',*map(str,args)],check=True)
for n in marks:
    ffmpeg('-i',base/f'{n:03d}.jpg','-frames:v','1','-quality','81','-compression_level','6',dest/f'{n:03d}.webp')
assert all((base/f'{n:03d}.jpg').is_file() for n in range(180))
ffmpeg('-framerate','10','-i',base/'%03d.jpg','-i',base/'service.wav',
       '-vf','scale=480:216:in_range=full:out_range=tv,format=yuv420p',
       '-af','afade=t=in:d=0.29,afade=t=out:st=17.46:d=0.54,volume=-2dB',
       '-c:a','aac','-b:a','72k','-c:v','libx264','-preset','slow','-threads','2','-b:v','204k',
       '-movflags','+faststart',dest/'preview.mp4')
