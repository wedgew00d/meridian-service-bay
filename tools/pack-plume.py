"""Pack 84 samples into a seamless 72-frame sparse density volume. No external codecs."""
import re, sys
from pathlib import Path
raw=Path(sys.argv[1] if len(sys.argv)>1 else "plume.raw").read_bytes()
n=56*84*48
assert len(raw)==84*n and max(raw)<=63
# Start at frame 12, dissolve samples 72..83 into 0..11. Mix optical densities.
field=bytearray(raw[12*n:])
for j in range(12):
    t=j/12
    a=t*t*(3-2*t)
    start=(60+j)*n
    field[start:start+n]=bytes(round(((1-a)*x*x+a*y*y)**.5) for x,y in zip(field[start:start+n],raw[j*n:j*n+n]))
out=bytearray()
for m in re.finditer(rb'\x00+|[^\x00]+',field):
    if m[0][0]:out.extend(m[0]);continue
    count=len(m[0])
    while count>=128:out.append(128+(count&127));count>>=7
    if count>63:out.append(128+count);count=0
    out.append(64+count)
print('volume',len(field),'sparse',len(out))
Path('lighting/plume.rle').write_bytes(out)
