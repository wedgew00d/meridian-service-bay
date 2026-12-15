# In-game presentation clock at 24 frames/s. Cut only between exchanges.
import os
legacy = os.getenv('BLAST') == 'base'
cuts = [(122, 152), (180, 216), (256, 364)] if legacy else [(276,396)]
indices = [i for start, stop in cuts for i in range(start, stop)]
