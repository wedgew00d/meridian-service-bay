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
    load('index.html')
    assert page.evaluate('meridian.version')=='1.10.4'
    result=page.evaluate("""()=>{
      const a={weld:0,scan:0,purge:0,contact:0,joints:0,palm:0,head:0,travel:0,largest:0};
      let prev;
      for(let i=0;i<=720;i++){
        const s=sampleService(i/20),r=rigTest();
        if(!r.fixed||r.assembled!==r.whole)throw Error('link partition or ground contact');
        a.joints=Math.max(a.joints,r.error);
        if(s.arc>0){a.weld++;a.contact=Math.max(a.contact,Math.abs(s.east.gap-.016))}
        if(s.scan>0){a.scan++;a.contact=Math.max(a.contact,Math.abs(s.west.gap-.83))}
        if(s.vent>0)a.purge++;
        const len=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
        a.palm=Math.max(a.palm,len(s.palm,[3.967,5.77,.548]));
        a.head=Math.max(a.head,len(s.head,[0,10.763,.147]));
        if(prev){
          const dx=Math.max(len(prev[0],s.east.tip),len(prev[1],s.west.tip));
          a.largest=Math.max(a.largest,dx);a.travel+=dx;
        }
        prev=[s.east.tip,s.west.tip];
        if(!Number.isFinite(a.travel+a.contact)||s.arc*s.scan>0)throw Error('sample '+i);
      }
      return a;
    }""")
    print('721 samples',result,flush=True)
    assert result['joints']<1.e-6 and result['largest']<.5
    assert result['palm']>.34 and result['head']>.05 and result['contact']<1.e-6
    assert min(result[k] for k in ['weld','scan','purge'])>100
    for n in range(32,36):
        page.keyboard.press('Shift+p')
        assert state()['view']==n
    assert page.evaluate('sampleService(0).arc>0 && sampleService(8.33).scan>0 && sampleService(3.5).vent>0')
    page.evaluate("meridian.assembly('old')")
    assert page.evaluate("!sampleService(0).live && !sampleService(0).arc")
    page.evaluate("meridian.assembly('full');meridian.equipment(3)")
    assert page.evaluate("sampleService(0).live && !sampleService(0).arc")
    page.evaluate("meridian.equipment(7);meridian.setChannel('servo',0)")
    assert page.evaluate("!sampleService(0).live && sampleService(0).arc>0")
    page.evaluate("meridian.setChannel('servo',1)")
    page.keyboard.press('Shift+o')
    assert not page.evaluate('sampleService(0).active')
    page.keyboard.press('Shift+o')
    page.keyboard.press('m')
    page.wait_for_function("document.querySelector('#sound').getAttribute('aria-pressed')==='true'")
    page.keyboard.press('m')
    phone=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    phone.on('pageerror',lambda e:errors.append(str(e)))
    phone.goto(Path('index.html').resolve().as_uri()+'?test=1')
    phone.tap('#settings')
    for w,h in [(390,844),(360,740),(640,360),(844,390),(1280,720)]:
        phone.set_viewport_size({'width':w,'height':h})
        assert phone.evaluate("()=>{let e=document.querySelector('#help');return e.scrollWidth<=e.clientWidth+1 && e.getBoundingClientRect().right<=innerWidth}")
    phone.set_viewport_size({'width':390,'height':844})
    phone.tap('#opsSpeed')
    assert phone.get_attribute('#opsSpeed','aria-pressed')=='true'
    phone.tap('#opsTime',position={'x':72,'y':7})
    assert phone.evaluate('meridian.stats().paused')
    phone.tap('#opsPause')
    assert not phone.evaluate('meridian.stats().paused')
    phone.tap('[data-op="3"]')
    assert phone.evaluate("meridian.stats().view===35 && sampleService(meridian.stats().clock).scan>0")
    phone.close()
    assert not errors,errors
    print('PASS input, audio gesture, variants, mobile timeline and layout',flush=True)
    if os.environ.get('FAST'):browser.close();quit()
    if os.getenv('PREVIOUS'):
        load(os.environ['PREVIOUS'])
        prev=frame('snap(0,0)')
    load('index.html')
    legacy=frame('meridian.setStudy("volumeOn",0);meridian.setStudy("inkOn",0);meridian.service(false);snap(0,0)')
    if os.getenv('PREVIOUS'):
        print('v080 baseline MAE',difference(legacy,prev),flush=True)
        assert difference(legacy,prev)<.01
    current=frame('meridian.service(true);snap(0,0)')
    assert difference(legacy,current)>.5
    save=state()
    left,right=both("document.querySelector('#opsCompare').click()")
    print('A/B',difference(legacy,left),difference(current,right),flush=True)
    assert difference(legacy,left)<.001 and difference(current,right)<.001
    page.keyboard.press('Escape')
    assert state()==save
    for i,t,channel in [(32,.25,'arcGain'),(33,3.5,'purgeGain'),(34,6.42,'servo'),(35,8.33,'toolsOn')]:
        cmd=f'meridian.select({i});draw({t},0)'
        full=frame(cmd)
        muted=frame(f"meridian.setChannel('{channel}',0);"+cmd)
        print(i+1,channel,'MAE',difference(full,muted),flush=True)
        assert difference(full,muted)>.02
        page.evaluate(f"meridian.setChannel('{channel}',1);sampleService(12.98)")
        assert difference(frame(cmd),full)<.001
    assert not errors,errors
    print('PASS v0.9 replay, isolates and split',flush=True)
    browser.close()
