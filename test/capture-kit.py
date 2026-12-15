"""Sample the actual flight deck and viewer. Each cue uses absolute ticks (120 Hz)."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import base64,os,time
out=Path(os.getenv('OUT','../take117'));out.mkdir(exist_ok=True,parents=True)
# Camera, initial tick, frame count, cue name. A 24 Hz capture, no tweening.
cues=[(1,0,61,'fan'),(4,13,24,'relay'),(3,195,25,'relay'),(5,7,23,'fan'),
      ('action',212,31,'action'),(2,471,20,'action')]
def main():
 w,h=map(int,os.getenv('RES','768x432').split('x'));ts=time.monotonic()
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
  p=b.new_page(viewport={'width':w,'height':h});p.set_default_timeout(125000)
  errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda m:errors.append(m.text[:1400]) if m.type=='error' else None)
  p.goto(Path('motion.html').resolve().as_uri()+'?test=1')
  p.evaluate("""()=>{let q=document.querySelector('#quality');q.value='mid';q.onchange();meridian.pilot.enter()}""")
  total=0
  for index,(scene,tick,frames,tape) in enumerate(cues):
   for f in range(frames):
    n=total;total+=1
    dst=out/f'{n:03d}.jpg'
    if dst.exists() or os.getenv('LIMIT') and n>=int(os.getenv('LIMIT')):continue
    a=p.evaluate("""([mode,tick])=>{
      if(typeof mode==='string'){
       if(!document.getElementById('fit').hidden)document.getElementById('fitBack').click();
       pilotTake(tick/120,mode);
      }else fitTake(mode,tick);
      const c=document.getElementById('view');
      return c.toDataURL('image/jpeg',.982)
     }""",[scene,tick+5*f])
    assert not errors,errors
    dst.write_bytes(base64.b64decode(a.split(',')[1]))
    if n%10==0: print(n,round(time.monotonic()-ts,1),flush=True)
  b.close()
if __name__=='__main__':main()
