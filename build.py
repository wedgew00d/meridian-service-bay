from pathlib import Path
import subprocess,shutil,base64
P=Path
build='import * as T from "three";\n'+'\n'.join(P('src/'+f+'.js').read_text() for f in ['geometry','panels','atlas-v010','atlas','arms','legs','bay','works','rigging','stock','coating','illumination','deck','light','plume','air','finish','optics','service','render','motion','input'])
for key,path in [('BOUNCE_DATA','bounce'),('GLOSS_DATA','probes'),('GI_PREV','bounce040'),('ENV_PREV','probes040')]:
 build=build.replace(key,base64.b64encode(P('lighting/'+path+'.rgba').read_bytes()).decode())
build=build.replace('PLUME_RLE',base64.b64encode(P('lighting/plume.rle').read_bytes()).decode())
cmd="bin/esbuild"  if P("bin/esbuild").exists() else ("node_modules/.bin/esbuild.cmd" if __import__("os").name=="nt" else "node_modules/.bin/esbuild")
js=subprocess.check_output([cmd,'--bundle','--minify','--target=es2020','--legal-comments=none'],input=build.encode()).decode()
license=P("node_modules/three/LICENSE").read_text()
page=P('src/page.html').read_text().replace('/*BUNDLE*/','/*\n'+license+'\n*/'+js.replace('</script','<\\/script'))
if 'REFIMAGE' in page:page=page.replace('REFIMAGE','data:image/png;base64,'+base64.b64encode(P('ref/Meridian-01_Hangar.png').read_bytes()).decode())
P("index.html").write_text(page)
