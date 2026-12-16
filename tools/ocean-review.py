"""Rebuild the standalone contact sheet and video player. Run at repository root."""
import base64, subprocess, sys
from pathlib import Path as P
root=P('media/ocean-1310')
def data(mime,content):
 return 'data:'+mime+';base64,'+base64.b64encode(content).decode('ascii')
def image(name):
 if name=='goal':
  return data('image/webp',subprocess.check_output(['ffmpeg','-loglevel','error','-i','ref/Meridian-Ocean-v1310.png','-quality','95','-f','webp','pipe:1']))
 return data('image/webp',(root/(name+'.webp')).read_bytes())
movie=data('video/mp4',P('media/Meridian-v1310.mp4').read_bytes())
items=[
 ('goal','目標画','CONCEPT','巨大な積雲と洋上港を右前方に望む、夏の外洋。'),
 ('wave','海上滑走','FREE FLIGHT','左右のバーニアで水を巻き上げ、低空を滑走する。'),
 ('turn','切り返し','FREE FLIGHT','左へ旋回。直進時の白波が海面に残る。'),
 ('leap','上昇','FREE FLIGHT','海面から離れるにつれて、足元の飛沫が引いていく。'),
 ('battleA','迎撃','MISSION  03','第一区画で混成編隊を迎撃。水平線の上に次の編隊が見える。'),
 ('battleB','増援','MISSION  03','第二区画。海面近くから跳ね上がる軌跡と水面に散る光。'),
 ('battleC','一騎打ち','MISSION  03','最終区画でライバル機 CARMINE と接近戦。'),
 ('boss','超大型機','MISSION  04','環蝕。洋上に浮かぶ超大型機 ORRERY。'),
 ('film','▶ 映像','24 FPS  /  10.5 s','自由航行から作戦 03 へ。音声付き、HUD 非表示のゲーム映像。')]
main="""<!doctype html>
<html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>MERIDIAN　/　OCEAN FRONT　v1.31.0　目標画とゲーム画面</title>
<style>
*{box-sizing:border-box}html{color-scheme:dark;color:#f2f8ff;background:#050d16;font-family:system-ui,sans-serif}
body{margin:0;min-height:100svh;display:grid;align-content:center;background:radial-gradient(ellipse at 35% 0,#153149,transparent 69%);padding:14px max(12px,env(safe-area-inset-left),env(safe-area-inset-right))}
main{margin:auto;width:min(100%,1440px,calc((100svh - 168px)*1.7778));min-width:min(100%,576px)}
header,footer{display:flex;justify-content:space-between;align-items:center;gap:8px}header{margin-bottom:13px}
h1{margin:0;font:750 clamp(15px,2.4vw,30px)/1 system-ui;letter-spacing:-.04em}
h1:before{content:'';display:inline-block;width:.67em;height:.8em;margin-right:.46em;transform:skewX(-24deg);background:repeating-linear-gradient(90deg,#81edfc 0 20%,transparent 20% 39%)}
header span,footer,figcaption b{font:600 11px/1.3 ui-monospace,monospace;letter-spacing:.14em;color:#91c2d5}
header em{font-style:normal;color:#cddfed;letter-spacing:.06em}
section{display:grid;grid-template-columns:repeat(9,minmax(0,1fr));gap:4px}
input{position:absolute;width:1px;height:1px;opacity:0}
label{display:flex;gap:.5em;flex-direction:column-reverse;justify-content:center;align-items:start;color:#ccdeea;cursor:pointer;font-size:clamp(11px,1.08vw,15px);font-weight:650;background:#142839;border-bottom:2px solid #31546b;min-height:52px;padding:6px 10px;line-height:1.12}
label small{font:600 10px monospace;opacity:.72}
input:focus-visible+label{outline:2px solid #fff}label:hover{background:#23405a}
input:checked+label{background:#87f4ff;color:#051c29;border-color:white}
figure{position:relative;display:none;grid-row:1;grid-column:1/-1;margin:0 0 7px;background:#050d16;overflow:hidden}
input:checked+label+figure{display:block}
img,video{display:block;width:100%;aspect-ratio:16/9;object-fit:contain;background:#020b14}
figcaption{padding:11px 0 7px;display:flex;align-items:baseline;font-weight:500;font-size:clamp(12px,1.02vw,15px);line-height:1.45;gap:14px}
figcaption b{color:#86f1ff;padding-left:3px;white-space:nowrap}
footer{padding-top:14px;font-weight:400;letter-spacing:.03em;font-size:11px;color:#9bb4c6}
@media(max-width:790px){section{grid-template-columns:repeat(3,1fr)}label{min-height:36px;flex-direction:row-reverse;align-items:center;justify-content:start;gap:9px}header span{letter-spacing:0;font-size:10px}figcaption{align-items:center;gap:10px;min-height:54px}figcaption b{font-size:9px;letter-spacing:.09em}footer span{display:none}}
@media(orientation:landscape) and (max-height:540px){body{padding:3px 8px}main{min-width:0;width:100%}section{display:flex;align-content:center;justify-content:center;flex-wrap:wrap;gap:2px}header,footer,figcaption,label small{display:none}figure{width:100%;order:-1;margin:0}img,video{max-height:calc(100svh - 49px)}label{font-size:10px;padding:2px 0;flex:1;min-height:38px;align-items:center;justify-content:center}}
</style></head><body><main>
<header><h1>OCEAN FRONT</h1><span>MERIDIAN　<em>v1.31.0</em></span></header>
<section aria-label="海上戦の目標画とゲーム画面">"""
for i,(name,title,tag,description) in enumerate(items,1):
 checked=' checked' if i==2 else ''
 media=f'<video playsinline controls preload="metadata" poster="{image("000")}" src="{movie}"></video>' if name=='film' else f'<img alt="{title}　{description}" src="{image(name)}">'
 main+=f'<input type="radio" name="view" id="v{i}"{checked}><label for="v{i}">{title}<small>{i:02d}</small></label><figure>{media}<figcaption><b>{tag}</b>{description}</figcaption></figure>'
main+='''</section>
<footer>01　生成した目標画　／　02–09　ゲーム内描画<span>AT–12 S　 ·　 PACIFIC　 /　 10:40</span></footer></main>
<script>document.querySelector("section").addEventListener("change",()=>document.querySelector("video").pause());</script>
</body></html>'''
P(sys.argv[1] if len(sys.argv)>1 else 'Meridian-Compare-v1310.html').write_text(main,encoding='utf8')
