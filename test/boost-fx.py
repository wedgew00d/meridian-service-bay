"""Render the same pose with light and vapour toggles, and check camera and bay restore."""
import base64, io, os
from pathlib import Path
from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),
        args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
    p=b.new_page(viewport={'width':448,'height':252})
    p.set_default_timeout(180000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text[:500]) if m.type=='error' else None)
    p.goto(Path('index.html').resolve().as_uri()+'?test=1')
    p.evaluate("meridian.motion.enter(); meridian.motion.clip(13); meridian.motion.step(0); meridian.motion.seek(1.1)")
    def snap(light,steam):
        data,info=p.evaluate("""args=>{
          const m=meridian.motion;
          m.vfx(...args);m.render();
          return [document.querySelector('#view').toDataURL(),m.info()]
        }""",[light,steam])
        return Image.open(io.BytesIO(base64.b64decode(data.split(',')[1]))).convert('RGB'),info
    a,pose=snap(True,True)
    dark,off=snap(False,True)
    dry,clear=snap(True,False)
    for frame in [off,clear]:
        for key in ('values','com','travel','low','t'):
            assert frame[key]==pose[key]
    def change(frame):
        return sum(ImageStat.Stat(ImageChops.difference(a,frame)).mean)/3
    print('Mean pixel differences',change(dark),change(dry),flush=True)
    assert change(dark)>.5 and change(dry)>.05
    p.evaluate('meridian.motion.seek(2.33);meridian.motion.render();meridian.motion.seek(1.1)')
    replay,_=snap(True,True)
    assert change(replay)<.5,change(replay)
    for t in [1.12,2.88]:
        p.evaluate("t=>{meridian.motion.clip(16);meridian.motion.seek(t)}",t)
        a,pose=snap(True,True)
        dry,clear=snap(True,False)
        dark,off=snap(False,True)
        print('Jump',t,'pixel differences',change(dark),change(dry),flush=True)
        assert change(dry)>.12 and (t>2 or change(dark)>.23)
        for frame in [off,clear]:
            for key in ('values','com','travel','low','t'):
                assert frame[key]==pose[key]
        p.evaluate("meridian.motion.seek(0);meridian.motion.render()")
        p.evaluate("t=>meridian.motion.seek(t)",t)
        replay,_=snap(True,True)
        assert change(replay)<.5,change(replay)
    p.evaluate("meridian.motion.clip(10);meridian.motion.render();meridian.motion.exit();sampleService(0)")
    assert p.evaluate('!meridian.motion.info().active && rigTest().fixed')
    assert not errors,errors
    b.close()
    print('Boost lighting, steam, reverse seek and return OK')
