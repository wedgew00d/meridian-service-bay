"""Bundle the offline viewer and its script-free, WebGL-free fallback."""
import argparse
import base64
import os
from pathlib import Path as P
import subprocess
import zlib

parser = argparse.ArgumentParser()
parser.add_argument('--png', action='store_true', help='embed the original goal PNG for lossless comparisons')
parser.add_argument('--flight-glb', action='store_true', help='export a static AT-12 L inspection mesh instead of building the WebGL client')
args = parser.parse_args()


def text(path):
    return P(path).read_text(encoding='utf-8')


def output(name, data):
    P(name).write_bytes(data.encode('utf-8'))


def encoded(data):
    return base64.b64encode(data).decode('ascii')


def image(path):
    return f'data:image/{path.suffix[1:]};base64,' + encoded(path.read_bytes())


# These stills are part of the first screen, before any large script is parsed.
cuts = [
    (27, '給電', '給電ライン'),
    (44, '同期', '同期リング'),
    (66, '駆動', '駆動テスト'),
    (87, '排気', '圧力解放'),
    (113, '点火', '光学系の点火'),
    (146, '復帰', '姿勢復帰'),
    (169, '全景', '起動完了'),
]
shots = []
for i, (frame, label, caption) in enumerate(cuts, 1):
    src = image(P(f'media/startup/{frame:03d}.webp'))
    checked = ' checked' if i == 5 else ''
    shots.append(
        f'<input type="radio" id="cut{i}" name="still" aria-label="{caption}"{checked}>'
        f'<label for="cut{i}"><b>{i:02d}</b><span>{label}</span></label>'
        f'<figure><img src="{src}" alt="{caption}" width="640" height="288">'
        f'<figcaption><time>{frame/10:04.1f} s</time>{caption}</figcaption></figure>'
    )
preview = text('src/preview.html').replace('<!-- SHOTS -->', '\n'.join(shots))
# The companion has a native offline movie. The 3D viewer keeps just the seven
# stills, so parsing the main app never requires opening a media decoder.
clip = P('media/startup/preview.mp4')
if clip.is_file():
    player = (
        '<input type="radio" id="movie" name="still" aria-label="起動映像" checked>'
        '<label for="movie"><b>▶</b><span>18s</span></label>'
        f'<figure><video controls playsinline preload="metadata" poster="{image(P("media/startup/113.webp"))}" '
        f'src="data:video/mp4;base64,{encoded(clip.read_bytes())}"></video></figure>'
    )
    compact = preview.replace(' checked>', '>').replace('<input type="radio"', player + '<input type="radio"', 1)
    compact = compact.replace('repeat(7,1fr)', 'repeat(8,1fr)').replace('#start img{', '#start img,#start video{')
    compact = compact.replace('番号で静止画を切り替えられます。', '動画は中央の再生ボタンで開始。番号で静止画に切り替えられます。')
    compact = compact.replace('</body>', """<script>
document.querySelector('.shots').onchange=()=>document.querySelector('video').pause();
</script></body>""")
    output('preview.html', compact)
else:
    output('preview.html', preview)
preview_css = preview.split('/* PREVIEW_STYLE */')[1].split('/* END_STYLE */')[0].rstrip()
preview_body = preview.split('<body>')[1].split('</body>')[0]

sources = ('packed ignition geometry panels atlas-v010 atlas arms legs bay works rigging stock coating '
           'illumination deck weather light plume air finish optics service propulsion skyway facilities surface ocean stratos metropolis boulevard front-space canopy fracture street-weather city-front range-deck afterburn render motion sequence score player adaptive weight gait run boost jump pilot lock range encounter sparring impact rival obstacles flights mission eclipse kinematics rig-at12 kit kit-model flight-skin slim-frame fitting lab pilot-view mission-view range-view squadron orrery-break orrery-view kite wreck detonation impact-view duel-view rival-view pulse-view gamepad input')
build = ('import * as T from "three";\n'
         'import {unzlibSync} from "three/examples/jsm/libs/fflate.module.js";\n')
