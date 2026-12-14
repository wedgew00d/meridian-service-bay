"""Compare the deck independently from the optics and test joins, resets and touch."""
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
    if os.getenv('PREVIOUS'):
        load(os.environ['PREVIOUS'])
        prev=frame('snap(0,0)')
    load('index.html')
    page.evaluate('meridian.setStudy("volumeOn",0);meridian.setStudy("inkOn",0);meridian.service(false)')
    page.keyboard.press('-')
    assert not state()['floor']
    legacy=frame('snap(0,0)')
    if os.getenv('PREVIOUS'):
        print('v070 baseline MAE',difference(legacy,prev),flush=True)
        assert difference(legacy,prev)<.01
    page.keyboard.press('-')
    main=frame('snap(0,0)')
    assert difference(main,legacy)>.05
    for n in [28,29,30,31,28]:
        page.keyboard.press(',')
        assert state()['view']==n
    target=frame('meridian.floorFinish(false);snap(29,0)')
    full=frame('meridian.floorFinish(true);snap(29,0)')
    initial=state()
    for i,title in enumerate(['v070','wet film','wear','polish','lamps','mirror']):
        elem='pairToggle' if i else 'deckButton'
        left,right=both('document.getElementById("'+elem+'").click()')
        error=difference(right,full)
        delta=difference(left,full)
        print(title,'left delta',round(delta,5),'right error',round(error,5),flush=True)
        assert error<.01
        if not i:assert difference(left,target)<.01
        # The camera is pointed down at the floor, with almost no polished metal in frame.
        if title!='polish':assert delta>.0001
    page.keyboard.press('Escape')
    assert state()==initial
    a=frame('snap(31,0)')
    b=frame("meridian.floorGain('alloyPower',0);snap(31,0)")
    print('cylinder MAE',difference(a,b),flush=True)
    assert difference(a,b)>.03
    page.evaluate('document.getElementById("deckReset").click()')
    assert state()['floorGains']==[1,1,1,1]
    dry=frame("meridian.floorGain('wetPower',0);snap(29,0)")
    wet=frame("meridian.floorGain('wetPower',1.75);snap(29,0)")
    print('dry / wet',difference(dry,wet),flush=True)
    assert difference(dry,wet)>1
    assert difference(frame('document.getElementById("deckReset").click();snap(29,0)'),full)<.01
    page.keyboard.press('Shift+Enter')
    assert state()['pair'] and 'v0.7.0' in page.locator('#pairToggle').inner_text()
    page.keyboard.press('Enter')
    assert not state()['pair']
    page.close()
    m=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
    m.set_default_timeout(150000)
    m.on('pageerror',lambda e:errors.append(str(e)))
    m.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
    m.goto(Path('index.html').resolve().as_uri()+'?test=1')
    m.tap('#settings')
    assert m.locator('#help').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    m.tap('[data-floor="30"]')
    assert m.evaluate('meridian.stats().view===30')
    m.tap('#settings')
    m.tap('#deckFX')
    assert not m.evaluate('meridian.stats().floor')
    m.tap('#deckReset')
    assert m.evaluate('meridian.stats().floor')
    m.tap('#deckButton')
    assert m.evaluate('meridian.stats().pair')
    m.tap('#refEnd')
    assert m.evaluate('meridian.stats().view===30&&!meridian.stats().pair')
    assert not errors,errors
    browser.close()
    print('PASS deck controls, 6 comparison cuts, selected metal, wetness and touch')
