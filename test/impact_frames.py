# In-game presentation clock at 24 frames/s. Cut only between exchanges.
cuts = [(122, 152), (180, 216), (256, 364)]
indices = [i for start, stop in cuts for i in range(start, stop)]
