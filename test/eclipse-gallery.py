"""Create seven script-free tiles from the WebGL run in test/eclipse-film.py."""
from pathlib import Path
from subprocess import run
import os

folder=Path('media/eclipse-1300')
folder.mkdir(exist_ok=True)
reel=Path(os.getenv('REEL','../eclipse-reel130'))
for i,t in enumerate([200,580,815,1085,1465,2245,2525]):
 shot=reel/f'mission{t:04d}.jpg'
 run(['ffmpeg','-loglevel','error','-y','-i',str(shot),'-vf','scale=640:360:flags=lanczos,setsar=1',
      '-pix_fmt','yuv420p','-q:v','90','-threads','2',str(folder/f'{i:03d}.webp')],check=True)
