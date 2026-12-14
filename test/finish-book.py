"""Compose the offline look comparison using the lossless test/final.py outputs."""
from pathlib import Path
import base64, subprocess, sys

images = Path('../plates')
out = Path(sys.argv[1]) if len(sys.argv)>1 else Path('../Meridian-v100-Compare.html')
items = [
 ('目標画', 'AAA 目標画', 'PBR', 'target', 'cover', '肩と頭のシルエット、足元の白い反射、窓の向こうの地球を見比べる。'),
 ('正面', 'v0.12.1', 'v1.0.0', 'front-old', 'front', '両側とも新しい正面カメラ。クレーンの位置と機体の後ろを通る光の差に注目。'),
 ('装甲', 'v0.12.1', 'v1.0.0', 'armor-old', 'armor', '肩の白い塗膜とオレンジの識別塗装。腹部では金属ロッドに映る光が変わる。'),
 ('甲板', 'v0.12.1', 'v1.0.0', 'floor-old', 'floor', '水膜のある部分と、細かな擦り傷で途切れる天窓の映り込み。'),
 ('地球', 'v0.12.1', 'v1.0.0', 'orbital-old', 'orbital', '窓の向こうに広がる雲と、地平線で薄く重なる大気の層。'),
 ('混合', 'PBR', 'HYBRID', 'front', 'hybrid', '装甲の光沢を残しながら、面ごとの明暗と輪郭を際立たせた仕上げ。'),
 ('セル', 'HYBRID', 'CEL', 'hybrid', 'cel', '白い装甲の影、輪郭線、駆動部の反射帯を比較。')
]
def uri(key):
 if key=='target': data=Path('ref/Meridian-01_Hangar.webp').read_bytes()
 else:
  data=subprocess.check_output(['ffmpeg','-nostdin','-loglevel','error','-i',str(images/(key+'.png')),
      '-frames:v','1','-quality','94','-compression_level','5','-threads','1','-c:v','libwebp','-f','webp','-'])
 return 'data:image/webp;base64,'+base64.b64encode(data).decode()
keys = sorted(set(k for row in items for k in row[3:5]))
def radio(group,key,label,selected):
 return f'<input type="radio" name="{group}" id="{key}"'+(' checked' if selected else '')+f'><label for="{key}">{label}</label>'
tabs=''.join(radio('shot',f's{i}',f'<i>0{i+1}</i>{t[0]}',i==0) for i,t in enumerate(items))
sides=''.join(radio('side',f'x{x}',label,x==50) for x,label in [(100,'左のみ'),(50,'左右比較'),(0,'右のみ')])
imgs=''.join(f'<img id="{k}" src="{uri(k)}" alt="{k}">' for k in keys)
css=''; labels=''
for i,(_,l,r,a,b,note) in enumerate(items):
 prefix=f'main:has(#s{i}:checked)'
 css+=f'{prefix} #{a}{{display:block;clip-path:inset(0 calc(100% - var(--pos)) 0 0);z-index:1}}'
 css+=f'{prefix} #{b},{prefix} .set{i}{{display:block}}'
 labels+=f'<figcaption class="set{i}"><b>{l}</b><b>{r}</b><span>{note}</span></figcaption>'
