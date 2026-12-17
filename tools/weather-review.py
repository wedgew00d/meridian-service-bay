"""Build a script-optional comparison at five fixed instants in the mission."""
import base64,sys
from pathlib import Path
media=Path('media/ocean-1330')
def uri(file):
 return 'data:image/webp;base64,'+base64.b64encode((media/file).read_bytes()).decode('ascii')
light=[
 ('clear','晴天','10:40','#85ebff','<circle cx="12" cy="12" r="5"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.6 1.6M20 20l-1.6-1.6M20 4l-1.6 1.6M4 20l1.6-1.6"/>'),
 ('sunset','夕焼け','17:52','#ffbc7c','<path d="M1 15h22M5 19h14M6 15a6 6 0 0 1 12 0M12 3v2M4 7l2 2m14-2-2 2"/>'),
 ('night','夜','22:16','#b2b7ff','<path d="M20.8 14a9 9 0 1 1-11-11A9 9 0 0 0 20.8 14Z"/><path d="M17 2v6m-3-3h6"/>'),
 ('rain','雨','15:08','#85d3c6','<path d="M6 14H5a4 4 0 0 1-.4-8 6 6 0 0 1 11.2.6 4 4 0 0 1 2.6 7.7H17M9 13l-3 7m8-7-4 9m7-5-2 4"/>'),
 ('grid','一覧','2 × 2','#c4fcef','<path d="M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z"/>')]
scenes=[('wake','滑走','左右の航跡と、波の上に伸びる光の筋を比較。'),('climb','上昇','海を離れる瞬間の装甲の縁と、後方に残る飛沫。'),('port','出撃前','白いアーチの港と沖の島々。雨のときは雲の下に降る雨脚に注目。'),('sortie','海上戦','作戦 03、敵編隊との交差。海を背景にした機体と発光の見え方。'),('titan','大型機','作戦 04、超大型機 ORRERY と対峙。主環と水面の照り返しを比較。')]
head="""<!doctype html><html lang="ja"><meta charset="utf-8"><title>MERIDIAN　v1.33.0　海上の光と天候</title>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<style>
*{box-sizing:border-box}html{color-scheme:dark;background:#030b14;color:#e1f0fa;font:14px/1.45 system-ui,sans-serif}
body{margin:0;min-height:100svh;display:grid;place-items:center;padding:14px max(14px,env(safe-area-inset-left),env(safe-area-inset-right));background:radial-gradient(ellipse at 68% 0,#15355477,transparent 69%)}
main{--accent:#ffbc7c;width:min(100%,1350px,max(580px,(100svh - 222px)*1.777));position:relative}
header,header div,.shots,.bands,footer,.bands label,.brand{display:flex;align-items:center}
header,footer{justify-content:space-between;gap:6px}
.brand{gap:12px}header{margin:0 0 13px}
h1{font:800 clamp(17px,2vw,24px)/1.15 system-ui,sans-serif;letter-spacing:-.035em;margin:5px 0 0;color:#f5fafc}
h1 span{font-size:.58em;letter-spacing:.1em;font-weight:500;color:var(--accent);padding-left:14px;white-space:nowrap}
b,time,small,footer span{font:600 11px/1.2 ui-monospace,monospace;letter-spacing:.08em}
b{letter-spacing:.19em}b i{display:inline-block;width:18px;margin-right:6px;transform:skewX(-22deg);height:11px;background:repeating-linear-gradient(90deg,var(--accent) 0 19%,transparent 19% 37%)}
small{color:#8facbf;font-size:10px}
.shots,.bands{display:grid;gap:5px}
.shots{grid-template-columns:repeat(5,minmax(72px,1fr))}
.bands{grid-template-columns:repeat(5,minmax(0,1fr));margin:10px 0 0}
input{position:absolute;pointer-events:none;opacity:0;inset:0 auto auto 0;width:1px;height:1px}
label{cursor:pointer;user-select:none;touch-action:manipulation;background:#0f2031;color:#aec6d7;font-weight:600;text-align:center;white-space:nowrap}
.shots label{padding:10px 8px;font-size:13px;border-bottom:2px solid #1d3c52}
.bands label{gap:9px;justify-content:center;padding:14px 3px;font-size:15px;border:1px solid #254054}
label svg{width:23px;height:23px;fill:none;stroke:var(--tone);stroke-linecap:round;stroke-width:1.7}
time{color:#a6bcce;margin-left:4px}
label:hover{background:#1b394e;color:white}
input:focus-visible+label{outline:2px solid #fff;outline-offset:2px}
.shots input:checked+label{background:#20384c;color:white;border-color:var(--accent)}
.bands input:checked+label{background:var(--tone);color:#03141f;border-color:var(--tone)}
.bands input:checked+label :is(svg,time){color:#163449;stroke:#163449}
.panels{position:relative;aspect-ratio:16/9;isolation:isolate;background:#0e1c2c}
section{display:none;width:100%;height:100%;grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr;gap:2px}
figure{margin:0;position:relative;min-width:0;min-height:0;display:none}
img{width:100%;height:100%;display:block;object-fit:contain}
figcaption{display:none;position:absolute;top:5%;left:3%;padding:5px 10px;background:#041725bf;border-left:3px solid var(--tone);color:white;font-weight:650;font-size:clamp(10px,1.24vw,14px)}
main:has(#grid:checked) section figure{display:block}
main:has(#grid:checked) figure figcaption{display:block}
main:not(:has(#grid:checked)) figure{grid-area:1/1/3/3}
main.quick .panels figure{display:none!important}
main.quick .panels figure.clear{display:block!important;grid-area:1/1/3/3}
footer{font-size:12px;color:#aec8da;margin-top:9px;min-height:2.2em}
footer span{font-size:10.5px;text-align:right;color:#89a9bb}
p{display:none;margin:0}
kbd{border:1px solid #44647b;border-radius:3px;padding:2px 4px;color:#d0e8ee}
@media(max-width:910px){
 .shots{grid-template-columns:repeat(5,minmax(0,1fr))}.bands label{gap:6px;font-size:14px}
 .bands time{display:none}.brand small,footer span{display:none}
}
@media(max-width:695px){
 header{display:block}.shots{margin:15px 0 0}.brand small{display:inline}
 .bands label{flex-direction:column;gap:5px;padding:12px 1px 10px;font-size:12px}.bands time{display:block;margin:0;font-size:10px}
 .bands{gap:3px;margin-top:6px}.shots label{font-size:12px;padding:9px 1px}
 h1{font-size:22px}h1 span{padding-left:9px}.brand small{font-size:9px}
 footer{font-size:12px;line-height:1.7;min-height:3.5em}
 figcaption{padding:2px 4px;border-left-width:2px}.brand{gap:8px}
}
@media(orientation:landscape) and (max-height:540px){
 body{padding:4px max(6px,env(safe-area-inset-left),env(safe-area-inset-right))}
 main{width:min(calc((100svh - 52px)*1.777 + 112px),100%);padding-right:112px}
 header{display:block;margin:0 0 4px}
 header>div,footer,.bands time{display:none}.shots{margin:0}.shots label{font-size:11px;padding:7px 0}
 .bands{position:absolute;inset:0 0 0 auto;grid-template-columns:1fr;margin:0;width:104px;gap:4px;align-items:stretch}
 .bands label{font-size:12px;flex-direction:row;padding:0;gap:7px}
 .bands svg{width:19px;height:19px}
}
"""
for name,*_ in scenes:head+=f'main:has(#{name}:checked) .{name}-frame{{display:grid}}main:has(#{name}:checked) p.{name}{{display:block}}\n'
for band,_,_,tone,_ in light:
 head+=f'main:has(#{band}:checked){{--accent:{tone}}}'+'\n'
 if band!='grid':head+=f'main:has(#{band}:checked) figure.{band}{{display:block}}\n'
