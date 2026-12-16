"""Create script-free tiles after test/identify.py and test/wing-film.py."""
from pathlib import Path
from subprocess import run
import os
folder=Path('media/skyway-1290')
folder.mkdir(exist_ok=True)
intel=Path(os.getenv('INTEL','../intel129'))
reel=Path(os.getenv('REEL','../wing-reel129'))
frames=[reel/'mission0120.jpg',intel/'ward-open.jpg',intel/'swift.jpg',intel/'iris.jpg',
        reel/'mission0340.jpg',reel/'mission1860.jpg',reel/'mission3540.jpg']
for i,shot in enumerate(frames):
 run(['ffmpeg','-loglevel','error','-y','-i',str(shot),'-vf','scale=640:360:flags=lanczos,setsar=1',
      '-pix_fmt','yuv420p','-q:v','90','-threads','2',str(folder/f'{i:03d}.webp')],check=True)
