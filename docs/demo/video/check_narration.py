"""Prints the words of each sentence that a speech recogniser hears differently (Apple silicon only)."""
import difflib
import re

import mlx_whisper
from scenes import HERE, sentences

MODEL = "mlx-community/whisper-large-v3-turbo-q4"
# Written differently, spoken the same.
SAME = {"xuất": "suất", "200": "hai trăm"}


def words(text: str) -> list[str]:
    text = re.sub(r"[^\w ]", "", text.lower())
    return " ".join(SAME.get(word, word) for word in text.split()).split()


for i, text in enumerate(sentences()):
    heard = words(mlx_whisper.transcribe(str(HERE / "narration" / f"{i}.flac"), path_or_hf_repo=MODEL, language="vi")["text"])
    said = words(text)
    changes = difflib.SequenceMatcher(None, said, heard).get_opcodes()
    missed = [f"{' '.join(said[a:b])!r} heard as {' '.join(heard[c:d])!r}" for kind, a, b, c, d in changes if kind != "equal"]
    print(i, "; ".join(missed) or "ok")
