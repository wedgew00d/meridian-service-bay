"""Pack the original concept and eight straight WebGL stills into an offline review."""
import base64, os
from pathlib import Path
root=Path(os.environ.get('FRAMES','..'))
out=Path(os.environ.get('REVIEW','../release1270/Meridian-Compare-v1270.html'))
shots=[('10.7','Ａ → Ｂ','暁光の中へ'),('22.85','Ｂ → Ｃ','惑星を望む航路'),('27.5','Ｃ区','ゲート前の掃討戦'),('41.47','警報','CARMINE 降下')]
modes=[('idea','目標画'),('dawn','新甲板'),('old','旧甲板'),('split','左右比較')]
def img(path,alt):
    fmt='png' if path.suffix=='.png' else 'jpeg'
    uri=base64.b64encode(path.read_bytes()).decode()
    return f'<img src="data:image/{fmt};base64,{uri}" alt="{alt}" draggable="false">'
def option(group,name,label,on):
    return f'<input type="radio" name="{group}" id="{name}" aria-label="{label}" {"checked" if on else ""}>'
inputs=''.join(option('mode',k,s,k=='idea') for k,s in modes)
views=''.join(f'<label for="{k}">{s}</label>' for k,s in modes)
buttons=panels=rules=''
for i,(t,leg,caption) in enumerate(shots):
    key=f's{i}'
    inputs+=option('time',key,caption,i==0)
    buttons+=f'<label for="{key}"><b>0{i+1}　{leg}</b>{caption}</label>'
    panels+=f'<div class="pair {key}">'+img(root/('sky127-'+t+'.jpg'),caption+' 新甲板')+img(root/('skyold-'+t+'.jpg'),caption+' 旧甲板')+f'<time>{float(t):05.2f} s</time></div>'
    rules+=f'#{key}:checked~main .{key}{{display:block}}'
for k in [m[0] for m in modes]+[f's{i}' for i in range(len(shots))]:
    rules+=f'#{k}:checked~* label[for={k}]{{border-color:#67e4ef;color:white;background:#11343f}}#{k}:focus-visible~* label[for={k}]{{outline:2px solid white}}'
