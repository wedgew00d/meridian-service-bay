"""Standalone, WebGL-free wipe viewer, assembled from the reel's unmodified frames."""
from pathlib import Path
import sys,base64,json
base=Path('../capture080')
out=Path(sys.argv[1] if len(sys.argv)>1 else '../Meridian-v080-Compare.html')
def still(n,tag):
    return 'data:image/jpeg;base64,'+base64.b64encode((base/f'{n}-{tag}.jpg').read_bytes()).decode()
cuts=[
 (0,'正面デッキ','天窓の明るい筋と、両足の下の影を見比べる。'),
 (28,'水膜','乾いた鋼板と水のたまりで、脚の映り込みがどう変わるか。'),
 (29,'誘導ライン','擦り切れた塗装と、継ぎ目をまたぐ誘導灯の反射。'),
 (30,'排水溝','グリル周辺の細い擦過痕と、光を拾う縁。'),
 (31,'ロッド','鏡面に近いロッドと黒いスリーブで反射の幅を比較。')]
data=[[str(n+1).zfill(2),name,note,still(n,'prev'),still(n,'now')]+([still(n,'dry'),still(n,'wet')] if n in (28,29,30) else []) for n,name,note in cuts]
out.write_text('''<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>MERIDIAN　映像比較　v0.8.0</title>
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
.switch #change{margin-right:5px;color:#ffcf96;border-radius:4px;border-color:#8f7353}
.switch{flex-shrink:0}
@media(max-width:675px){.switch button{padding:0 3px;min-width:0;font-size:11px}.switch #change{flex:1.25}}
@media(max-height:510px) and (orientation:landscape){footer .switch{width:100%;max-width:440px}.switch button{flex:1}}
</style>
<main><header><div><h1>MERIDIAN</h1><small>ORBITAL SERVICE BAY　 /　 PBR　 /　 960 × 540</small></div><em>FRAME COMPARISON　 07 → 08</em></header>
<figure aria-label="左右をドラッグして比較" tabindex="0" role="slider" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50">
<img id="now" alt="v0.8.0"><img id="prev" alt="v0.7.0"><b id="oldTag">v0.7.0</b><b id="newTag">v0.8.0</b><div id="bar"></div></figure>
<nav aria-label="視点"></nav><footer><p aria-live="polite"></p><div class="switch"><button id="change" title="床を乾燥0%・濡れ175%で比較">乾湿を比較</button><button data-x="100">v0.7.0</button><button data-x="50">左右比較</button><button data-x="0">v0.8.0</button></div></footer></main>
<script>
const cuts='''+json.dumps(data,ensure_ascii=False)+''';
const $=s=>document.querySelector(s),fig=$('figure'),menu=$('nav'),modes=[...document.querySelectorAll('[data-x]')];
let x=50,index=0,film=false;
$('#change').onclick=()=>{
 film=!film;
 if(film&&!cuts[index][5])index=1;
 show(index);split(50)
};
function split(f){
 x=Math.max(0,Math.min(100,f));fig.style.setProperty('--x',x+'%');fig.setAttribute('aria-valuenow',Math.round(x));
 $('#oldTag').hidden=x<18;$('#newTag').hidden=x>82;$('#bar').hidden=x>=100||x<=0;
 modes.forEach(el=>el.setAttribute('aria-pressed',x===+el.dataset.x))
}
function show(n){
 index=(n+cuts.length)%cuts.length;
 const [id,name,note,prev,now,dry,wet]=cuts[index];
 if(!dry)film=false;
 $('#prev').src=film?dry:prev;$('#now').src=film?wet:now;
 $('#change').textContent=film?'新旧を比較':'乾湿を比較';
 $('#change').title=film?'v0.7.0・v0.8.0 の比較に戻る':'乾燥0%・濡れ175%を比較（視点29〜31）';
 $('#oldTag').textContent=$('#prev').alt=modes[0].textContent=film?'乾燥 0%':'v0.7.0';
 $('#newTag').textContent=$('#now').alt=modes[2].textContent=film?'濡れ 175%':'v0.8.0';
 $('p').textContent=film?'v0.8.0 の乾湿比較。視点29〜31で光の広がりを確認。':note;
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
