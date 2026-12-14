"""Verify the old renderer, local ablations, controls and a repeatable animation."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops
import io, os, base64

def unpack(data):
    return Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGB')

def difference(a,b):
    d=ImageChops.difference(a,b)
    return sum((v%256)*count for v,count in enumerate(d.histogram()))/(3*a.width*a.height)

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    page=browser.new_page(viewport={'width':544,'height':306})
    page.set_default_timeout(150000)
    errors=[]
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.on('pageerror',lambda e:errors.append(str(e)))
    def load(f):page.goto(Path(f).resolve().as_uri()+'?test=1')
    def frame(cmd):return unpack(page.evaluate(cmd+';document.querySelector("#view").toDataURL()'))
    def both(cmd):
        return [unpack(img) for img in page.evaluate(cmd+';["baseline","view"].map(id=>document.getElementById(id).toDataURL())')]
    def state():return page.evaluate('meridian.stats()')
    if os.getenv('BASELINE'):
        load(os.environ['BASELINE'])
        base=frame('snap(0,0)')
    load('index.html')
    page.keyboard.press('y')
    assert not state()['air']
    if os.getenv('BASELINE'):
        assert difference(frame('meridian.setStudy("volumeOn",0);meridian.setStudy("inkOn",0);meridian.service(false);meridian.floorFinish(false);meridian.cinema(false);snap(0,0)'),base)<.01
        page.evaluate('meridian.service(true);meridian.floorFinish(true);meridian.cinema(true)')
    previous=frame('snap(0,0)')
    page.keyboard.press('y')
    full=frame('snap(0,0)')
    assert state()['air'] and difference(full,previous)>1
    original=state()
    for index,title in enumerate(['v0.5.0','no steam','no dust','no aerial perspective','no shafts']):
        left,right=both('document.getElementById("'+('pairToggle' if index else 'airCompare')+'").click()')
        print(title,'left and right compared with full',difference(left,full),difference(right,full),flush=True)
        assert difference(right,full)<.01
        assert difference(left,full)>.001
        if not index:assert difference(left,previous)<.01
    page.keyboard.press('Escape')
    assert state()==original
    for view in [22,23,24,22]:
        page.keyboard.press('o')
        assert state()['view']==view
    a=frame('draw(0,0)')
    b=frame('draw(2.5,0)')
    c=frame('draw(0,0)')
    print('Animation and return',difference(a,b),difference(a,c),flush=True)
    assert difference(a,b)>.12 and difference(a,c)<.01
    page.evaluate("meridian.airGain('steamPower',0);meridian.airGain('dustPower',1.75);meridian.airGain('hazePower',.5)")
    assert state()['airGains']==[0,1.75,.5]
    page.evaluate("document.querySelector('#airReset').click()")
    assert state()['airGains']==[1,1,1]
    page.set_viewport_size({'width':390,'height':844})
    page.keyboard.press('g')
    page.locator('#airButton').click()
    assert state()['pair']
    page.locator('#refEnd').click()
    assert not state()['pair']
    assert not errors,errors
    print('PASS atmospheric renderer, independent comparisons, animation and portrait UI')
    browser.close()
