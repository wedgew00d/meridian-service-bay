"""Create the v1.30.0 contact sheet from actual WebGL captures. No remote URLs."""
from pathlib import Path
from base64 import b64encode
import os

frames=Path(os.getenv('FRAMES','..'))
out=Path(os.getenv('OUTPUT','../release1300/Meridian-Compare-v1300.html'))
out.parent.mkdir(parents=True,exist_ok=True)
sequences=[
 ('部位破壊','作戦 04',[
 ('0200','全景','ORRERY','背面の環を目印に、赤い SOL と紫の LUNA を見分けよう。どちらから狙ってもいい。'),
 ('0815','左翼','SOL','赤い翼を落とすと前半の斉射が止まり、残った翼に照準が移る。'),
 ('1410','右翼','LUNA','紫の翼が脱落する。照射が苦手なら、先にこちらを壊すと楽になる。'),
 ('1525','開放','CORE','中央の絞りが開いてコアが露出。後半はコアからの反撃をかわしながら攻める。'),
 ('2525','撃破','BREAK','中央のコアが崩れ、分かれた環が甲板に落ちていく。')]),
 ('出現距離','出現後',[
 ('1.0','Ａ区','1.0','初期距離 57 → 98 m。区画ごとの出現から同じ時間を経た実演を比較。前の戦いによって自機の位置やカメラは変化する。'),
 ('12.82','Ｂ区','13.38','初期距離 64 → 108 m。縦列の間隔を保ったまま、奥から進入する。'),
 ('27.39','Ｃ区','27.03','初期距離 51 → 116 m。48 機の先頭と甲板の間に空間ができ、奥の編隊を先に確認できる。'),
 ('27.89','接近','27.53','Ｃ区でさらに 0.5 秒経過。最初だけ接近を緩めた編隊が、高度差をつけて降りてくる。')]),
 ('攻撃と回避','作戦 04',[
 ('0285','斉射','SOL','扇状に広がる赤い光。斉射の予告が出たら、横ステップで追尾を振り切る。'),
 ('0580','照射','LUNA','紫の照射を横にかわし、移動の慣性を使って撃ち返す。'),
 ('1025','波面','WAVE','金色の環が甲板の上を広がる。警告欄の残り距離と、環が近づく速さに注目。'),
 ('1085','跳躍','JUMP','波が足元に届く前にジャンプ。空中でも射撃は続けられる。'),
 ('2245','反撃','CORE','コア開放後は三方向に照射。正面にとどまらず、早めに横へ移動しよう。')])]
def photo(name,alt,cls=''):
    data=b64encode((frames/(name+'.jpg')).read_bytes()).decode()
    return f'<img class="{cls}" draggable="false" alt="{alt}" src="data:image/jpeg;base64,{data}">'

css="""
*{box-sizing:border-box}
:root{font-family:Arial,'Yu Gothic UI','Hiragino Kaku Gothic ProN',sans-serif;color:#edf6ff;background:#07101a;color-scheme:dark;--ice:#90e7ff;--edge:#2c4355;--sun:#ffbb73}
body{margin:0;min-height:100svh;display:grid;align-content:center;background:radial-gradient(100% 90% at 25% 8%,#1d3145,transparent 75%)}
main{width:min(95vw,1540px, max(710px, (100svh - 206px)*16/9));margin:auto;padding:14px 0}
header,nav,.list,footer{display:flex;align-items:center;gap:6px}
header{justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:14px}
header div{display:flex;align-items:center;gap:14px}
b{letter-spacing:.21em;font-size:18px;font-weight:800;font-style:italic}
small{color:var(--ice);letter-spacing:.12em;font:12px monospace}
label{flex:1;text-align:center;cursor:pointer;white-space:nowrap;border:1px solid var(--edge);padding:10px 18px;color:#c1d4e5;background:#0d1c29;font-size:13px;font-weight:600;touch-action:manipulation}
label:hover{border-color:var(--ice)}
input[type=radio]{position:absolute;width:1px;height:1px;opacity:0}
section,article{display:none}
figure{margin:0;position:relative;aspect-ratio:16/9;overflow:hidden;isolation:isolate;background:#071019;--x:50%}
figure>*{position:absolute}
img{inset:0;width:100%;height:100%;user-select:none}
.off{clip-path:inset(0 calc(100% - var(--x)) 0 0)}
i{font:600 12px monospace;font-style:normal;top:3.5%;left:2%;padding:7px 10px;letter-spacing:.08em;color:#fff;background:#08121ddc;border-left:3px solid var(--sun);pointer-events:none}
i.on{left:auto;right:2%;color:var(--ice);border-color:var(--ice)}
em{bottom:0;top:0;left:var(--x);width:2px;box-shadow:0 0 5px #142037;background:white;pointer-events:none}
em:after{position:absolute;content:'◀  ▶';top:50%;left:50%;transform:translate(-50%,-50%);background:#08131ede;color:white;font:12px sans-serif;border:1px solid #fff;border-radius:40px;width:45px;height:32px;text-align:center;line-height:32px}
input[type=range]{inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:ew-resize;touch-action:pan-y;appearance:none}
input[type=range]::-webkit-slider-thumb{appearance:none;width:1px;height:100%}
figure:has(:focus-visible){outline:3px solid #fff;outline-offset:-3px}
p{display:flex;align-items:baseline;gap:15px;font-size:14px;line-height:1.55;margin:12px 0;color:#e1ebf6}
time,span{font:12px/1.45 monospace;color:var(--ice);white-space:nowrap}
span{margin-right:10px}
footer{justify-content:space-between;color:#94adbf;letter-spacing:.03em;margin-top:13px;font-size:11px}
@media(max-width:760px){
 main{width:96vw}nav,header div{width:100%}header div{justify-content:space-between}
 label{padding:11px 3px;font-size:12px}b{font-size:16px}
 p{display:block;font-size:13px;margin:10px 1vw 15px;min-height:4.6em}
 time{display:block;margin-bottom:5px}span{display:none}
 .list,nav{gap:3px}i{font-size:10px;padding:5px 6px}
 footer{font-size:10px;flex-wrap:wrap}
}
@media(max-height:520px) and (orientation:landscape){
 main{width:min(96vw, (100svh - 101px)*16/9);padding:3px 0}
 header{gap:5px;margin-bottom:4px;flex-wrap:nowrap}nav,header div{width:auto}
 b{font-size:13px}label{padding:6px;font-size:11px}
 small,footer,span{display:none}
 p{display:flex;gap:7px;min-height:0;font-size:11px;line-height:1.25;margin:5px 0}time{margin:0;font-size:10px}
}
"""
choices=[]
def choice(k,n,title):
    tag=title.split("</span>")[-1]
    choices.append(f'<input aria-label="{tag}" type="radio" name="{k}" id="{k}{n}"'+(' checked' if not n else '')+'>')
    return f'<label for="{k}{n}">{title}</label>'
