"""Repeat the v1.32.0 clear-sky boost shot without advancing the flight between views.
Optional second input is an archived v1.32.0 HTML path, with no network needed.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys,os,re,subprocess,tempfile,base64
def shoot(browser,html,image):
 p=browser.new_page(viewport={'width':1280,'height':720})
 p.set_default_timeout(120000)
 errors=[]
 p.on('pageerror',lambda ex:errors.append(str(ex)))
 p.on('console',lambda m:errors.append(m.text[:450]) if m.type=='error' else None)
 p.route('https://**',lambda route:route.abort())
 p.goto(Path(html).resolve().as_uri()+'?test=1')
 p.evaluate("()=>{let q=document.querySelector('#quality');q.value='mid';q.onchange();meridian.pilot.enter()}")
 p.wait_for_timeout(240)
 p.locator('#sail').click()
 p.keyboard.down('w')
 for i in range(26):
  if i==10:p.keyboard.down('x')
  p.evaluate('pilotStep(1/24)')
 state=p.evaluate('meridian.pilot.info()')
 assert state['water']['dash']==1 and state['cruise'] and state['velocity']>40
 shot=p.evaluate("()=>{pilotRender();return document.getElementById('view').toDataURL('image/jpeg',.975)}")
 image.write_bytes(base64.b64decode(shot.split(',')[1]))
 assert not errors,errors
 p.close()
 return {k:state[k] for k in ('t','velocity','x','z','height','energy','water')}
with tempfile.TemporaryDirectory() as d,sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 trial=Path(d)/'trial.jpg'
 now=shoot(b,os.getenv('APP','ocean.html'),trial)
 archive=len(sys.argv)>1
 ref=Path('media/ocean-1320/new025.webp')
 if archive:
  ref=Path(d)/'ref.jpg'
  old=shoot(b,sys.argv[1],ref)
  assert old==now,(old,now)
 b.close()
 # A missing colour on the droplet batch reduced luma SSIM from .9947 to
 # .9438 against the compressed baseline in the software renderer.
 filters='ssim' if archive else '[0:v]format=yuv444p[a];[1:v]format=yuv444p[b];[a][b]ssim'
 run=subprocess.run(['ffmpeg','-i',str(ref),'-i',str(trial),'-lavfi',filters,'-f','null','-'],capture_output=True,text=True,check=True)
 report=next(line for line in run.stderr.splitlines() if 'SSIM Y:' in line)
 print(report)
 assert float(re.search(r'Y:([0-9.]+)',report)[1])>.98
