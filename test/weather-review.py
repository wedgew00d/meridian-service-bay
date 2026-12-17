"""Switch every angle and time of day, including offline scriptless previews."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import os,sys
url=Path(sys.argv[1] if len(sys.argv)>1 else 'Meridian-Compare-v1330.html').resolve().as_uri()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for scripts in [True,False]:
  p=b.new_page(java_script_enabled=scripts,has_touch=True)
  p.set_default_timeout(30000)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)))
  p.on('request',lambda r:errors.append(r.url) if r.url.startswith('http') else None)
  p.goto(url)
  assert p.evaluate('document.images.length===20&&Array.from(document.images).every(i=>i.naturalWidth>=1279&&i.naturalHeight>=719)')
  for w,h in [(1280,800),(1366,768),(1440,900),(390,844),(320,568),(844,390),(568,320)]:
   p.set_viewport_size({'width':w,'height':h})
   for shot in ['port','climb','sortie','titan','wake']:
    p.tap('label[for='+shot+']')
    assert p.locator('section:visible').count()==1
    assert p.locator('.'+shot+'-frame').is_visible()
   for name in ['rain','clear','night','grid','sunset']:
    p.tap('label[for='+name+']')
    assert p.locator('figure:visible').count()==(4 if name=='grid' else 1)
    if name!='grid':assert p.locator('section:visible figure.'+name).is_visible()
    z=p.evaluate("""()=>{
     const a=[...document.querySelectorAll('label,figure')].filter(i=>i.offsetWidth);
     return [document.documentElement.scrollWidth-innerWidth,document.documentElement.scrollHeight-innerHeight,
      ...a.flatMap(i=>{let q=i.getBoundingClientRect();return [i.scrollWidth-i.clientWidth,-q.x,q.right-innerWidth]})]
    }""")
    assert max(z)<=1,(w,h,name,z)
    if scripts and os.getenv('SHOTS') and (name=='sunset' or name=='grid' and w in [1280,390]):p.screenshot(path=os.environ['SHOTS']+'/rev'+str(w)+name+'.jpg',quality=93)
   if scripts:
    p.keyboard.down('Space')
    assert p.locator('section:visible figure.clear').is_visible()
    p.keyboard.up('Space')
    assert p.locator('section:visible figure.sunset').is_visible()
    p.keyboard.press('ArrowRight');p.keyboard.press('ArrowDown')
    assert p.locator('.climb-frame figure.night').is_visible()
  assert not errors,errors
  print('Review',scripts,'seven sizes OK',flush=True);p.close()
 b.close()
