"""End-to-end tests for the film player, projection aspect, restoration and touch.
Set RENDER=1 for WebGL readback and REALTIME=1 for live clock tests."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops, ImageStat
import os, base64, io
URL=Path(os.getenv('APP','index.html')).resolve().as_uri()
def unpack(data):
    return Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGB')
def delta(a,b):return sum(ImageStat.Stat(ImageChops.difference(a,b)).mean)/3
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
    errors=[]
    def openPage(w,h,phone=False,suffix='?test=1'):
        page=b.new_page(viewport={'width':w,'height':h},has_touch=phone,is_mobile=phone)
        page.set_default_timeout(180000)
        page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
        page.on('pageerror',lambda m:errors.append(str(m)))
        page.goto(URL+suffix)
        return page
    page=openPage(800,450,True)
    def state():return page.evaluate('meridian.stats()')
    def info():return page.evaluate('meridian.reel.info()')
    def press(k):page.keyboard.press(k)
    def tap(id):page.tap('#'+id)
    def capture():return unpack(page.evaluate('step(0);document.getElementById("view").toDataURL()'))
    def disjoint(selector):
        return page.evaluate("""sel=>{
          let items=Array.from(document.querySelectorAll(sel)).map(el=>el.getBoundingClientRect()).filter(r=>r.width&&r.height);
          return items.every((r,i)=>r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&!items.slice(i+1).some(q=>r.left<q.right-.1&&r.right>q.left+.1&&r.top<q.bottom-.1&&r.bottom>q.top+.1));
        }""",selector)
    assert not errors,errors
    assert page.evaluate('meridian.version')=='1.20.1'
    page.evaluate('meridian.select(12);meridian.style(1);meridian.service(false);meridian.setStudy("volumeOn",0);meridian.assembly("frame");meridian.equipment(1);meridian.focusAt(3.25)')
    press('Space');old=state();press('Shift+t')
    assert info()['active'] and not info()['paused'] and state()['volume']
    assert state()['revision']=='full' and state()['equipment']==5
    press('Space');press('ArrowRight')
    assert abs(info()['t']-1/24)<1e-7
    for idx,t in enumerate([1,5,8.6,10.9,13.7,15.1,17.2]):
        page.evaluate('t=>meridian.reel.seek(t)',t)
        assert info()['idx']==idx and info()['paused']
        assert abs(state()['clock']-13-t)<1e-6
        assert page.locator('#reelMarks [aria-current=true]').count()==1
        s=page.evaluate('sampleService(meridian.stats().clock)')
        if idx==1:assert s['arc']>0
        if idx==2:assert s['vent']>0
        if idx==3:assert s['move']>0
        if idx==4:assert s['scan']>0
    page.evaluate('meridian.reel.seek(.53)')
    a=state();tap('reelCamera');assert info()['lock'] and a['position']!=state()['position']
    tap('reelCamera');assert a['position']==state()['position']
    tap('reelFocus');assert not info()['rack'] and a['focus']!=state()['focus']
    tap('reelFocus');press('3');assert state()['mode']==2
    tap('reelSpeed');tap('reelPlay')
    assert abs(page.evaluate('reelStep(.4).t')-.73)<.00001
    page.evaluate('meridian.reel.seek(17.95,false);reelStep(.4)')
    assert abs(info()['t']-.15)<.00001
    tap('reelLoop');page.evaluate('meridian.reel.seek(17.95,false);reelStep(.4)')
    assert info()['t']==18 and info()['paused']
    tap('reelPlay');assert info()['t']==0 and not info()['paused']
    tap('reelAudio');page.wait_for_function("document.querySelector('#reelAudio').getAttribute('aria-pressed')==='true'")
    tap('reelAudio');press('Escape');assert state()==old,(state(),old)
    print('PASS 7 edits, service events, step, speed, cut controls, sound, wrap, end, camera state',flush=True)
    page.evaluate('meridian.service(true);meridian.setStudy("volumeOn",1);meridian.assembly("full");meridian.equipment(7);meridian.focusAt(0);meridian.style(0);meridian.select(0)')
    sizes=[(390,844),(360,740),(320,620),(640,360),(844,390),(768,1024),(1024,576),(1070,738),(1280,720),(1680,720)]
    for w,h in sizes:
        page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(90)
        assert disjoint('#camTools,#bottom,#model,#brand,#finish,#looks,#extra,#compareTools'),('bay',w,h)
        tap('playReel');tap('reelMarks button:nth-child(5)')
        assert info()['idx']==4
        assert disjoint('#theatre button,#reelTime,.reelTag,.reelTitle'),('player',w,h)
        tap('reelHide');page.touchscreen.tap(w//2,h//2);tap('leaveReel')
        assert not info()['active']
    print('PASS 10 phone, tablet and desktop sizes, tap targets, reveal and exit',flush=True)
    if os.getenv('RENDER'):
        page.set_viewport_size({'width':640,'height':360});page.wait_for_timeout(100)
        before=capture()
        tap('playReel');page.evaluate('meridian.reel.seek(5.2)')
        contact=capture()
        page.screenshot(path='../player.png')
        tap('reelCamera');assert delta(contact,capture())>.5
        tap('reelCamera');assert delta(contact,capture())<.002
        page.evaluate('meridian.reel.seek(.61)');ref=capture();press('f');assert delta(capture(),ref)>.15
        page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(140)
        page.evaluate('meridian.reel.seek(17.15)');capture();page.screenshot(path='../phone.png')
        page.set_viewport_size({'width':640,'height':360});page.wait_for_timeout(140)
        tap('leaveReel');assert delta(before,capture())<.002
        print('PASS view lock, focus, portrait draw, restored bay pixel match',flush=True)
    page.close()
    if os.getenv('REALTIME'):
        page=openPage(448,252,False,'?film=1')
        page.wait_for_function('meridian.reel.info().active&&meridian.reel.info().t>.13')
        press('Space');page.wait_for_function('meridian.reel.info().paused')
        t=info()['t'];page.wait_for_timeout(230);assert t==info()['t']
        press('Escape');page.wait_for_function('!meridian.reel.info().active')
        page.close()
        print('PASS normal startup and real-time controls',flush=True)
    b.close();assert not errors,errors