build += '\n'.join(text(f'src/{name}.js') for name in sources.split())
build = build.replace('CUMULUS_WEBP', image(P('lighting/cumulus.webp')))
build = build.replace('STRATUS_WEBP', image(P('lighting/stratus.webp')))
build = build.replace('ZELKOVA_WEBP', image(P('lighting/zelkova.webp')))
build = build.replace('HARBOR_WEBP', image(P('lighting/harbor.webp')))
build = build.replace('ISLES_WEBP', image(P('lighting/isles.webp')))
for key, path in [('SQUALL_RG', 'squall.rg'), ('SWELL_DATA', 'swell.rgba'), ('BOUNCE_DATA', 'bounce.rgba'), ('GLOSS_DATA', 'probes.rgba'),
                  ('GI_PREV', 'bounce040.rgba'), ('ENV_PREV', 'probes040.rgba'),
                  ('PLUME_RLE', 'plume.rle')]:
    assert build.count(key) == 1, key
    build = build.replace(key, encoded(zlib.compress(P('lighting', path).read_bytes(), 9)))
if args.flight_glb:
    build += '\n' + text('tools/export-flight.js')
cmd = 'bin/esbuild' if P('bin/esbuild').exists() else 'node_modules/.bin/esbuild' + ('.cmd' if os.name == 'nt' else '')
js = subprocess.check_output([cmd, '--bundle', '--minify', '--target=es2020', '--legal-comments=none'],
                             input=build.encode()).decode()
licenses = text('node_modules/three/LICENSE') + '\nfflate 0.8.2\n' + text('FFLATE-LICENSE.txt')
page = text('src/page.html').replace('/*PREVIEW_CSS*/', preview_css).replace('<!-- PREVIEW -->', preview_body)
page = page.replace('<div id="stick"', text('src/lab.html') + text('src/pilot.html').replace('<!-- MISSION -->', text('src/mission.html')) + text('src/fitting.html') + '<div id="stick"')
page = page.replace('/*BOOT*/', text('src/boot.js'))
page = page.replace('REFIMAGE', image(P('ref/Meridian-01_Hangar.png' if args.png else 'ref/Meridian-01_Hangar.webp')))
page = page.replace('/*BUNDLE*/', '\n/*\n' + licenses + '\n*/\n' + js.replace('</script', r'<\/script'))
if args.flight_glb:
    from tools.flight_glb import export
    export(page)
    raise SystemExit
output('index.html', page)
# Matching WebGL captures in script-free readers, shared by both entry points.
lab_stills = [(0, '全景', 'AT–12 S　飛行装備'), (1, '背面', '上昇中の脚とフィンの姿勢'),
              (2, '連動', '背部の二波の間に腰部が連動'), (3, '格闘', 'サーベルで斬り上げる'),
              (4, '照射', '装甲を開いてチャージを解放'), (5, '背部', 'S 型の背面と推進部'),
              (6, '展開', '六枚のフィンから誘導レーザーを放つ')]
air_stills = [(0, '交差', 'AT–12 S　一騎打ち　／　空中での斬り合い'),
              (1, '上昇', '互いにステップから浮上'),
              (2, '追撃', '離脱する CARMINE を追って上昇'),
              (3, '降下', '浮いた相手が一転して急降下'),
              (4, '駆動', 'CARMINE II　／　限界駆動'),
              (5, '回避', '突進斬りの誘導を切って上へ抜ける'),
              (6, '決着', '溜め斬りで撃破、甲板を走る衝撃波')]


def flight_gallery(directory, stills, subject):
    lab_tiles = []
    for i, (frame, label, caption) in enumerate(stills, 1):
        src = image(P(f'media/{directory}/{frame:03d}.webp') if isinstance(frame,int) else P(frame))
        checked = ' checked' if i == 1 else ''
        lab_tiles.append(
            f'<input type="radio" id="cut{i}" name="still" aria-label="{caption}"{checked}>'
            f'<label for="cut{i}"><b>{i:02d}</b><span>{label}</span></label>'
            f'<figure><img src="{src}" alt="{caption}" width="640" height="360">'
            f'<figcaption><time>{i:02d} / 07</time>{caption}</figcaption></figure>'
        )
    lab_body = preview_body.replace('\n'.join(shots), '\n'.join(lab_tiles))
    lab_body = lab_body.replace('COLD START', 'FLIGHT DECK').replace('起動映像の静止画', subject + 'の静止画')
    lab_body = lab_body.replace('/meridian-service-bay/?openExternalBrowser=1', '/meridian-service-bay/motion.html?openExternalBrowser=1')
    return lab_body


