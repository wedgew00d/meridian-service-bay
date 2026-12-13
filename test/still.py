"""Render the reference pose with the standalone WebGL renderer at native 2560 × 1440."""
import os, sys, base64
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path(sys.argv[1] if len(sys.argv)>1 else '../Meridian-v050.png')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 page=b.new_page(viewport={'width':2560,'height':1440})
 page.set_default_timeout(180000)
 errors=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 page.goto(Path(os.getenv('APP','index.html')).resolve().as_uri()+'?test=1')
 data=page.evaluate('snap(0,0);document.getElementById("view").toDataURL("image/png")')
 assert not errors,errors
 out.write_bytes(base64.b64decode(data.split(',')[1]))
 print(out, out.stat().st_size)
 b.close()
