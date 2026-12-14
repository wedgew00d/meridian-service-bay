"""Sample the WebGL camera negative at exact times. Use CHROME to supply a browser."""
from pathlib import Path
import os,base64,time,sys,json
from playwright.sync_api import sync_playwright
w=int(os.getenv("WIDTH","640"))
h=int(os.getenv("HEIGHT",str(round(w*9/20))))
out=Path(os.getenv('OUT','../reel'));out.mkdir(exist_ok=True)
fps=int(os.getenv('FPS','10'))
look=int(os.getenv('LOOK','0'))
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv("CHROME","/tmp/chromium"),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 a=b.new_page(viewport={'width':w,'height':h});a.set_default_timeout(260000)
 errors=[]
 a.on('pageerror',lambda e:errors.append(str(e)))
 a.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 a.goto(Path(os.getenv('APP','index.html')).resolve().as_uri()+'?test=1')
 if errors:raise Exception(str(errors)[:2400])
 start=time.time()
 still=len(sys.argv)>1
 times=map(float,sys.argv[1:]) if still else [i/fps for i in range(18*fps)]
 for j,t in enumerate(times):
  if not still and not (int(os.getenv('FIRST',0))<=j<int(os.getenv('LAST',18*fps))):continue
  fmt='png' if os.getenv('PNG') else 'jpeg'
  path=out/('%03d.%s'%(j,'png' if fmt=='png' else 'jpg'))
  if not still and path.exists() and not os.getenv('REDRAW'):continue
  img=a.evaluate("""([t,l,lock,rack,ms,fmt,power,lit])=>{reelFrame(t,l,lock,rack,ms,power,lit);return document.querySelector('#view').toDataURL('image/'+fmt,.99)}""",[t,look,bool(os.getenv('LOCK')),not os.getenv('DEEP'),bool(os.getenv('MS')),fmt,not os.getenv('INSPECTION'),not os.getenv('BYPASS')])
  assert not errors,str(errors)[:2400]
  path.write_bytes(base64.b64decode(img.split(',')[1]))
  if j%5==0 or still:print('frame',j,t,round(time.time()-start,1),flush=True)
 b.close()