html="""<!doctype html><html lang="ja"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>MERIDIAN ／ 暁の回廊　目標画と戦闘フィールド v1.27.0</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#070e15;color:#edf4f9;font:14px system-ui,sans-serif}
article{width:min(96vw,1600px,calc((100svh - 201px) * 16 / 9));min-width:min(96vw,680px);margin:auto;padding:17px 0 16px}
header,nav,footer,aside{display:flex;align-items:center;justify-content:space-between;gap:6px}h1{font-size:18px;letter-spacing:.15em;margin:0;white-space:nowrap}i{display:inline-block;width:15px;height:15px;background:repeating-linear-gradient(90deg,#74ebff 0 3px,transparent 3px 6px);transform:skew(-20deg);margin-right:9px}
small,b,time{font:600 11px/1.5 ui-monospace,Consolas,monospace;letter-spacing:.09em;color:#99b3c0}small{display:block;margin-top:3px}input[type=radio]{position:absolute;opacity:0;pointer-events:none;width:1px;height:1px}
label{display:block;border:1px solid #314551;cursor:pointer;padding:9px 16px;color:#bed2dc;background:#101d27;user-select:none;font-weight:600;font-size:14px}label:hover{border-color:#8bcede;color:white}
main{position:relative;margin-top:12px;aspect-ratio:16/9;background:#111820;overflow:hidden;isolation:isolate}
.pair,.idea,.divider,img,#wipe{position:absolute;inset:0;width:100%;height:100%}
img{object-fit:contain;user-select:none}.idea,.pair,.divider,#wipe,.pair img+img,.pair time,.text{display:none}
time,.badge{position:absolute;left:13px;top:13px;padding:5px 9px;background:#071017dc;color:#eaf7ff;font-size:12px;border-left:2px solid #69e1ec}
.badge{left:auto;right:13px;border-color:#ffbc61;font-weight:bold}
#idea:checked~main .idea,#split:checked~main .divider,#split:checked~main #wipe,#old:checked~main img+img,#split:checked~main img+img{display:block}
#idea:checked~main .pair,#old:checked~main .pair img:first-child{display:none}
#dawn:checked~main time,#old:checked~main time,#split:checked~main time{display:block}
#split:checked~main img+img{clip-path:inset(0 calc(100% - var(--x,50%)) 0 0)}
.divider{left:var(--x,50%);background:white;width:2px;box-shadow:0 0 5px #102532}
.divider:before{content:"◀　▶";position:absolute;left:1px;top:50%;font:12px/34px sans-serif;text-align:center;transform:translate(-50%,-50%);width:56px;background:#071620db;border:1px solid white;border-radius:20px}
#wipe{opacity:0;cursor:ew-resize;touch-action:pan-y;margin:0}#wipe:focus-visible+.divider{background:#0ff}
aside{height:36px;font-size:12px;color:#b4c8d2}aside strong{color:#ffcb76;letter-spacing:.08em}
#idea:checked~aside .goal,#dawn:checked~aside .day,#old:checked~aside .gray,#split:checked~aside .both{display:block}
footer{gap:8px}footer label{flex:1;padding:8px 12px}b{display:block;color:#81daea;margin-bottom:2px}
#idea:checked~footer{opacity:.57}
@media(max-width:740px){article{padding:10px 0}header{flex-wrap:wrap}nav{width:100%;gap:4px}nav label{flex:1;text-align:center;padding:10px 1px;font-size:13px}h1{font-size:16px}small{font-size:10px}footer{display:grid;grid-template-columns:1fr 1fr}footer label{font-size:13px;padding:8px}aside{height:auto;min-height:44px;line-height:1.55}aside strong{display:none}main{margin-top:8px}.badge,time{font-size:10px;top:6px;padding:3px 5px}time{left:6px}.badge{right:6px}}
@media(orientation:landscape) and (max-height:530px){article{display:grid;grid-template-columns:1fr 155px;gap:6px;width:min(98vw,calc((100svh - 46px)*1.7778 + 161px));min-width:0;padding:4px 0}main{margin:0}header{flex-direction:column;justify-content:start;align-items:stretch;grid-column:2;grid-row:1;height:auto}nav,footer{display:grid;grid-template-columns:1fr 1fr;gap:3px}nav label,footer label{font-size:11px;padding:6px 2px;text-align:center}small{display:none}h1{font-size:13px}footer{grid-area:1/2;display:flex;flex-direction:column;align-self:end;align-items:stretch}footer label{padding:4px}b{display:inline;font-size:9px;margin-right:3px}aside{min-height:0;grid-column:1/-1;height:25px}aside strong{display:none}}
@media(orientation:landscape) and (max-height:302px){footer{display:grid}b{display:none}}
@RULES@
</style>
<article>@INPUTS@
<header><div><h1><i></i>MERIDIAN</h1><small>OP. 03　／　SKYWAY　　V1.27.0</small></div><nav>@VIEWS@</nav></header>
<main>@PANELS@<div class="idea">@TARGET@<span class="badge">コンセプト画</span></div>
<input id="wipe" type="range" min="0" max="100" value="50" aria-label="左の旧甲板の表示割合" oninput="this.parentElement.style.setProperty('--x',this.value+'%')"><div class="divider"></div></main>
<aside><strong>暁の回廊</strong><span class="text goal">Ａ区からＢ区へ向かう目標画。「新甲板」でゲーム画面に切り替え。</span><span class="text day">WebGL　／　新甲板「暁」　・　作戦実演から収録</span><span class="text gray">WebGL　／　旧甲板　・　新甲板と同時刻、同カメラ</span><span class="text both">左が旧甲板、右が新甲板。境界をドラッグして比較。</span></aside>
<footer>@BUTTONS@</footer></article><script>
document.getElementById('idea').addEventListener('change',function(){if(this.checked)document.getElementById('s0').checked=true})
document.querySelectorAll('footer label').forEach(function(l){l.addEventListener('click',function(){if(document.getElementById('idea').checked)document.getElementById('dawn').checked=true})})
</script></html>"""
for name,value in dict(RULES=rules,INPUTS=inputs,VIEWS=views,PANELS=panels,TARGET=img(Path('ref/Meridian-Skyway-v1270.png'),'暁の回廊　目標画'),BUTTONS=buttons).items():
    html=html.replace('@'+name+'@',value)
out.parent.mkdir(exist_ok=True,parents=True)
out.write_text(html,encoding='utf-8')
print(out)
