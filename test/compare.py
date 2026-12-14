"""Standalone, WebGL-free wipe viewer, assembled from the reel's unmodified frames."""
from pathlib import Path
import sys,base64,json
base=Path('../capture0100')
out=Path(sys.argv[1] if len(sys.argv)>1 else '../Meridian-v0100-Compare.html')
def still(n,tag):
    return 'data:image/jpeg;base64,'+base64.b64encode((base/f'{n}-{tag}.jpg').read_bytes()).decode()
cuts=[
 (0,'格納庫','CEL　白い装甲と関節の明暗、床の3つの噴出口を見比べる。'),
 (36,'輪郭','CEL　肩から頭部にかけての輪郭と、重なった装甲の境界。'),
 (7,'反射帯','HYBRID　白い胸板の影と、金属部を横切る細いハイライト。'),
 (38,'送風試験','PBR　右は風を当てて1.4秒後。脚の間の蒸気が横に巻き込まれる。'),
 (39,'逆光','PBR　床の暖色が青白い蒸気に溶け、渦の内側に影が落ちる。')]
data=[[str(n+1).zfill(2),name,note,still(n,'prev'),still(n,'now')] for n,name,note in cuts]
out.write_text('''<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>MERIDIAN　セル画と流体煙の比較　v0.10.0</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#0a1016;color:#e7eef4;font:14px/1.5 system-ui,sans-serif;min-height:100svh;display:grid;align-content:center}
main{width:min(1100px,96vw,calc((100svh - 228px)*16/9));min-width:min(96vw,680px);margin:14px auto}
header,footer,.switch{display:flex;align-items:center;justify-content:space-between;gap:12px}
header{margin:4px 0 13px}h1{font:700 clamp(15px,2vw,22px) Arial;letter-spacing:.23em;margin:0}small,b,em{font:12px/1.4 monospace;letter-spacing:.07em;font-style:normal}
small{color:#94b4cb}em{color:#ffc482}header small{display:block;margin-top:3px}
figure{position:relative;aspect-ratio:16/9;overflow:hidden;margin:0;touch-action:pan-y;cursor:ew-resize;user-select:none;background:#131e28;--x:50%}
img{width:100%;height:100%;position:absolute;inset:0;pointer-events:none}#prev{clip-path:inset(0 calc(100% - var(--x)) 0 0)}
#bar{position:absolute;left:var(--x);top:0;bottom:0;width:1px;background:#fff;box-shadow:0 0 4px #000}
#bar:after{content:'‹   ›';position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);font:700 18px/32px Arial;white-space:pre;text-align:center;width:32px;border:1px solid #fff9;border-radius:50%;background:#0b1825d9}
b{position:absolute;top:10px;left:10px;background:#06101bdd;color:#bcd7eb;padding:3px 9px}#newTag{left:auto;right:10px;color:#ffca8d}
nav{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin:11px 0}
button{background:#121e29;color:#c3d1df;border:1px solid #2c3c48;border-radius:4px;cursor:pointer;min-height:40px;font:600 13px system-ui;padding:6px 8px}
button small{margin-right:8px}button:hover{border-color:#7f96ab}button[aria-pressed=true],button[aria-pressed=true] small{color:#ffca8d;background:#30251e;border-color:#f2ac66}
.switch{gap:0}.switch button{min-width:64px;padding:0 12px;min-height:36px;border-radius:0}.switch button:first-child{border-radius:5px 0 0 5px}.switch button:last-child{border-radius:0 5px 5px 0}
footer{border-top:1px solid #344352;padding-top:10px}p{font-size:13px;color:#c2d1dd;margin:0}
@media(max-width:675px){header,footer{display:block}header>em{display:none}.switch{margin-top:12px}.switch button{flex:1}button{font-size:11px;padding:5px 0}button small{display:block;margin:0 auto 3px}nav{gap:3px}p{font-size:12px}header small{font-size:10px}b{font-size:10px;top:6px;left:6px}#newTag{right:6px}}
@media(max-height:510px) and (orientation:landscape){main{display:grid;grid-template-columns:1fr 88px;min-width:0;width:min(98vw,calc((100svh - 50px)*16/9 + 100px));gap:7px;margin:auto}header,footer p{display:none}nav{grid-template-columns:1fr;margin:0;gap:4px}button{min-height:18px;font-size:11px;padding:0}button small{display:none}footer{padding:0;grid-column:1/-1;border:0;justify-content:center}.switch{margin:0}.switch button{min-height:30px}}
</style>
<main><header><div><h1>MERIDIAN</h1><small>ORBITAL SERVICE BAY　 /　 CEL + FLOW　 /　 672 × 378</small></div><em>FRAME COMPARISON　 09 → 10</em></header>
<figure aria-label="左右をドラッグして比較" tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50">
<img id="now" alt="v0.10.0"><img id="prev" alt="v0.9.0"><b id="oldTag">v0.9.0</b><b id="newTag">v0.10.0</b><div id="bar"></div></figure>
<nav aria-label="視点"></nav><footer><p aria-live="polite"></p><div class="switch"><button data-x="100">v0.9.0</button><button data-x="50">左右比較</button><button data-x="0">v0.10.0</button></div></footer></main>
<script>
const cuts='''+json.dumps(data,ensure_ascii=False)+''';
const $=s=>document.querySelector(s),fig=$('figure'),menu=$('nav'),modes=[...document.querySelectorAll('[data-x]')];
let x=50,index=0;
function split(f){
 x=Math.max(0,Math.min(100,f));fig.style.setProperty('--x',x+'%');fig.setAttribute('aria-valuenow',Math.round(x));
 $('#oldTag').hidden=x<18;$('#newTag').hidden=x>82;$('#bar').hidden=x>=100||x<=0;
 modes.forEach(el=>el.setAttribute('aria-pressed',x===+el.dataset.x))
}
function show(n){
 index=(n+cuts.length)%cuts.length;
 const [id,name,note,prev,now]=cuts[index];
 $('#prev').src=prev;$('#now').src=now;$('p').textContent=note;
 [...menu.children].forEach((el,i)=>el.setAttribute('aria-pressed',index===i))
}
cuts.forEach(([id,name],i)=>{let b=document.createElement('button');b.innerHTML='<small>'+id+'</small>'+name;b.onclick=()=>show(i);menu.append(b)});
modes.forEach(b=>b.onclick=()=>split(+b.dataset.x));
function slide(e){const r=fig.getBoundingClientRect();split(100*(e.clientX-r.left)/r.width)}
fig.onpointerdown=e=>{fig.setPointerCapture(e.pointerId);slide(e)};
fig.onpointermove=e=>{if(fig.hasPointerCapture(e.pointerId))slide(e)};
addEventListener('keydown',e=>{
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();split(x+(e.key==='ArrowLeft'?-5:5))}
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();show(index+(e.key==='ArrowDown'?1:-1))}
 if('12345'.includes(e.key))show(+e.key-1);
});
show(0);split(50);
</script></html>''')
