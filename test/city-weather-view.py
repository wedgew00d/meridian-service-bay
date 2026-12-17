"""Keyboard, wipe, small screen and script-free comparison."""
from pathlib import Path as P
from playwright.sync_api import sync_playwright
import os
url=P(os.getenv('COMPARE','city-weather.html')).resolve().as_uri()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox'])
 for js in [True,False]:
  p=b.new_page(java_script_enabled=js,viewport={'width':1280,'height':840})
  err=[];p.on('pageerror',lambda e:err.append(str(e)))
  p.goto(url)
  assert p.locator('img').count()==8 and p.eval_on_selector_all('img','images=>images.every(el=>el.naturalWidth>0)')
  assert p.is_visible('#compare')==js
  for w,h in [(1280,840),(390,844),(320,568),(600,800),(667,375)]:
   p.set_viewport_size({'width':w,'height':h})
   assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),(w,h)
   p.click('label[for=rain]')
   assert p.eval_on_selector('img.rain','i=>getComputedStyle(i).opacity')=='1'
   if js:
    p.click('#compare')
    assert p.is_visible('.handle')
    r=p.locator('.handle').bounding_box()
    p.mouse.click(r['x']+.64*r['width'],r['y']+r['height']*.5)
    assert 61<float(p.input_value('.handle'))<68
    if os.getenv('SHOTS') and w in [1280,390,667]:
     p.screenshot(path=os.getenv('SHOTS')+'/view'+str(w)+'.jpg',quality=96)
    p.keyboard.press('3')
    assert p.inner_text('#now')=='夜' and p.is_visible('.handle')
    p.keyboard.press('Escape')
    assert not p.is_visible('.handle')
    p.keyboard.press('1');assert p.is_checked('#clear')
  assert not err,err
  p.close()
  print('5 sizes, comparison, JS',js,'OK')
 b.close()
