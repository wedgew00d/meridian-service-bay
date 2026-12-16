"""Synchronized v1.30.0 / v1.30.1 review. Run in the repository root."""
import os,subprocess,wave,json,base64,shutil
from pathlib import Path as P
old=P(os.getenv('BEFORE','../fall1300'))
new=P(os.getenv('AFTER','../fall1301'))
output=P(os.getenv('OUTPUT','../release1301'))
output.mkdir(parents=True,exist_ok=True)
movie=P('media/Meridian-v1301.mp4')
pair=new/'pair.webm'
def run(*args):
 subprocess.run(['ffmpeg','-v','error','-y',*map(str,args)],check=True)
def encode():
 for root in [new,old]:
  for j,i in enumerate(range(2190,2795,5)):
   f=root/f'mission{i:04d}.jpg'
   rec=json.loads(f.with_suffix('.json').read_text())
   assert abs(rec['t']*120-i)<.002
   assert rec['mission']['titan']['broken']==2
   assert rec['mission']['titan']['state']==('burst' if i>=2325 else 'core')
   shutil.copyfile(f,root/f'f{j:03d}.jpg')
 with wave.open(str(new/'servo.wav')) as src,wave.open(str(new/'tail.wav'),'wb') as dst:
  dst.setparams(src.getparams())
  r=src.getframerate();src.setpos(round(18.25*r))
  dst.writeframes(src.readframes(round(121*r/24)))
 run('-i',new/'mission2575.jpg','-vf','scale=640:360:flags=lanczos,setsar=1','-pix_fmt','yuv420p','-q:v',92,'-threads',2,'media/eclipse-1301/impact.webp')
 seq=['-framerate','24','-i',new/'f%03d.jpg']
 run(*seq,'-i',new/'tail.wav','-af','afade=t=in:d=0.03,afade=t=out:st=4.84:d=0.2',
  '-vf','scale=1280:720:flags=lanczos,setsar=1','-c:v','libx264','-crf',15,'-threads',3,
  '-pix_fmt','yuv420p','-c:a','aac','-b:a','192k','-movflags','+faststart','-metadata','title=MERIDIAN v1.30.1 / ORRERY',movie)
 shutil.copy2(movie,output/movie.name)
 # Single 800x900 bitstream, one presentation timestamp for each pair.
 run('-framerate',24,'-i',old/'f%03d.jpg',*seq,'-filter_complex','[0:v][1:v]vstack=inputs=2,format=yuv420p',
  '-c:v','libvpx-vp9','-row-mt','1','-threads',4,'-deadline','good','-cpu-used',4,'-g',12,'-crf',20,'-b:v','0','-an',pair)
def uri(path,mime):
 return 'data:'+mime+';base64,'+base64.b64encode(path.read_bytes()).decode()
def html():
 text=P('tools/orrery-review.html').read_text()
 for i,label in [(2380,'コア破断'),(2460,'主環分離'),(2575,'甲板衝突'),(2750,'残骸')]:
  text=text.replace('@STILLS@',f'<figure><figcaption>{label}</figcaption><img alt="v1.30.0" src="{uri(old/f"mission{i}.jpg","image/jpeg")}"><img alt="v1.30.1" src="{uri(new/f"mission{i}.jpg","image/jpeg")}"></figure>@STILLS@')
 out=output/'Meridian-Compare-v1301.html'
 out.write_text(text.replace('@STILLS@','').replace('@FILM@',uri(pair,'video/webm')))
 print(out,out.stat().st_size)
if __name__=='__main__':
 if not os.getenv('HTML_ONLY'):encode()
 if P('tools/orrery-review.html').is_file():html()
