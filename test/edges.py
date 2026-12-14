"""Measure response to a ±0.3 px horizontal offset on a fixed, real WebGL scene.
Run from the project root. Optional PREVIOUS and REFERENCE are the original
0.12.0 and 0.11.0 standalone HTML files. Requires numpy, Playwright and Pillow.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
import os, base64, io
import numpy as np

def measure(rgb):
    # Compare displayed luma in a fixed central strip. A linear ramp scores zero.
    mid,left,right = [im[:,180:540,:] @ np.array([.2126,.7152,.0722]) for im in rgb]
    residual = np.abs(mid-(left+right)*.5)
    return int((residual>=24).sum()),float(residual.mean()),float(np.abs(np.diff(mid)).mean())

def render(page,shot,ms,variant):
    frames=[]
    for x in (0,-.3,.3):
        data=page.evaluate("""([s,ms,v,x])=>{
          if(!x){
             let q=document.getElementById('quality');
             q.value=ms?'hi':'mid';q.onchange();
             const sw=document.getElementById('stableEdge');
             if(sw&&sw.checked!==v)sw.click();
             if(s==='c')reelFrame(14.88,0,false,true,ms,true);
             else snap(+s,0);
          }else micro(x);
          return document.getElementById('view').toDataURL();
        }""",[shot,ms,variant,x])
        buf=base64.b64decode(data.split(',')[1])
        rgb=np.array(Image.open(io.BytesIO(buf)).convert('RGB'))
        assert rgb.shape==(405,720,3) and rgb.std()>10, 'empty or resized canvas'
        frames.append(rgb)
    return frames,page.evaluate('meridian.stats().samples')

def test():
    files={'new':'index.html'}
    if os.getenv('PREVIOUS'):files['old']=os.environ['PREVIOUS']
    if os.getenv('REFERENCE'):files['ref']=os.environ['REFERENCE']
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),
            args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
        errors=[]
        pages={}
        for name,path in files.items():
            p=browser.new_page(viewport={'width':720,'height':405})
            p.on('pageerror',lambda e:errors.append(str(e)))
            p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
            p.goto(Path(path).resolve().as_uri()+'?test=1')
            pages[name]=p
        for shot in os.getenv('SHOTS','0 36 c').split():
            for ms in [True,False]:
                old,aa=render(pages.get('old',pages['new']),shot,ms,False)
                if 'ref' in pages and shot!='c':
                    ref,aa0=render(pages['ref'],shot,ms,False)
                    assert aa0==aa and np.array_equal(ref,old)
                new,aa1=render(pages['new'],shot,ms,True)
                assert aa==aa1
                before,after=measure(old),measure(new)
                print('view',shot,'samples',aa,before,'->',after,flush=True)
                assert after[0]<before[0] and after[1]<before[1]
                assert after[2]>.7*before[2], 'excessive smoothing'
                assert not errors,errors
        browser.close()
if __name__=='__main__':test()
