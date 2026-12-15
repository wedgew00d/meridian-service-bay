# In-game presentation clock at 24 frames/s. Cut only between exchanges.
import os
legacy = os.getenv('BLAST') == 'base'
cuts = [(122, 152), (180, 216), (256, 364)] if legacy else [(276,396)]
tactical = not legacy and os.getenv('AI') != 'base'
if tactical:
    cuts = [(41,90), (156,264), (284,407)]
indices = [i for start, stop in cuts for i in range(start, stop)]
