"""Load the exact distribution in a sandbox with an opaque origin and no network."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os

root='https://wedgew00d.github.io/meridian-service-bay/'
def checks(page, frame, name):
    frame.wait_for_selector('#start',state='visible')
    assert frame.locator('#start a').evaluate_all("a=>a.map(el=>el.href)")==[
        root+'?openExternalBrowser=1']
    for i in (1,2,3,4,5,6,7):
        frame.locator(f'label[for="cut{i}"]').click()
        frame.wait_for_function("n=>document.querySelector('#cut'+n+':checked+label+figure img')?.naturalWidth===640",arg=i)
        assert frame.locator('#start figure:visible').count()==1
    assert frame.evaluate("""() => {
        const el=document.querySelector('#start');
        return el.scrollWidth<=el.clientWidth+1 && el.scrollHeight<=el.clientHeight+1
    }"""), name
    if os.getenv('CAPTURE'):
        page.screenshot(path='../'+name+'.png')
    print('PASS',name,flush=True)

with sync_playwright() as pw:
    chrome=os.getenv('CHROME','/tmp/chromium')
    html=Path('index.html').read_text(encoding='utf8')
    for has_gl in (False,True):
        args=['--no-sandbox','--disable-dev-shm-usage']
        args+=['--use-angle=swiftshader','--enable-unsafe-swiftshader'] if has_gl else ['--disable-webgl']
        browser=pw.chromium.launch(executable_path=chrome,args=args)
        page=browser.new_page(viewport={'width':930,'height':600})
        page.set_default_timeout(120000)
        page.context.set_offline(True)
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        def mount(scripts,w,h):
            page.set_viewport_size({'width':w,'height':h})
            sandbox='allow-scripts' if scripts else ''
            page.set_content(f'<style>body{{margin:0}}iframe{{border:0;width:100%;height:100%;display:block}}</style><iframe sandbox="{sandbox}"></iframe>')
            page.evaluate("data=>{document.querySelector('iframe').srcdoc=data}",html)
            iframe=page.frames[1]
            iframe.wait_for_selector('#goal',state='attached')
            iframe.wait_for_load_state()
            assert iframe.evaluate('self.origin')=='null'
            return iframe
        if not has_gl:
            f=mount(True,930,600)
            assert 'WebGL 2' in f.inner_text('#bootStatus')
            checks(page,f,'no-gl')
            page.set_viewport_size({'width':390,'height':844})
            checks(page,f,'no-gl-portrait')
            f=mount(False,640,320)
            assert f.evaluate("typeof meridian")=='undefined'
            checks(page,f,'no-scripts')
            assert f.locator('#start a').evaluate_all('els=>els.every(a=>a.scrollWidth<=a.clientWidth+1)')
            page.goto(Path('preview.html').resolve().as_uri())
            assert page.evaluate('document.querySelector("video").duration')==18
            page.evaluate('document.querySelector("video").play()')
            page.wait_for_function('document.querySelector("video").currentTime>.2')
            checks(page,page,'light')
            assert page.evaluate('document.querySelector("video").paused')
        else:
            f=mount(True,480,300)
            f.wait_for_function('window.meridian?.stats().frames>0 && document.getElementById("start").hidden')
            f.evaluate('meridian.reel.ignite()')
            f.wait_for_function('meridian.reel.info().active && meridian.reel.info().t>0')
            f.evaluate('meridian.reel.exit()')
            assert f.evaluate('!meridian.reel.info().active')
            assert f.evaluate('meridian.version')=='1.14.0'
            f.evaluate('''()=>{
              window.dispatchEvent(new KeyboardEvent("keydown",{code:"Space"}));
              window.dispatchEvent(new PointerEvent("pointermove"));
            }''')
            f.wait_for_function("document.querySelector('#hud').classList.contains('resting')")
            assert f.evaluate('''()=>{
              window.dispatchEvent(new PointerEvent("pointermove"));
              return !document.querySelector('#hud').classList.contains('resting')
            }''')
            print('PASS WebGL 2, isolated sandbox, film playback and idle controls',flush=True)
        browser.close()
        assert not errors,errors
