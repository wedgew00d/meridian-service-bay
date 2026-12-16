"""v1.29.0 mixed formation reel. Run from repo root, no overlays, 24 fps at 120 Hz."""
import os, wave, json, subprocess, sys
from pathlib import Path
CUTS=[(.875,3.875),(4.875,5.875),(9.25,10),(14.25,15.875),(26.875,28.25),(29.25,32.5),(55.625,57.625)]
def frames():
 return [i for a,b in CUTS for i in range(round(a*120),round(b*120),5)]
def movie():
 out=Path(os.getenv('OUT','../wing-reel129'))
 out.mkdir(exist_ok=True)
 env=dict(os.environ,SKYWAY='1',DAWN='1',MIXED='1',OUT=str(out),FPS='24',RES='800x450',TAPE='mission')
 for script in ('capture-mission','audio-lab'):
  subprocess.run([sys.executable,'-u','test/'+script+'.py'],env=env,check=True)
 frameset=frames()
 assert len(frameset)==312
 report=json.loads((out/f'mission{frameset[-1]:04}.json').read_text())['mission']['report']
 yard=json.loads((out/f'mission{frameset[-1]:04}.json').read_text())['mission']['structures']
 flight=json.loads((out/f'mission{frameset[-1]:04}.json').read_text())['mission']['formation']
 assert yard['rams']>=1 and flight['destroyed']==4 and flight['overloads']>0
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
  '-i',str(out/'trim.wav'),'-vf','scale=1280:720:flags=lanczos,setsar=1,fade=t=out:st=12.84:d=0.16',
  '-af','afade=t=out:st=12.76:d=0.24','-pix_fmt','yuv420p','-c:v','libx264','-threads','3','-b:v','6820k','-maxrate','7550k','-bufsize','4100k',
  '-preset','medium','-c:a','aac','-b:a','160k','-metadata','title=MERIDIAN v1.29.0 / SKYWAY - Mixed flight',
  '-movflags','+faststart','media/Meridian-v1290.mp4'],check=True)
if __name__=='__main__': movie()
