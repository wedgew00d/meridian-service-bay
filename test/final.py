"""Validate the v1 wipe, take lossless WebGL frames and test a touch layout."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image, ImageStat, ImageChops
import base64, io, os

out=Path('../plates');out.mkdir(exist_ok=True)
url=Path('index.html').resolve().as_uri()+'?test=1'
errors=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),
     args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 page=b.new_page(viewport={'width':1920,'height':1080},has_touch=True)
 page.set_default_timeout(230000)
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda m:errors.append(m.text[:500]) if m.type=='error' else None)
 page.goto(url)
 assert page.evaluate('meridian.version')=='1.31.0'
 def save(name,image):
  raw=base64.b64decode(image.split(',')[1])
  im=Image.open(io.BytesIO(raw)).convert('RGB')
  assert min(ImageStat.Stat(im).stddev)>8 and not errors,(name,errors)
  (out/(name+'.png')).write_bytes(raw)
  return im
 if not os.getenv('FAST'):
  # Use the native capture resolution. Capture without overlays or an upscale.
  page.evaluate("()=>{const q=document.getElementById('quality');q.value='hi';q.onchange()}")
  im=save('cover',page.evaluate("()=>{snap(0,0);return document.querySelector('#view').toDataURL()}"))
  assert im.size==(1920,1080)
  print('PASS cover',im.size,page.evaluate('meridian.stats().samples'),flush=True)
  page.screenshot(path='../hud.png')
 page.set_viewport_size({'width':960,'height':540})
 page.evaluate("()=>{const q=document.getElementById('quality');q.value='hi';q.onchange()}")
 def state():
  return page.evaluate("""()=>{const {position,view,yaw,pitch,paused,clock,mode,focus,comp}=meridian.stats();
  return [position,view,yaw,pitch,paused,clock,mode,focus,comp,meridian.finalPass]}""")
 def wipe(n,tag):
  page.evaluate('i=>meridian.select(i)',n)
  before=state()
  data=page.evaluate("""()=>{
   window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyC',shiftKey:true}));
   return ['baseline','view'].map(id=>document.getElementById(id).toDataURL())
  }""")
  a=save(tag+'-old',data[0]);c=save(tag,data[1])
  assert a.size==c.size==(960,540)
  difference=sum(ImageStat.Stat(ImageChops.difference(a,c)).mean)/3
  assert difference>1.
  assert page.locator('#refTitle').inner_text()=='v0.12.1'
  assert 'v1.0.0' in page.locator('#styleName').inner_text()
  page.mouse.move(410,249);page.mouse.down();page.mouse.move(240,245);page.mouse.up()
  assert page.locator('#divider').evaluate('e=>e.style.left')=='25%'
  page.keyboard.press('Escape')
  assert state()==before
  print('PASS',tag,round(difference,3),'return, slider',flush=True)
 wipe(0,'front')
 if not os.getenv('FAST'):
  for n,tag in [(36,'armor'),(4,'orbital'),(14,'floor')]:wipe(n,tag)
  for look,tag in [(1,'hybrid'),(2,'cel')]:
   save(tag,page.evaluate("n=>{snap(0,n);return document.querySelector('#view').toDataURL()}",look))
  page.evaluate('meridian.style(0)')
 page.set_viewport_size({'width':390,'height':844})
 page.wait_for_timeout(160)
 page.tap('#settings');page.tap('#finalPass')
 assert not page.evaluate('meridian.finalPass')
 prior=state()
 page.tap('#finalCompare')
 assert page.locator('#refTitle').is_visible() and page.evaluate('meridian.stats().pair')
 page.tap('#refEnd')
 assert state()==prior
 page.tap('#settings');page.tap('#finalPass');page.tap('#targetCompare')
 assert page.locator('#goal').is_visible() and not page.evaluate('meridian.stats().pair')
 page.tap('#refEnd')
 assert not errors,errors
 print('PASS portrait touch A/B, disabled setting restored, reference',flush=True)
 b.close()