eclipse_stills = [(0, '遭遇', '環蝕　／　超大型機 ORRERY と交戦'),
                  (1, '照射', 'LUNA　／　紫の光を横にかわす'),
                  (2, '破壊', 'SOL　／　赤い翼を破壊し、斉射を止める'),
                  (3, '跳躍', '衝撃波　／　甲板を走る光の環を跳び越す'),
                  (4, '露出', 'CORE　／　両翼を破壊し、中央に照準を移す'),
                  (5, '回避', '反撃　／　コアが放つ三方向の光をかわす'),
                  ('media/eclipse-1301/impact.webp', '撃破', '撃破　／　主環が砕け、墜落の衝撃が甲板を走る')]
lab_body = flight_gallery('eclipse-1300', eclipse_stills, '作戦 04')
motion = page.replace('<html lang="ja">', '<html lang="ja" data-lab="1">', 1)
motion = motion.replace(preview_body, lab_body, 1).replace('aspect-ratio:20/9;max-height:max(126px', 'aspect-ratio:16/9;max-height:max(126px', 1)
motion = motion.replace('ORBITAL SERVICE BAY · v1.39.0', 'AT-12 FLIGHT DECK · v1.39.0', 1)
motion = motion.replace('格納庫を描画中…', '操縦席を準備中…')
assert eclipse_stills[0][2] in motion
output('motion.html', motion)
ocean = motion.replace('data-lab="1"', 'data-lab="1" data-ocean="1"', 1)
ocean = ocean.replace('AT-12 FLIGHT DECK · v1.39.0', 'OCEAN FRONT · v1.39.0', 1)
ocean_stills = [(0,'夕焼け','夕陽へ向かって滑走する AT–12 S'),
                (1,'晴天','午前の白い雲と二筋の白波'),
                (2,'夜','港の誘導灯と月光の反射'),
                (3,'雨','風雨の中を航行する機体と海面の波紋'),
                (4,'上昇','夕焼けを背に海面を離れる'),
                (5,'夜戦','月下の海域に現れた超大型機 ORRERY'),
                (6,'迎撃','作戦 03　／　風雨の中で敵編隊と交差する')]
def offline_gallery(directory, stills, subject, title):
    body = flight_gallery(directory, stills, subject).replace('FLIGHT DECK', title)
    # The trial runs entirely from a local file, including the no-script view.
    start, rest = body.split('<nav>', 1)
    return start + '<p>3D版はこのHTMLを保存し、ブラウザで開いてください。</p>' + rest.split('</nav>', 1)[1]

water_body = offline_gallery('ocean-1330', ocean_stills, '海上戦', 'OCEAN FRONT')
ocean = ocean.replace(lab_body, water_body, 1)
assert ocean_stills[0][2] in ocean and 'FLIGHT DECK <em>' not in water_body
output('ocean.html', ocean)
sky = ocean.replace('data-ocean="1"', 'data-sky="1"', 1)
sky = sky.replace('OCEAN FRONT · v1.39.0', 'STRATOS · v1.39.0', 1)
airspace_stills = [(0,'巡航','高度 4,200 m　／　雲海と空中母艦'),
                   (1,'旋回','進路を曲げても残る二筋の飛行雲'),
                   (2,'上昇','夕日へ向かって急上昇'),
                   (3,'復帰','空中ステップの後、巡航高度に復帰'),
                   (4,'雨天','雨中で混成編隊を迎撃'),
                   (5,'月下','作戦 04　／　月下の超大型機 ORRERY'),
                   (6,'撃破','装甲と主環が雲海へ落下')]
