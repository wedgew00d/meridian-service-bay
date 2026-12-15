"""Optional local glTF round trip. Keep the exporter out of the standalone client."""
import os, base64, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

def export(html):
    with tempfile.TemporaryDirectory() as folder, sync_playwright() as pw:
        launch=Path(folder)/'inspect.html'
        launch.write_text(html,encoding='utf-8')
        b=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),
            args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
        tab=b.new_page(viewport={'width':400,'height':225})
        tab.set_default_timeout(180000)
        tab.on('pageerror',lambda e:print(e,flush=True))
        tab.goto(launch.as_uri()+'?test=1')
        info=tab.evaluate('exportFlight()')
        data=bytearray()
        for i in range(0,info['bytes'],524288):
            data+=base64.b64decode(tab.evaluate("""start=>{
             let s='';const arr=window.glbBytes.subarray(start,start+524288);
             for(let j=0;j<arr.length;j+=8192)s+=String.fromCharCode(...arr.subarray(j,j+8192));
             return btoa(s)
            }""",i))
        assert data[:4]==b'glTF' and len(data)==int.from_bytes(data[8:12],'little')==info['bytes']
        out=Path('model/Meridian-AT12-v1170.glb')
        out.parent.mkdir(exist_ok=True)
        out.write_bytes(data)
        print(out,info,flush=True)
        b.close()
