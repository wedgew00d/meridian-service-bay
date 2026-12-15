"""S series • record deterministic frame pairs from the inspector with input held constant."""
import base64,os,time
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(os.getenv('OUT','../run118'));out.mkdir(exist_ok=True,parents=True)
# 120 Hz simulation. Shoot jump twice, 1x real time and a 0.6x gear detail.
cues=[('rise',6,0,5,76),('previous',6,0,5,76),('relay',7,0,3,56)]
def run():
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
  w,h=map(int,os.getenv('RES','704x396').split('x'))
  p=b.new_page(viewport={'width':w,'height':h})
  errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('console',lambda e:errors.append(e.text[:280]) if e.type=='error' else None)
  p.set_default_timeout(150000)
  p.goto(Path('motion.html').resolve().as_uri()+'?test=1&skin=118')
  p.evaluate("""()=>{let q=document.querySelector('#quality');q.value='mid';q.onchange();meridian.pilot.enter()}""")
  start=time.monotonic()
  for label,chapter,first,stride,count in cues:
   if label=='previous':
    p.keyboard.press('j')
   elif label=='relay':
    p.keyboard.press('j')
   for i in range(count):
    target=out/f'{label}{i:03d}.jpg'
    if target.exists() and i>0:continue
    tick=first+i*stride
    data,s=p.evaluate("""([i,t])=>{fitTake(i,t);return [document.getElementById('view').toDataURL('image/jpeg',.981),meridian.pilot.info()]}""",[chapter,tick])
    assert not errors,errors
    assert s['skin']==118 and s['verticalPose']==(label!='previous') and abs(s['t']-tick/120)<.000001
    target.write_bytes(base64.b64decode(data.split(',')[1]))
    if i%10==0:print(label,i,round(time.monotonic()-start,2),flush=True)
  b.close()
if __name__=='__main__':run()
