"""Records sentences of scenes.js into narration/: `python narrate.py 3 9`, or all of them with no numbers.

Each run reads a sentence a little differently, so record again when check_narration.py misses a word.
"""
import sys

import soundfile
from scenes import HERE, sentences
from vieneu import Vieneu

VOICE = "Mai Anh"
SAMPLE_RATE = 48_000

texts = sentences()
model = Vieneu()
for i in map(int, sys.argv[1:] or range(len(texts))):
    soundfile.write(HERE / "narration" / f"{i}.flac", model.infer(texts[i], voice=VOICE), SAMPLE_RATE)
    print(i, texts[i])
