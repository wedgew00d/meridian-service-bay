"""Create the v1.28.0 contact sheet from actual WebGL captures. No remote URLs."""
from pathlib import Path
from base64 import b64encode
import os

frames=Path(os.getenv('FRAMES','..'))
out=Path(os.getenv('OUTPUT','../release1280/Meridian-Compare-v1280.html'))
out.parent.mkdir(parents=True,exist_ok=True)
sequences=[
 ('設備比較','作戦実演',[
 ('10.04','突破','Ａ区からＢ区へ。火花と一緒に防護柵の装甲板が前方へ飛ぶ。'),
 ('10.7','巡航','冷却塔の間を通過。遠くの光柱まで直進できる。'),
 ('22.34','二連','Ｂ区からＣ区へ。隣り合う防護柵に高速で突入する。'),
 ('28.15','掃討','Ｃ区の激戦。壊れた設備の破片が甲板に残る。')]),
 ('冷却塔の破壊','手動操作',[
 ('pre','照準','出撃直後に手動でロックを外し、右側の冷却塔へ旋回。'),
 ('hit','着弾','連射を続けると、放熱フィンが点滅し、青い発光部が橙色に変わる。'),
 ('break','破断','外装と天板が接合部から離れる。この瞬間に射線が通る。'),
 ('blast','飛散','衝撃で配管が外れ、射撃方向へ跳ね上がる。'),
 ('fall','落下','天板と外装が回転しながら甲板に落ちていく。'),
 ('post','残骸','煙と破片が残る。残骸の間はそのまま移動できる。')]),
 ('衝突と着地','手動操作',[
 ('wall','接触','同じ塔に向かってブースト。壁に沿う方向の速度だけが残る。'),
 ('lift','上昇','壁際で上昇し、塔の天面を目指す。'),
 ('roof','通過','天面を越えたら、前進して機体を塔の上へ。'),
 ('land','着地','甲板から12.4 mの足場に着地。縁を離れると再び落下する。')])]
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
figure{margin:0;position:relative;aspect-ratio:16/9;overflow:hidden;isolation:isolate;background:#071019;--x:40%}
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
 label{padding:11px 4px;font-size:12px}b{font-size:16px}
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
header='<header><div><b>MERIDIAN</b><small>SKYWAY　/　v1.28.0</small></div><nav>'
sections=''
for n,(title,mode,shots) in enumerate(sequences):
    header+=choice('m',n,title)
    group='f'+str(n)
    sections+=f'<section id="s{n}">'
    labels=''
    for j,(key,tag,caption) in enumerate(shots):
        labels+=choice(group,j,f'<span>{j+1:02}</span>{tag}')
        sections+=f'<article id="a{n}{j}"><figure>'
        if n==0:
            sections+=photo('yard128-'+key,'設備あり　'+tag)+photo('clear128-'+key,'設備なし　'+tag,'off')
            sections+='<i>設備 OFF</i><i class="on">設備 ON</i><em></em><input type="range" min="0" max="100" value="40" aria-label="設備の有無を比較する境界">'
            stamp=f'{float(key):05.2f} s'
        else:
            sections+=photo('mech128-'+key,caption)+f'<i>AT–12 S　／　{tag}</i>'
            stamp=f'{j+1:02} / {len(shots):02}'
        sections+=f'</figure><p><time>{mode}　{stamp}</time>{caption}</p></article>'
        css+=f'#{group}{j}:checked ~ #s{n} #a{n}{j}{{display:block}}\n'
    sections+='<div class="list">'+labels+'</div></section>'
    css+=f'#m{n}:checked ~ #s{n}{{display:block}}\n'
for raw in choices:
    ident=raw.split(' id="')[1].split('"')[0]
    css+=f'#{ident}:checked ~ * label[for={ident}]{{background:#183849;color:var(--ice);border-color:var(--ice)}}\n'
    css+=f'#{ident}:focus-visible ~ * label[for={ident}]{{outline:2px solid white}}\n'
header+='</nav></header>'
tail="""<footer><div>設備比較は画像を左右にドラッグ　／　← → でコマ送り</div><div>WEBGL 2　·　作戦 03　暁の回廊</div></footer></main>
<script>
const ranges=[...document.querySelectorAll('input[type=range]')];
ranges.forEach(e=>e.oninput=()=>ranges.forEach(other=>{
  other.value=e.value;
  other.parentNode.style.setProperty('--x',e.value+'%');
}));
document.addEventListener('keydown',e=>{
 if(e.target.type==='range'||!['ArrowRight','ArrowLeft'].includes(e.key))return;
 e.preventDefault();
 const group='f'+document.querySelector('[name=m]:checked').id.slice(1);
 const shots=[...document.getElementsByName(group)];
 shots[(shots.findIndex(i=>i.checked)+(e.key==='ArrowRight'?1:-1)+shots.length)%shots.length].checked=true;
});
</script>"""
out.write_text('<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MERIDIAN　作戦03　設備比較　v1.28.0</title><style>'+css+'</style><noscript><style>figure:active .off{clip-path:inset(0)}figure:active i.on,em,input[type=range],footer div:first-child{display:none}.off{clip-path:inset(0 100% 0 0)}figure:not(:active) i:not(.on){display:none}</style>設備比較は画像の長押しで設備を隠せます。</noscript><main>'+''.join(choices)+header+sections+tail+'</html>',encoding='utf8')
print(out,out.stat().st_size)
