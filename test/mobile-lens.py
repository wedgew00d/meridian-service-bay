"""Exercise touch focus, the narrow layout and the RGBA8 fallback."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    m=b.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    m.set_default_timeout(150000)
    errors=[]
    m.on('pageerror',lambda e:errors.append(str(e)))
    m.on('console',lambda e:errors.append(e.text) if e.type=='error' else None)
    m.add_init_script("""let proto=WebGL2RenderingContext.prototype;let ext=proto.getExtension;
        proto.getExtension=function(k){return k=='EXT_color_buffer_float'?null:ext.call(this,k)}""")
    m.goto(Path('index.html').resolve().as_uri()+'?test=1')
    state=lambda:m.evaluate('meridian.stats()')
    m.tap('#settings')
    assert m.evaluate("document.getElementById('help').scrollWidth<=document.getElementById('help').clientWidth+1")
    m.tap('[data-film="25"]')
    assert state()['view']==25
    m.set_viewport_size({'width':640,'height':360})
    m.wait_for_function('innerWidth===640&&document.getElementById("view").width===640')
    shot=m.evaluate('draw(0,0)')
    print('mobile',shot,flush=True)
    assert not shot['hdr'] and not shot['samples']
    m.tap('#settings')
    m.tap('#focusPick')
    m.touchscreen.tap(307,149)
    z=state()['focus']
    print('touch pick',z,flush=True)
    assert 2.0<z<7 and z!=shot['focus']
    m.tap('#settings');m.tap('#filmButton')
    assert state()['pair']
    m.tap('#refEnd')
    assert state()['focus']==z
    m.tap('#settings');m.tap('#filmReset')
    assert state()['focus']==shot['focus']
    assert not errors,errors
    b.close()
