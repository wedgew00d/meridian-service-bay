"""Bake a wrapping directional slope/crest field. Optional, requires NumPy.
The runtime combines rotated bands at different phase speeds, in metres.
"""
from pathlib import Path
import numpy as np
n=256
rng=np.random.default_rng(1310)
x,z=np.meshgrid(np.fft.fftfreq(n)*n,np.fft.fftfreq(n)*n)
k=np.hypot(x,z)
k[0,0]=1
# Short-crested wind waves. Per-frequency amplitude, not spectral density.
spec=np.fft.fft2(rng.normal(size=k.shape))*np.exp(-(4.6/k)**2-(k/84)**2)/k**2.14
spec*=.27+.73*abs(z*.93+x*.36)/k
spec[0,0]=0
def field(f):
 a=np.fft.ifft2(f*spec).real
 return a/a.std()
slope_x,slope_z=field(1j*x),field(1j*z)
h=field(1)
crest=field(k**.74)
b=np.stack([slope_x,slope_z,h,crest],axis=-1)
Path('lighting/swell.rgba').write_bytes(np.clip(np.round(127.5+b*37),0,255).astype('u1').tobytes())