html="""<!doctype html>
<html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1,viewport-fit=cover">
<title>MERIDIAN　|　AT-12　仕上げ比較　1.0.0</title>
<style>
*{box-sizing:border-box}html{color-scheme:dark}
body{margin:0;background:#070e16;color:#eff4fa;font:14px system-ui,'Yu Gothic UI',sans-serif}
main{--pos:50%;max-width:min(1560px,calc((100svh - 204px)*16/9));min-width:min(100%,610px);margin:0 auto;padding:12px 16px}
header,nav,footer,section{display:flex;align-items:center;gap:8px}header,footer{justify-content:space-between}
header{height:46px}strong{font:700 19px Arial;letter-spacing:5px}
em,small,i{font:11px ui-monospace,monospace;letter-spacing:.09em;color:#b4c6d4}
em{color:#ffc476}nav{margin:8px 0 13px;gap:4px}
input{width:1px;height:1px;position:absolute;opacity:0}
label{background:#121f2a;padding:8px;border:1px solid #2d3c49;border-radius:4px;display:flex;gap:8px;align-items:center;justify-content:center;cursor:pointer;color:#c5d1db;font-weight:570;font-size:12px}
label:hover{background:#1b2e3b}label i{color:#7d95a8}
input:checked+label{background:#d5ebf2;color:#0c202f;border-color:#c4f2ff}input:checked+label i{color:#496170}
input:focus-visible+label,figure:focus-visible{outline:2px solid #ffc573;outline-offset:2px}
nav label{flex:1}
figure{margin:0 0 42px;position:relative;aspect-ratio:16/9;background:#101a24;touch-action:pan-y;cursor:ew-resize;user-select:none}
img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#070c11;display:none;pointer-events:none}
figcaption{display:none;position:absolute;inset:0;pointer-events:none}b{position:absolute;top:12px;z-index:2;background:#07111bcf;border:1px solid #ffffff2e;border-radius:3px;color:#ffe6bc;padding:6px 12px;font-size:12px}
b:first-child{left:12px}b+b{right:12px;color:#b7f5ff}
span{position:absolute;top:100%;padding:10px 0;color:#c9d4de;font-size:13px}
#divider{position:absolute;left:clamp(1px,var(--pos),100% - 1px);top:0;bottom:0;width:2px;transform:translateX(-50%);z-index:3;background:#fffd;box-shadow:0 0 7px #0008;pointer-events:none}
#divider:before{content:'‹  ›';white-space:pre;position:absolute;left:1px;top:50%;transform:translate(-50%,-50%);text-align:center;background:#edf6fd;color:#0b2331;font:bold 18px/32px Arial;width:32px;border-radius:50%;box-shadow:0 2px 8px #0006}
footer{border-top:1px solid #283945;padding-top:9px}footer label{min-width:74px}
main:has(#x0:checked){--pos:0%}main:has(#x100:checked){--pos:100%}
main:has(#x0:checked) #divider,main:has(#x100:checked) #divider,
main:has(#x0:checked) b:first-child,main:has(#x100:checked) b+b{display:none}
@media(max-width:760px){main{padding:9px}strong{font-size:15px;letter-spacing:3px}em{font-size:10px}nav i,small{display:none}label{padding:9px 3px;font-size:11px;gap:0}nav{gap:3px}nav label{white-space:nowrap}footer{justify-content:center}figure{margin-bottom:60px}b{top:6px;font-size:10px;padding:5px 8px}b:first-child{left:6px}b+b{right:6px}span{font-size:12px}}
@media(max-height:530px) and (orientation:landscape){main{padding:4px 10px;max-width:100%;min-width:0}header,small,span{display:none}nav{margin:2px auto 5px;max-width:700px}label{padding:5px 2px}figure{width:min(100%,calc((100svh - 87px)*16/9));margin:0 auto 6px}footer{justify-content:center;padding:0;border:0}}
@RULES@
</style>
<main>
<header><strong>MERIDIAN</strong><em>AT-12　 /　 1.0.0</em></header>
<nav aria-label="見比べる箇所">@TABS@</nav>
<figure tabindex="0" aria-label="左右の境界。ドラッグか左右キーで移動" role="slider" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50">@IMAGES@@LABELS@<div id="divider"></div></figure>
<footer><small>境界をドラッグ　／　← → で移動</small><section aria-label="表示範囲">@SIDES@</section></footer>
</main>
<script>
const main=document.querySelector('main'),plate=document.querySelector('figure');
function set(x){
 x=Math.round(Math.min(100,Math.max(0,x)));
 document.getElementById(x===0?'x0':x===100?'x100':'x50').checked=true;
 main.style.setProperty('--pos',x+'%');
 plate.setAttribute('aria-valuenow',x);
}
function move(e){let rect=plate.getBoundingClientRect();set(100*(e.clientX-rect.left)/rect.width)}
plate.onpointerdown=e=>{plate.setPointerCapture(e.pointerId);move(e)};
plate.onpointermove=e=>{if(plate.hasPointerCapture(e.pointerId))move(e)};
plate.onkeydown=e=>{
 const x=+plate.getAttribute('aria-valuenow');
 const values={ArrowLeft:x-2,ArrowRight:x+2,Home:0,End:100};
 if(e.key in values){e.preventDefault();set(values[e.key])}
};
document.querySelectorAll('label').forEach(el=>el.onclick=()=>set(el.htmlFor[0]==='s'?50:+el.htmlFor.slice(1)));
main.onchange=e=>{if(e.target.name==='shot')set(50);else set(+e.target.id.slice(1))};
</script></html>"""
for token,s in [('RULES',css),('LABELS',labels),('TABS',tabs),('SIDES',sides),('IMAGES',imgs)]:
 html=html.replace('@'+token+'@',s)
out.write_text(html,encoding='utf8')
print(out,out.stat().st_size)
