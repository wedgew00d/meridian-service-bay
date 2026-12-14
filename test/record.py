"""Capture the identical camera under ordinary bay lighting at the same seven service times."""
from pathlib import Path
import os,subprocess,sys
# Zero-based sample numbers in the 10 Hz master.
marks=[27,44,66,87,113,146,169]
if __name__=='__main__':
    opts={**os.environ,'BYPASS':'1','OUT':'../locked','WIDTH':'640','HEIGHT':'288','LOOK':'0'}
    for k in ('PNG','MS'):opts.pop(k,None)
    subprocess.run([sys.executable,'test/sequence.py',*[str(i/10) for i in marks]],env=opts,check=True)
