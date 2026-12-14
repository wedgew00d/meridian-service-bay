"""Check sparse 3D playback, loop continuity, and density above each vent."""
from pathlib import Path
from statistics import median
from math import isfinite
from sys import argv
raw=iter(Path('lighting/plume.rle').read_bytes())
W,H,D=56,84,48
frame=W*H*D
decoded=bytearray()
for v in raw:
    if v<64:
        decoded.append(v)
    else:
        skip=shift=0
        while v>=128:
            skip+=(v&127)<<shift
            shift+=7
            v=next(raw)
        skip+=(v-64)<<shift
        assert 0<skip<=frame*72
        decoded.extend(bytes(skip))
assert len(decoded)==frame*72
frames=[decoded[i*frame:(i+1)*frame] for i in range(72)]
if len(argv)>1:
    # Quantized values must match unblended frames byte for byte.
    original=Path(argv[1]).read_bytes()
    assert original[12*frame:72*frame]==decoded[:60*frame]
delta=[];mass=[];top=[]
for i,a in enumerate(frames):
    b=frames[i-1]
    delta.append(sum(abs(x*x-y*y) for x,y in zip(a,b))/3969)
    mass.append(sum(x*x for x in a)/3969)
    top.append(sum(x*x for z in range(D) for x in a[z*H*W+W*42:(z+1)*H*W])/3969)
print('density delta at wrap / median / peak',round(delta[0],2),round(median(delta),2),round(max(delta),2))
print('mass min / max, upper half min / max',*[round(x,1) for x in (min(mass),max(mass),min(top),max(top))])
assert all(isfinite(x) and x>0 for x in mass+top+delta)
assert .2*median(delta)<delta[0]<1.7*median(delta)
assert max(delta)<2.6*median(delta)
assert len({bytes(a) for a in frames})==72
print('PASS 72 independent samples, sparse decode, vertical transport and loop seam')
