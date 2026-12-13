"""Reassemble the original v0.3.0 binary glTF from the editable AT-12 asset."""
from hashlib import sha256
from pathlib import Path
import json
import struct

ROOT = Path(__file__).resolve().parents[1] / 'model'
NAME = 'Meridian-AT12-v030'
HASH = '84db8f7ad3213f02db0070f7163e17eb67e7d87012cc26127ccf50e60af771aa'


def assemble():
    folder = ROOT / 'AT12'
    doc = json.loads((folder / (NAME + '.gltf')).read_text(encoding='utf-8'))
    buffer, = doc['buffers']
    binary = bytearray((folder / buffer.pop('uri')).read_bytes())
    if len(binary) != buffer['byteLength']:
        raise ValueError('AT12.bin length mismatch')
    # The r170 exporter wrote the label atlas before the two paint maps.
    for index in (2, 0, 1):
        image = doc['images'][index]
        png = (folder / image.pop('uri')).read_bytes()
        png += b'\0' * (-len(png) % 4)
        image['bufferView'] = len(doc['bufferViews'])
        doc['bufferViews'].append(dict(buffer=0, byteOffset=len(binary), byteLength=len(png)))
        binary.extend(png)
    buffer['byteLength'] = len(binary)
    meta = json.dumps(doc, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    meta += b' ' * (-len(meta) % 4)
    header = struct.pack('<4sIII4s', b'glTF', 2, 28 + len(meta) + len(binary), len(meta), b'JSON')
    glb = header + meta + struct.pack('<I4s', len(binary), b'BIN\0') + binary
    if sha256(glb).hexdigest() != HASH:
        raise ValueError('AT-12 asset does not match the original v0.3.0 GLB')
    return glb


if __name__ == '__main__':
    asset = assemble()
    dest = ROOT / (NAME + '.glb')
    if not dest.exists():
        with dest.open('xb') as output:
            output.write(asset)
    elif dest.read_bytes() != asset:
        raise FileExistsError(f'Refusing to replace an existing model: {dest}')
    print(dest.name, len(asset), 'bytes, SHA-256', HASH)
