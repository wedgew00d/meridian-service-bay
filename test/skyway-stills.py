"""Capture matched SKYWAY stills and rebuild the no-JS gallery. Run at repository root."""
from pathlib import Path
import base64, os, subprocess
from playwright.sync_api import sync_playwright

SHOTS = ['10.7','22.85','27.5','41.47']
GALLERY = ['10.7','1.6','14.51','22.85','27.5','41.47','55.4']
yard = os.getenv('YARD')=='1'
if yard:
    GALLERY=['10.04','1.56','7.8','10.7','22.34','28.15','41.47']
    SHOTS=['10.04','10.7','22.34','28.15']
out = Path(os.environ.get('FRAMES','..'))
out.mkdir(parents=True, exist_ok=True)

def grab():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),
                  args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
        setups = [('yard128-', '', GALLERY), ('clear128-', '&structures=0', SHOTS)] if yard else [('sky127-', '', GALLERY), ('skyold-', '&deck=classic', SHOTS)]
        for name, option, times in setups:
            page = browser.new_page(viewport={'width':1600,'height':900})
            page.set_default_timeout(90000)
            errors = []
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto(Path('motion.html').resolve().as_uri()+'?test=1&course=skyway&entry=classic&formation=classic'+option)
            page.evaluate("()=>{let q=document.querySelector('#quality');q.value='hi';q.onchange();meridian.pilot.enter()}")
            for n in times:
                uri = page.evaluate("""t=>{pilotTake(t,'mission'); return document.getElementById('view').toDataURL('image/jpeg',.975)}""",float(n))
                if yard:
                    check=page.evaluate("meridian.pilot.info().mission")
                    assert bool(check['structures']) == (not option)
                (out/(name+n+'.jpg')).write_bytes(base64.b64decode(uri.split(',')[1]))
                print(name,n,flush=True)
            assert not errors, errors
            page.close()
        browser.close()

def gallery():
    dest = Path('media/skyway-1280' if yard else 'media/skyway-1270')
    prefix = 'yard128-' if yard else 'sky127-'
    dest.mkdir(exist_ok=True)
    for i,n in enumerate(GALLERY):
        subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(out/(prefix+n+'.jpg')),
                        '-vf','scale=640:360:flags=lanczos,setsar=1','-pix_fmt','yuv420p','-q:v','90',
                        '-threads','2',str(dest/f'{i:03}.webp')],check=True)
if __name__ == '__main__':
    if not os.getenv('GALLERY_ONLY'):
        grab()
    gallery()
