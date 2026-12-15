"""Cut the game capture at real time. Each bar follows the corresponding fixed tick."""
import json,math,os,subprocess,sys,shutil
import array,wave
from impact_frames import indices,cuts,legacy,tactical
from pathlib import Path as P
src=P(os.getenv('OUT','../air123' if tactical else '../impact122' if legacy else '../blast1221'))
version='1.23.0' if tactical else '1.22.0' if legacy else '1.22.1'
def ff(*args):
 subprocess.run(['ffmpeg','-y','-v','error','-threads','2','-filter_threads','2',*map(str,args)],check=True)
def label(s,x,y,size,c,jp=False):
 font='/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc' if jp else '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
 return f"drawtext=fontfile={font}:text='{s}':expansion=none:fontsize={size}:fontcolor={c}:x={x}:y={y}"
if len(sys.argv)==1 or sys.argv[1]=='stills':
 path=P('media/air' if tactical else 'media/impact' if legacy else 'media/burst')
 path.mkdir(exist_ok=True)
 stills=[193,65,184,207,239,316,377] if tactical else [280,126,191,198,302,321,346] if legacy else [349,280,306,321,343,354,360]
 for i,n in enumerate(stills):
  ff('-i',src/f'rival{n:03d}.jpg','-vf','scale=640:360:flags=lanczos','-c:v','libwebp','-quality','92','-threads','1',path/f'{i:03d}.webp')
if len(sys.argv)>1 and sys.argv[1]=='stills':sys.exit(0)
frames=len(indices)
duration=frames/24
stats=[json.loads((src/f'rival{j:03d}.json').read_text()) for j in indices]
assert all(0<=i/24-d['t']+1e-6<1 for i,d in zip(indices,stats))
assert all(d['impact']['enabled'] for d in stats)
# Each excerpt uses the same presentation clock for flight, damage, and audio.
out=src/'sequence'
out.mkdir(exist_ok=True)
for i,n in enumerate(indices):
 shutil.copyfile(src/f'rival{n:03d}.jpg',out/f'{i:03d}.jpg')
with wave.open(str(src/'servo.wav'),'rb') as audio, wave.open(str(out/'sync.wav'),'wb') as mix:
 rate=audio.getframerate()
 assert audio.getnchannels()==2 and audio.getsampwidth()==2
 mix.setparams(audio.getparams())
 for start,stop in cuts:
  pos=round(start*rate/24)
  count=round(stop*rate/24)-pos
  audio.setpos(pos)
  pcm=array.array('h',audio.readframes(count))
  assert len(pcm)==count*2
  fade=round(rate*.023)
  for j in range(2*fade):
   for i in (j,-j-1):pcm[i]=round(pcm[i]*(j//2)/fade)
  mix.writeframes(pcm.tobytes())
end=stats[-1]
assert end['rival']['result']=='win' and end['state']['cuts']==(4 if tactical else 3) and end['rival']['counters']==2
blue='0x83f3ff';red='0xff697e';white='0xfcfaff'
overlay=['scale=1280:720:flags=lanczos','setsar=1',
 'drawbox=x=0:y=639:w=iw:h=81:color=0x030d18@0.92:t=fill',
 'drawbox=x=0:y=639:w=iw:h=1:color=0xb4d6ee@0.3:t=fill',
 label('MERIDIAN     /     v'+version,'(w-tw)/2',651,14,'0xadc3d5')]
if tactical:
 assert end['rival']['ai']=='tactical' and end['rival']['echoes'] and end['rival']['overdrive']
 cues=[(0,'連弾をかわし、両機が浮上'),
       (indices.index(156),'離脱しながら撃つ CARMINE を追う'),
       (indices.index(182),'第二波と空中の溜め斬りが交差'),
       (indices.index(205),'上空から一気に切り返す'),
       (indices.index(226),'CARMINE  II　／　限界駆動'),
       (indices.index(284),'フワステで突進斬りをかわす'),
       (indices.index(322),'反撃の溜め斬り'),
       (indices.index(369),f"VICTORY     /     {end['rival']['finish']:.2f} s")]
 phase=next(i for i,st in enumerate(stats) if st['rival']['overdrive'])
 overlay.append(f"drawbox=x=939:y=649:w=3:h=58:color=0xffac63:t=fill:enable='gte(n,{phase})'")
 overlay.append(label('II',1187,651,15,'0xffac63')+f":enable='gte(n,{phase})'")
elif legacy:
 cues=[(0,'連動射撃でシールドを割る'),
 (indices.index(180),'空中で斬り合い、相手の一撃を受ける'),
 (indices.index(256),'溜め斬りでシールドを砕く'),
 (indices.index(288),'三連斬りで装甲を断つ'),
 (indices.index(311),'最後の一撃で吹き飛ばす'),
 (indices.index(340),f"VICTORY     /     {end['rival']['finish']:.2f} s")]
else:
 cues=[(0,'溜め斬りから三連斬りへ'),
       (indices.index(310),'最後の一撃で吹き飛ばす'),
       (indices.index(340),'CARMINE　／　機体崩壊'),
       (indices.index(369),f"VICTORY     /     {end['rival']['finish']:.2f} s")]
for i,(start,text) in enumerate(cues):
 stop=cues[i+1][0] if i+1<len(cues) else frames
 final=i==len(cues)-1
 overlay.append(label(text,'(w-tw)/2',676,23,blue if final else white,not final)+f":enable='between(n,{start},{stop-1})'")
for x,key,name,c in [(30,'state','AT–12 S    /    PILOT',blue),(958,'rival','CARMINE    /    RIVAL',red)]:
 overlay.extend([label(name,x,651,15,c),f'drawbox=x={x}:y=716:w=292:h=3:color={c}@0.8:t=fill'])
 for tag,prop,cap,y,col in [('SH','shield',60,674,c),('HP','hp',120,694,'0xfff1d4')]:
  overlay.extend([label(tag,x,y,13,col),f'drawbox=x={x+33}:y={y+3}:w=216:h=5:color=0x2f4051:t=fill'])
  first=0
  for i,st in enumerate(stats):
   val=math.ceil(st[key][prop])
   if i+1<frames and math.ceil(stats[i+1][key][prop])==val:continue
   on=f":enable='between(n,{first},{i})'"
   overlay.append(label(str(val),x+260,y,13,col)+on)
   if val:overlay.append(f'drawbox=x={x+33}:y={y+3}:w={max(1,round(216*val/cap))}:h=5:color={col}:t=fill'+on)
   first=i+1
overlay+=['fade=t=in:st=0:d=0.1',f'fade=t=out:st={duration-.22:.4f}:d=0.21']
filterfile=src/'labels.txt'
filterfile.write_text(','.join(overlay))
ff('-framerate','24','-i',out/'%03d.jpg','-i',out/'sync.wav','-filter_script:v',filterfile,
   '-af',f'afade=t=in:st=0:d=0.05,afade=t=out:st={duration-.30:.4f}:d=0.29','-t',str(duration),'-pix_fmt','yuv420p',
   '-c:v','libx264','-threads','3','-crf',os.getenv('CRF','20'),'-preset','medium','-c:a','aac','-b:a','160k',
   '-metadata',f'title=MERIDIAN v{version} / CARMINE','-movflags','+faststart','media/Meridian-v'+version.replace('.','')+'.mp4')
