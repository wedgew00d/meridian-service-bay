"""Build the standalone, pixel-aligned surface comparison. No remote resources."""
from pathlib import Path as P
import base64,sys
folder=P('media/ocean-1320')
scenes=[
 (25,'滑走','左右の噴射が水面を押し、二筋の白波が手前まで伸びる。'),
 (38,'旋回','前進から左へ。旋回前の波が残り、外側に水が逃げる。'),
 (55,'離水','離水した地点で、押し下げられていた水面が盛り上がる。'),
 (76,'空中ステップ','機体が海面を離れても、航跡は水の流れに沿って崩れていく。'),
 (93,'着水','空中で右へ切り返して着水。最初に触れた場所で水しぶきが広がる。'),
 (130,'急加速','噴射した跡を残しながら、残っていた白波を横切る。'),
 (157,'横ステップ','横滑りの急加速で生じたしぶきが機体を追いかけて落ちる。'),
 (222,'海上戦','作戦 03。敵編隊の動きと自機の足元を同じ視点で確認する。')]
def uri(side,n):
 return 'data:image/webp;base64,'+base64.b64encode((folder/f'{side}{n:03d}.webp').read_bytes()).decode('ascii')
header="""<!doctype html><html lang="ja"><head><meta charset="utf-8">
<title>MERIDIAN　v1.32.0　海面の応答</title>
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<style>
*{box-sizing:border-box}html{color-scheme:dark;background:#060f19;color:#f1f8fc;font-family:system-ui,sans-serif}
body{margin:0;min-height:100svh;display:grid;place-items:center;background:radial-gradient(ellipse at 31% 0,#13395088,transparent 70%);padding:12px max(12px,env(safe-area-inset-left),env(safe-area-inset-right))}
main{--line:31%;width:min(100%,1280px,max(620px,(100svh - 306px)*1.7778));position:relative}
header,footer,.modes,figcaption,.name{display:flex;align-items:center}
header,footer,.modes,figcaption{justify-content:space-between;gap:10px}
header{margin-bottom:16px}
.name{gap:13px;font:bold 13px/1 monospace;letter-spacing:.25em}
.name i{display:block;width:18px;height:16px;background:repeating-linear-gradient(90deg,#8bfbff 0 20%,transparent 20% 39%);transform:skewX(-24deg)}
h1{font-size:clamp(17px,2.3vw,28px);letter-spacing:-.02em;margin:7px 0 0}
h1 em{font-style:normal;font-weight:400;font-size:.60em;margin-left:16px;color:#c9dfef}
span,b,time,footer,small,.keyboard{font-family:ui-monospace,monospace}
.meta{text-align:right;letter-spacing:.15em;font-size:11px;color:#81c7db}
.meta b{color:white;display:block;font-size:13px;margin-bottom:5px}
.modes{justify-content:flex-start;gap:4px;margin:0 0 8px}
input[type=radio]{position:absolute;width:1px;height:1px;opacity:0}
label{cursor:pointer;touch-action:manipulation;font-weight:600;user-select:none}
.modes label{font-size:13px;letter-spacing:.035em;color:#a7c3d7;padding:9px 18px;background:#112739;border:1px solid #264255}
label:hover,.modes label:hover{color:white;background:#20546c}
input:focus-visible+label{outline:2px solid #fff;outline-offset:2px}
input:checked+label{background:#8ff6ff;color:#052032;border-color:#8ff6ff}
.keyboard{font-size:11px;color:#9ebdce;margin-left:auto}
.k{font-size:11px;color:#cbf5ff;border:1px solid #40687c;border-bottom-width:2px;border-radius:3px;padding:2px 5px}
.frames{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:4px}
.frames label{background:#112538;color:#d3e4ef;font-size:clamp(11px,1.05vw,14px);padding:10px 9px;display:flex;flex-direction:column;gap:6px;border-bottom:2px solid #2d465e}
label small{font-size:10px;letter-spacing:.09em;opacity:.69}
figure{display:none;margin:0;grid-area:1/1/2/-1;position:relative;overflow:hidden}
input:checked+label+figure{display:block}
.frame{position:relative;aspect-ratio:16/9;background:#05101b;isolation:isolate}
img{position:absolute;inset:0;display:block;width:100%;height:100%;object-fit:contain;pointer-events:none}
.before{visibility:hidden}
main:has(#old:checked) .before,main:has(#both:checked) .before,main.compare .before{visibility:visible}
main:has(#both:checked) .before{clip-path:inset(0 calc(100% - var(--line)) 0 0)}
main.compare .before{clip-path:none!important}
.tag{position:absolute;top:12px;background:#021728d9;padding:6px 10px;font-size:11px;font-weight:600;letter-spacing:.06em;display:none;pointer-events:none}
.a{left:12px;color:#ffe1a5}.b{right:12px;color:#87ffff}
main:has(#both:checked) .tag,main:has(#new:checked) .b,main:has(#old:checked) .a,main.compare .a{display:inline-block}
main.compare .b,main.compare .scrub,main.compare .bar{display:none!important}
.bar{position:absolute;pointer-events:none;top:0;bottom:0;left:var(--line);width:2px;background:#f6ffffed;box-shadow:0 0 9px #05283a;display:none}
.bar:after{content:"◀　▶";display:grid;place-content:center;position:absolute;top:52%;left:50%;font-size:10px;white-space:nowrap;transform:translate(-50%,-50%);color:white;width:40px;height:40px;border-radius:50%;background:#032134d9;border:2px solid white}
.scrub{display:none;appearance:none;margin:0;position:absolute;inset:0;width:100%;height:100%;cursor:ew-resize;touch-action:pan-y;background:none;opacity:0}
.scrub::-webkit-slider-thumb{appearance:none;width:1px;height:100%}
main:has(#both:checked) :is(.scrub,.bar){display:block}
.scrub:focus-visible+.bar{width:4px;background:cyan}
figcaption{min-height:57px;font-size:clamp(12px,1.2vw,15px);justify-content:flex-start;gap:14px;padding:9px 0 10px;line-height:1.6}
figcaption b{font-size:11px;color:#92eaf9;white-space:nowrap;letter-spacing:.08em}
footer{margin-top:13px;font-size:11px;line-height:1.45;letter-spacing:.055em;color:#94b3c5}
@media(min-width:841px) and (min-height:541px) and (max-height:840px){
 main{width:min(100%,1280px,max(545px,(100svh - 234px)*1.7778))}
 .frames label{font-size:12px;letter-spacing:-.02em;padding:7px 4px;gap:3px}
 header{margin-bottom:8px}h1{font-size:22px;margin-top:4px}
 figcaption{min-height:40px;padding:6px 0;font-size:13px}
 footer{display:none}
}
@media(max-width:840px){.frames{grid-template-columns:repeat(4,1fr)}.frames label{gap:5px;flex-direction:row;align-items:center;min-height:39px;padding:6px 5px}.keyboard,footer span{display:none}.modes label{flex:1;text-align:center;padding:8px 3px}figcaption{gap:8px}.meta{font-size:9px;letter-spacing:.03em}}
@media(max-width:530px){.frames label{flex-direction:column;justify-content:center;gap:3px;letter-spacing:-.04em}.frames label:nth-of-type(4){font-size:10px}.tag{top:7px;padding:4px 6px;font-size:10px}.a{left:7px}.b{right:7px}figcaption{font-size:11.5px;min-height:78px}.meta small{display:none}h1 em{margin-left:8px}footer{font-size:10px}.meta b{font-size:11px}}
@media(orientation:landscape) and (max-height:540px){
 body{padding:3px 8px}main{width:100%;padding-right:118px}
 header,.keyboard,footer,figcaption{display:none}.modes{position:absolute;right:0;top:0;width:110px;flex-direction:column}
 .modes label{width:100%;padding:7px;font-size:11px}
 .frames{display:flex;flex-wrap:wrap;justify-content:center;gap:2px}
 figure{order:-1;width:100%}.frame{margin:auto;max-height:calc(100svh - 50px);width:min(100%,calc((100svh - 50px)*1.7778))}
 .frames label{padding:4px 1px;font-size:10px;flex:1;min-height:38px;justify-content:center;text-align:center;line-height:1.2}.frames label small{display:none}
}
</style><noscript><style>
.keyboard,footer,main:has(#both:checked) .scrub,.bar:after{display:none}
main{--line:50%}
</style></noscript></head><body><main>
<header><div><div class="name"><i></i>MERIDIAN</div><h1>OCEAN FRONT<em>海面の応答</em></h1></div>
<span class="meta"><b>v1.32.0</b><small>AT–12 S　 /　 PACIFIC</small></span></header>
<div class="modes" role="group" aria-label="表示方法">
<input name="layer" type="radio" id="old"><label for="old">従来</label>
<input name="layer" type="radio" id="both"><label for="both">左右比較</label>
<input name="layer" type="radio" id="new" checked><label for="new">流体</label>
<span class="keyboard"><span class="k">←</span> <span class="k">→</span> カット移動　 <span class="k">Space</span> 押している間だけ従来</span>
</div>
<section class="frames" aria-label="画面を選択">"""
for i,(frame,title,note) in enumerate(scenes,1):
 check=' checked' if i==1 else ''
 header+=f'''<input type="radio" name="cut" id="f{i}"{check}><label for="f{i}"><small>{i:02d}</small>{title}</label>
<figure><div class="frame"><img class="after" src="{uri("new",frame)}" alt="流体・{title}"><img class="before" src="{uri("old",frame)}" alt="従来・{title}">
<span class="tag a">従来</span><span class="tag b">流体</span><input class="scrub" type="range" min="0" max="100" value="31" aria-label="左右の境界"><i class="bar"></i>
</div><figcaption><b>{i:02d} / 08</b>{note}</figcaption></figure>'''
header+='''</section>
<footer>左右比較では境界をドラッグできます。<span>同一入力・同一フレーム　／　ゲーム内描画</span></footer>
</main>
<script>
const app=document.querySelector('main'),sliders=[...document.querySelectorAll('.scrub')],cuts=[...document.querySelectorAll('[name=cut]')];
for(const s of sliders)s.oninput=()=>{app.style.setProperty('--line',s.value+'%');for(const other of sliders)other.value=s.value};
addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.code==='Space'){e.preventDefault();app.classList.add('compare')}
 if(e.target.className==='scrub')return;
 if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
 e.preventDefault();cuts[(cuts.findIndex(c=>c.checked)+(e.key==='ArrowLeft'?-1:1)+cuts.length)%cuts.length].checked=true;
});
addEventListener('keyup',e=>{if(e.code==='Space')app.classList.remove('compare')});
addEventListener('blur',()=>app.classList.remove('compare'));
</script></body></html>'''
P(sys.argv[1] if len(sys.argv)>1 else 'Meridian-Compare-v1320.html').write_text(header,encoding='utf8')
