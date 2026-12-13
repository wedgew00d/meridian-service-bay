from playwright.sync_api import sync_playwright
from pathlib import Path
import sys,time,os
p=sync_playwright().start()
b=p.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),headless=True,args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
w=int(sys.argv[1]) if len(sys.argv)>1 else 1024
page=b.new_page(viewport={'width':w,'height':int(w*9/16)})
page.on('console',lambda msg:print(msg.type,msg.text[:3500],flush=True))
page.on('pageerror',lambda msg:print('ERROR',str(msg),flush=True))
t=time.time()
page.goto(Path('index.html').resolve().as_uri()+'?test=1')
print('loaded',time.time()-t,flush=True)
for n,cmd in enumerate(sys.argv[2:] or ['draw(0,0)']):
 print('result',page.evaluate(cmd),flush=True)
 page.screenshot(path='../frame%d.png'%n)
 print('frame',n,time.time()-t,flush=True)
b.close()