head+='''</style><noscript><style>footer span{display:none}</style></noscript>
<main>
<header><div style="flex-direction:column;align-items:flex-start"><div class="brand"><b><i></i>MERIDIAN</b><small>v1.33.0</small></div><h1>OCEAN FRONT<span>海上の光と天候</span></h1></div>
<nav class="shots" aria-label="場面を選択">'''
for key,label,_ in scenes:
 head+=f'<input id="{key}" name="shot" type="radio" {"checked" if key=="wake" else ""}><label for="{key}">{label}</label>'
head+='</nav></header><div class="panels">'
for key,label,_ in scenes:
 head+=f'<section class="{key}-frame" aria-label="{label}">'
 for band,title,clock,tone,icon in light[:-1]:
  head+=f'<figure class="{band}"><img src="{uri(key+"-"+band+".webp")}" alt="{title}・{label}"><figcaption style="--tone:{tone}">{title}</figcaption></figure>'
 head+='</section>'
head+='</div><nav class="bands" aria-label="天候を選択">'
for name,title,clock,tone,icon in light:
 head+=f'<input name="light" type="radio" id="{name}" {"checked" if name=="sunset" else ""}><label for="{name}" style="--tone:{tone}"><svg aria-hidden="true" viewBox="0 0 24 24">{icon}</svg>{title}<time>{clock}</time></label>'
head+='</nav><footer>'
for key,label,note in scenes:head+=f'<p class="{key}">{note}</p>'
head+="""
<span><kbd>←</kbd> <kbd>→</kbd> 天候　 <kbd>↑</kbd> <kbd>↓</kbd> 場面　 <kbd>Space</kbd> 晴天</span></footer></main>
<script>
const m=document.querySelector('main');
addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey)return;
 if(e.code==='Space'){e.preventDefault();m.classList.add('quick');return}
 if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
 e.preventDefault();
 const n=e.key==='ArrowLeft'||e.key==='ArrowRight'?'light':'shot';
 const a=[...document.querySelectorAll('[name='+n+']')];
 const k=e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1;
 a[(a.findIndex(j=>j.checked)+k+a.length)%a.length].checked=true;
});
addEventListener('keyup',e=>{if(e.code==='Space')m.classList.remove('quick')});
addEventListener('blur',()=>m.classList.remove('quick'));
</script></html>"""
Path(sys.argv[1] if len(sys.argv)>1 else 'Meridian-Compare-v1330.html').write_text(head,encoding='utf-8')
