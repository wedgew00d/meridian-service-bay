"""Capture a second, stationary camera at the same seven service times."""
from pathlib import Path
import os,subprocess,sys
# Zero-based sample numbers in the 10 Hz master.
marks=[10,69,91,113,140,156,173]
if __name__=='__main__':
    opts={**os.environ,'LOCK':'1','DEEP':'1','OUT':'../locked','WIDTH':'640','HEIGHT':'288','LOOK':'0'}
    for k in ('PNG','MS'):opts.pop(k,None)
    subprocess.run([sys.executable,'test/sequence.py',*[str(i/10) for i in marks]],env=opts,check=True)