sky_body = offline_gallery('stratos-1340', airspace_stills, '雲上戦', 'STRATOS')
sky = sky.replace(water_body, sky_body, 1)
assert airspace_stills[0][2] in sky and ocean_stills[0][2] not in sky
output('sky.html', sky)
metro = sky.replace('data-sky="1"', 'data-sky="1" data-city="1"', 1)
metro = metro.replace('STRATOS · v1.39.0', 'METROPOLIS · v1.39.0', 1)
metro_stills = [(0,'月夜','高度 4,200 m　／　光の湾を望む'),
                (1,'旋回','摩天楼を右手に飛行雲を引いて旋回'),
                (2,'回避','上昇から右へ空中ステップ'),
                (3,'加速','湾岸の街を眼下に再加速'),
                (4,'迎撃','作戦 03　／　湾岸の迎撃線'),
                (5,'環蝕','作戦 04　／　月下の超大型機 ORRERY'),
                (6,'撃破','閃光で雲が染まり、主環の破片が降り注ぐ')]
metro_body = offline_gallery('metropolis-1350', metro_stills, '都市上空戦', 'METROPOLIS')
metro = metro.replace(sky_body, metro_body, 1)
assert metro_stills[0][2] in metro and airspace_stills[0][2] not in metro
output('metropolis.html', metro)
front = metro.replace('data-sky="1" data-city="1"', 'data-front="1"', 1)
front = front.replace('METROPOLIS · v1.39.0', 'CITY FRONT · v1.39.0', 1)
front_stills = [(0,'晴天','海岸通り　10:40　／　立体樹冠と青空'),
                (1,'夕焼け','海岸通り　17:52　／　低い夕日が高架の下まで差し込む'),
                (2,'夜','海岸通り　22:16　／　窓明かり、街灯と月光'),
                (3,'雨','海岸通り　15:08　／　水たまりの反射と雨粒の波紋'),
                (4,'滑走','ブーストで濡れた舗装から水を巻き上げる'),
                (5,'街角','夜の破壊演習　／　ヘリポート棟前のネオン'),
                (6,'崩落','夜の破壊演習　／　照射で低層階が崩れ、オフィスが消灯')]
front_body = offline_gallery('city-front-1390', front_stills, '地上都市戦', 'CITY FRONT')
front = front.replace(metro_body, front_body, 1)
assert front_stills[0][2] in front and metro_stills[0][2] not in front
output('city-front.html', front)
weather_view = text('src/city-weather.html')
weather_pics, weather_tabs = [], []
for i,(key,caption,clock) in enumerate([('clear','晴天','10:40'),('sunset','夕焼け','17:52'),('night','夜','22:16'),('rain','雨','15:08')]):
    folder = P('media/city-front-1390')
    full, thumb = image(folder / (key+'.webp')), image(folder / f'{i:03d}.webp')
    weather_pics.append(f'<img class="{key}" src="{full}" alt="海岸通り　{clock}　{caption}">')
    weather_tabs.append(f'<label for="{key}"><img src="{thumb}" alt=""><span><b>{caption}</b><time>{clock}</time></span></label>')
output('city-weather.html', weather_view.replace('{{shots}}',''.join(weather_pics)).replace('{{tabs}}',''.join(weather_tabs)))
trees = text('src/trees.html')
for frame in ('grove', 'avenue', 'above'):
    pair = []
    for mode, label in [('old', '従来　交差板'), ('new', '新版　立体樹冠')]:
        pic = encoded(P(f'media/city-front-1370/{frame}-{mode}.webp').read_bytes())
        pair.append(f'<figure><img alt="{label}" draggable="false" src="data:image/webp;base64,{pic}"><figcaption>{label}</figcaption></figure>')
    trees = trees.replace('{{' + frame + '}}', ''.join(pair))
output('trees.html', trees)
replay = motion.replace('data-lab="1"', 'data-lab="1" data-beam-demo="1"', 1)
replay = replay.replace(lab_body, flight_gallery('air', air_stills, '一騎打ち'), 1)
assert 'AT–12 S　一騎打ち' in replay
output('replay.html', replay)

fitting = motion.replace('data-lab="1"', 'data-lab="1" data-fit="1"', 1)
fitting = fitting.replace(lab_body, flight_gallery('fit-s', lab_stills, '装備'), 1)
assert 'AT–12 S　飛行装備' in fitting
fitting = fitting.replace('/meridian-service-bay/motion.html?', '/meridian-service-bay/motion.html?fit=0&amp;')
assert fitting != motion
output('fitting.html', fitting)
