"""Bundle the offline viewer and its script-free, WebGL-free fallback."""
import argparse
import base64
import os
from pathlib import Path as P
import subprocess
import zlib

parser = argparse.ArgumentParser()
parser.add_argument('--png', action='store_true', help='embed the original goal PNG for lossless comparisons')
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
    (41, '白煙', '白煙を抜けて'),
    (69, '接合', '前腕の接合点'),
    (91, '排熱', '肩の排熱弁'),
    (113, '作動', '指の作動'),
    (140, '走査', '外装走査'),
    (156, 'センサー', '頭部センサー'),
    (173, '全景', '待機姿勢'),
]
shots = []
for i, (frame, label, caption) in enumerate(cuts, 1):
    src = image(P(f'media/inspection/{frame:03d}.webp'))
    checked = ' checked' if i == 1 else ''
    shots.append(
        f'<input type="radio" id="cut{i}" name="still" aria-label="{caption}"{checked}>'
        f'<label for="cut{i}"><b>{i:02d}</b><span>{label}</span></label>'
        f'<figure><img src="{src}" alt="{caption}" width="640" height="288">'
        f'<figcaption><time>{frame/10:04.1f} s</time>{caption}</figcaption></figure>'
    )
preview = text('src/preview.html').replace('<!-- SHOTS -->', '\n'.join(shots))
output('preview.html', preview)
preview_css = preview.split('/* PREVIEW_STYLE */')[1].split('/* END_STYLE */')[0].rstrip()
preview_body = preview.split('<body>')[1].split('</body>')[0]

sources = ('packed geometry panels atlas-v010 atlas arms legs bay works rigging stock coating '
           'illumination deck light plume air finish optics service render motion sequence score player input')
build = ('import * as T from "three";\n'
         'import {unzlibSync} from "three/examples/jsm/libs/fflate.module.js";\n')
build += '\n'.join(text(f'src/{name}.js') for name in sources.split())
for key, path in [('BOUNCE_DATA', 'bounce.rgba'), ('GLOSS_DATA', 'probes.rgba'),
                  ('GI_PREV', 'bounce040.rgba'), ('ENV_PREV', 'probes040.rgba'),
                  ('PLUME_RLE', 'plume.rle')]:
    assert build.count(key) == 1, key
    build = build.replace(key, encoded(zlib.compress(P('lighting', path).read_bytes(), 9)))
cmd = 'bin/esbuild' if P('bin/esbuild').exists() else 'node_modules/.bin/esbuild' + ('.cmd' if os.name == 'nt' else '')
js = subprocess.check_output([cmd, '--bundle', '--minify', '--target=es2020', '--legal-comments=none'],
                             input=build.encode()).decode()
licenses = text('node_modules/three/LICENSE') + '\nfflate 0.8.2\n' + text('FFLATE-LICENSE.txt')
page = text('src/page.html').replace('/*PREVIEW_CSS*/', preview_css).replace('<!-- PREVIEW -->', preview_body)
page = page.replace('/*BOOT*/', text('src/boot.js'))
page = page.replace('REFIMAGE', image(P('ref/Meridian-01_Hangar.png' if args.png else 'ref/Meridian-01_Hangar.webp')))
page = page.replace('/*BUNDLE*/', '\n/*\n' + licenses + '\n*/\n' + js.replace('</script', r'<\/script'))
output('index.html', page)
