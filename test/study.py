"""Optical regressions, interactive flow, fixed-time A/B and mobile controls."""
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
    before={}
    if os.environ.get('PREVIOUS'):
        load(os.environ['PREVIOUS'])
        for i,j in [(0,0),(7,2)]:before[i,j]=frame(f'snap({i},{j})')
    load('index.html')
    assert page.evaluate('meridian.version')=='1.39.0'
    for (i,j),old in before.items():
        baseline=frame(f'meridian.setStudy("inkOn",0);meridian.setStudy("volumeOn",0);snap({i},{j})')
        print('v090 MAE',i,j,difference(old,baseline),flush=True)
        assert difference(old,baseline)<.01
    page.evaluate('document.querySelector("#studyReset").click()')
    assert state()['studyGains']==[1]*9
    for i in range(4):
        page.keyboard.press("Shift+l")
        assert state()['view']==36+i and state()['mode']==(2 if i<2 else 0)
    for i,j,keys in [(36,2,['inkOn','inkWidth','celBands','celLight','celTint']),(38,0,['volumeOn','jetPower','rollPower','flowShade'])]:
        ref=frame(f'snap({i},{j})')
        for k in keys:
            changed=frame(f'meridian.setStudy("{k}",0);snap({i},{j})')
            print(k,'MAE',difference(ref,changed),flush=True)
            assert difference(ref,changed)>.001
            page.evaluate(f'meridian.setStudy("{k}",1)')
    org=frame('meridian.select(38);draw(1.4,0)')
    fx=frame('meridian.gust(0);draw(1.4,0)')
    print('wind at 1.4 s',page.evaluate('meridian.windState()'),'MAE',difference(org,fx),flush=True)
    assert difference(org,fx)>.03
    page.evaluate('draw(2.5,0)')
    assert difference(fx,frame('draw(1.4,0)'))<.001
    save=state()
    left,right=both("document.querySelector('#studyCompare').click()")
    assert difference(fx,right)<.001
    assert state()['pair']
    page.keyboard.press('Escape')
    assert save==state()
    old=frame('meridian.setStudy("volumeOn",0);draw(1.4,0)')
    assert difference(old,left)<.001
    assert difference(org,frame('meridian.setStudy("volumeOn",1);meridian.quiet();draw(1.4,0)'))<.001
    print('PASS flow, scrubbing, A/B, exact return to still air',flush=True)
    page.close()
    page=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    page.set_default_timeout(150000)
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.on('pageerror',lambda e:errors.append(str(e)))
    load('index.html')
    page.tap('#settings')
    assert page.evaluate('document.querySelector("#help").scrollWidth<=document.querySelector("#help").clientWidth+1')
    page.screenshot(path='../settings-test.png')
    page.tap('#studyViews button:nth-child(2)')
    assert state()['mode']==2 and state()['view']==37
    page.tap('#settings');page.tap('#gust')
    assert state()['view']==38 and not state()['paused']
    page.set_viewport_size({'width':844,'height':390})
    page.tap('#settings');page.tap('#studyCompare')
    assert state()['pair']
    page.tap('#pairToggle')
    assert '旧セル' in page.inner_text('#pairToggle')
    page.tap('#refEnd')
    assert not state()['comp']
    browser.close()
    assert not errors,errors
    print('PASS portrait/landscape controls, shader compilation, touch comparison')
