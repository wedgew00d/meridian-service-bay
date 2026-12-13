"""Extract the three embedded PNG files byte-for-byte without third-party packages."""
from pathlib import Path
import json,struct,sys
root=Path(__file__).resolve().parents[1]
src=Path(sys.argv[1]) if len(sys.argv)>1 else root/'model/Meridian-AT12-v030.glb'
out=Path(sys.argv[2]) if len(sys.argv)>2 else src.parent/'maps'
data=src.read_bytes()
magic,version,size,length,kind=struct.unpack_from('<4sIII4s',data)
assert magic==b'glTF' and version==2 and size==len(data) and kind==b'JSON'
doc=json.loads(data[20:20+length])
start=28+length
assert data[start-4:start]==b'BIN\0'
out.mkdir(parents=True,exist_ok=True)
packed=next(m for m in doc['materials'] if 'occlusionTexture' in m)
pbr=packed['pbrMetallicRoughness']
assert pbr['metallicRoughnessTexture']['index']==packed['occlusionTexture']['index']
labels=next(m for m in doc['materials'] if m.get('alphaMode')=='MASK')
for name,slot,side in [('BaseColor',pbr['baseColorTexture'],3072),('ORM',packed['occlusionTexture'],3072),
                       ('Markings',labels['pbrMetallicRoughness']['baseColorTexture'],1024)]:
 image=doc['images'][doc['textures'][slot['index']]['source']]
 assert image['mimeType']=='image/png'
 view=doc['bufferViews'][image['bufferView']]
 offset=start+view.get('byteOffset',0)
 png=data[offset:offset+view['byteLength']]
 assert png[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack_from('>II',png,16)==(side,side)
 dest=out/('AT12_'+name+'.png')
 dest.write_bytes(png)
 print(dest.name,side,len(png))
