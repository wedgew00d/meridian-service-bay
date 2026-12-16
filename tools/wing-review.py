"""Create the v1.29.0 contact sheet from actual WebGL captures. No remote URLs."""
from pathlib import Path
from base64 import b64encode
import os

frames=Path(os.getenv('FRAMES','..'))
out=Path(os.getenv('OUTPUT','../release1290/Meridian-Compare-v1290.html'))
out.parent.mkdir(parents=True,exist_ok=True)
intel=os.getenv('INTEL','intel129')
sequences=[
 ('敵機識別','配備機数',[
 ('ward-close','指揮','04','WARDEN　白い装甲を持つ中型機。金色の線でつないだ KITE を最大４機まで従える。'),
 ('ward-open','開放','04','WARDEN　装甲が開いている間はダメージ２倍。先に撃破すると護衛まで誘爆する。'),
 ('swift','強襲','16','SWIFT　赤い後退翼が目印。低空から一気に横切る。突入直前に横へステップ。'),
 ('iris','狙撃','07','IRIS　上空の縦長の機体。紫の光が重なるタイミングでステップするか、塔の陰に入る。'),
 ('kite','汎用','69','KITE　混成編隊の主力。橙色の機体が密集したところに連動射撃を重ねよう。')]),
 ('編隊比較','作戦実演',[
 ('1.12','開戦','','同じ時刻の実演を比較。混成では中央の WARDEN が開き、最初の斉射を準備する。'),
 ('2.80','撃破','','混成は最初のステップで左斜め前へ。指揮機が爆発し、護衛に過負荷が伝わっていく。'),
 ('3.48','交差','','誘爆に続き、手前を横切る赤い SWIFT が視界に入る。ステップ以降の飛行経路は編隊ごとに異なる。'),
 ('5.3','高空','','紫の IRIS が狙いを定めている。高所の機体へ視線を移すところまで見比べられる。')]),
 ('実戦記録','作戦実演',[
 ('0340','誘爆','Ａ区','爆発が護衛に到達。指揮機と連続して破片が甲板に散る。'),
 ('0405','低空','Ａ区','赤い翼の機体が右から迫る。低い高度での進入と横方向の速度に注意。'),
 ('1790','貫通','Ｂ区','縦列に並んだ敵機の奥までチャージ射撃を通す。'),
 ('1860','回避','Ｂ区','ステップで位置を変えると、紫の射線は元の位置を通り過ぎる。'),
 ('3540','斉射','Ｃ区','最後の編隊は48機。中型指揮機２機がそれぞれ護衛を従えている。'),
 ('3770','追撃','Ｃ区','残骸を飛び越えて２機目の指揮機に接近する。')])]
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
figure{margin:0;position:relative;aspect-ratio:16/9;overflow:hidden;isolation:isolate;background:#071019;--x:28%}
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
header='<header><div><b>MERIDIAN</b><small>SKYWAY　/　v1.29.0</small></div><nav>'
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
            sections+=photo('mixed129/'+key,'混成編隊　'+tag)+photo('old129/'+key,'KITE のみ　'+tag,'off')
            sections+='<i>KITE のみ</i><i class="on">混成編隊</i><em></em><input type="range" min="0" max="100" value="28" aria-label="編隊の違いを比較する境界">'
            stamp=f'{float(key):05.2f} s'
        elif n==0:
            name=['WARDEN','WARDEN','SWIFT','IRIS','KITE'][j]
            sections+=photo(intel+'/'+key,caption)+f'<i>FILE　0{j+1}　／　{name}</i>'
            stamp=detail+' 機'
        else:
            sections+=photo('wing-reel129/mission'+key,caption)+f'<i>{detail}　／　{tag}</i>'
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
tail="""<footer><div>編隊比較は画像を左右にドラッグ　／　← → でコマ送り</div><div>WEBGL 2　·　作戦 03　暁の回廊</div></footer></main>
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
out.write_text('<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MERIDIAN　作戦03　編隊比較　v1.29.0</title><style>'+css+'</style><noscript><style>figure:active .off{clip-path:inset(0)}figure:active i.on,em,input[type=range],footer div:first-child{display:none}.off{clip-path:inset(0 100% 0 0)}figure:has(.off):not(:active) i:not(.on){display:none}</style>編隊比較は画像の長押しで従来編隊を表示。</noscript><main>'+''.join(choices)+header+sections+tail+'</html>',encoding='utf8')
print(out,out.stat().st_size)
