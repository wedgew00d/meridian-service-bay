"""v1.28.0 destruction reel. Run from repo root, no overlays, 24 fps at 120 Hz."""
import os, wave, json, subprocess, sys
from pathlib import Path
CUTS=[(.875,2.125),(7.375,8.625),(9,11.625),(22,23.375),(23.875,25.375),(27.75,29.25),(34.25,35.25),(55.5,57)]
def frames():
 return [i for a,b in CUTS for i in range(round(a*120),round(b*120),5)]
def movie():
 out=Path(os.getenv('OUT','../yard-reel128'))
 out.mkdir(exist_ok=True)
 env=dict(os.environ,SKYWAY='1',DAWN='1',YARD='1',OUT=str(out),FPS='24',RES='800x450',TAPE='mission')
 for script in ('capture-mission','audio-lab'):
  subprocess.run([sys.executable,'-u','test/'+script+'.py'],env=env,check=True)
 frameset=frames()
 assert len(frameset)==288
 report=json.loads((out/f'mission{frameset[-1]:04}.json').read_text())['mission']['report']
 yard=json.loads((out/f'mission{frameset[-1]:04}.json').read_text())['mission']['structures']
 assert yard['rams']>=4 and yard['towers']>=1
 assert report['rank']=='S' and report['best']==48 and report['kills']==96
 for n,i in enumerate(frameset):
  target=out/f'view{n:03d}.jpg'
  target.write_bytes((out/f'mission{i:04d}.jpg').read_bytes())
 with wave.open(str(out/'servo.wav')) as src,wave.open(str(out/'trim.wav'),'wb') as dest:
  dest.setparams(src.getparams())
  r=src.getframerate()
  for a,b in CUTS:
   src.setpos(round(r*a));dest.writeframes(src.readframes(round(r*(b-a))))
 subprocess.run(['ffmpeg','-loglevel','error','-y','-framerate','24','-i',str(out/'view%03d.jpg'),
  '-i',str(out/'trim.wav'),'-vf','scale=1280:720:flags=lanczos,setsar=1,fade=t=out:st=11.84:d=0.16',
  '-af','afade=t=out:st=11.76:d=0.24','-pix_fmt','yuv420p','-c:v','libx264','-threads','3','-crf','18',
  '-preset','medium','-c:a','aac','-b:a','160k','-metadata','title=MERIDIAN v1.28.0 / SKYWAY - Breakthrough',
  '-movflags','+faststart','media/Meridian-v1280.mp4'],check=True)
if __name__=='__main__': movie()