header='<header><div><b>MERIDIAN</b><small>ECLIPSE　/　v1.30.0</small></div><nav>'
sections=''
for n,(title,mode,shots) in enumerate(sequences):
    header+=choice('m',n,title)
    group='f'+str(n)
    sections+=f'<section id="s{n}">'
    labels=''
    for j,(key,tag,detail,caption) in enumerate(shots):
        labels+=choice(group,j,f'<span>{j+1:02}</span>{tag}')
        sections+=f'<article id="a{n}{j}"><figure>'
        if n==1:
            sections+=photo('entry130/'+key,'調整後　'+tag)+photo(os.getenv('BASELINE','entry129')+'/'+detail,'従来の出現位置　'+tag,'off')
            sections+='<i>v1.29.0</i><i class="on">v1.30.0</i><em></em><input type="range" min="0" max="100" value="50" aria-label="出現位置を比較する境界">'
            stamp=['1.0 s','0.3 s','0.3 s','0.8 s'][j]
        else:
            sections+=photo('eclipse-reel130/mission'+key,caption)+f'<i>{detail}　／　{tag}</i>'
            stamp=f'{int(key)/120:05.2f} s'
        sections+=f'</figure><p><time>{mode}　{stamp}</time>{caption}</p></article>'
        css+=f'#{group}{j}:checked ~ #s{n} #a{n}{j}{{display:block}}\n'
    sections+='<div class="list">'+labels+'</div></section>'
    css+=f'#m{n}:checked ~ #s{n}{{display:block}}\n'
for raw in choices:
    ident=raw.split(' id="')[1].split('"')[0]
    css+=f'#{ident}:checked ~ * label[for={ident}]{{background:#183849;color:var(--ice);border-color:var(--ice)}}\n'
    css+=f'#{ident}:focus-visible ~ * label[for={ident}]{{outline:2px solid white}}\n'
header+='</nav></header>'
tail="""<footer><div>出現距離は画像を左右にドラッグ　／　← → でコマ送り</div><div>WEBGL 2　·　作戦 04 環蝕　／　03 暁の回廊</div></footer></main>
<script>
const ranges=[...document.querySelectorAll('input[type=range]')];
ranges.forEach(e=>e.oninput=()=>ranges.forEach(other=>{
  other.value=e.value;
  other.parentNode.style.setProperty('--x',e.value+'%');
}));
document.addEventListener('keydown',e=>{
 if(!['ArrowRight','ArrowLeft'].includes(e.key))return;
 e.preventDefault();
 const group='f'+document.querySelector('[name=m]:checked').id.slice(1);
 const shots=[...document.getElementsByName(group)];
 shots[(shots.findIndex(i=>i.checked)+(e.key==='ArrowRight'?1:-1)+shots.length)%shots.length].checked=true;
});
</script>"""
out.write_text('<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MERIDIAN　環蝕と出現距離比較　v1.30.0</title><style>'+css+'</style><noscript><style>figure:active .off{clip-path:inset(0)}figure:active i.on,em,input[type=range],footer div:first-child{display:none}.off{clip-path:inset(0 100% 0 0)}figure:has(.off):not(:active) i:not(.on){display:none}</style>出現距離は画像の長押しで従来の位置を表示。</noscript><main>'+''.join(choices)+header+sections+tail+'</html>',encoding='utf8')
print(out,out.stat().st_size)
