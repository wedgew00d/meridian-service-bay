"""Check v0.6.0 parity, focus, frozen lens cuts and subpixel response."""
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
        base=frame('snap(0,0)')
    load('index.html')
    page.evaluate('meridian.setStudy("volumeOn",0);meridian.setStudy("inkOn",0);meridian.service(false)')
    page.evaluate('meridian.floorFinish(false)')
    panel='document.getElementById'
    hero=frame('snap(0,0)')
    print('HDR, samples',state()['hdr'],state()['samples'],flush=True)
    page.keyboard.press('/')
    before=frame('draw(0,0)')
    if os.getenv('PREVIOUS'):
        print('v0.6.0 MAE',difference(base,before),flush=True)
        assert difference(base,before)<.01
    assert difference(hero,before)>1 and not state()['cinema']
    page.keyboard.press('/')
    same=frame('draw(0,0)')
    print('round trip',difference(hero,same),flush=True)
    assert difference(hero,same)<.01
    for idx in [25,26,27,25]:
        page.keyboard.press('.')
        assert state()['view']==idx
    oldClose=frame('meridian.cinema(false);snap(25,0)')
    close=frame('meridian.cinema(true);snap(25,0)')
    init=state()
    for i,name in enumerate(['v060','response','grade','bloom','lens','AA','DOF','contacts','stableEdge']):
        left,right=both(panel+'("'+('pairToggle' if i else 'filmCompare')+'").click()')
        change,err=difference(close,left),difference(close,right)
        print(name,'left delta, right delta',change,err,flush=True)
        assert change>.0001 and err<.01
        if i==0:assert difference(left,oldClose)<.01
    page.keyboard.press('Escape')
    assert state()==init
    # Pick the physical lamp on the deck using the depth buffer.
    lamp=frame('snap(26,0)')
    page.keyboard.down('Alt')
    page.mouse.click(247,187)
    page.keyboard.up('Alt')
    z=state()['focus']
    print('lamp pick',z,flush=True)
    assert 1.7<z<3.3
    far=frame('refocus(9.8)')
    assert difference(lamp,far)>1.
    page.keyboard.press('c')
    page.keyboard.press('Escape')
    assert abs(state()['focus']-9.8)<.001
    assert difference(frame('refocus(0)'),lamp)<.01
    print('focus restore OK',flush=True)
    assert not errors,errors
    # Average the two samples either side of a pixel centre (no motion blur).
    # Large residuals under a tiny symmetric camera shift flag unstable edges.
    page.evaluate('meridian.select(0)')
    values=[]
    for aa in [False,True]:
        page.evaluate('on=>{const b=document.querySelector("#edgeAA");if(b.checked!==on)b.click()}',aa)
        mid,minus,plus=[frame('micro('+str(x)+')') for x in (0,-.3,.3)]
        residual=ImageChops.difference(mid,Image.blend(minus,plus,.5)).convert('L')
        count=sum(residual.histogram()[24:])
        print('AA',aa,'subpixel residual >=24',count,flush=True)
        values.append(count)
    if state()['samples']==4:assert values[1]<values[0]
    assert not errors,errors
    browser.close()
