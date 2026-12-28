# Staff demo

A day's work on the CRM, for training staff. One generated customer, Lê Thanh Nam, asks about loan rates; service refers him, a Manager gives the Lead to a sales officer, who takes it to the Application stage, and the Manager follows it in the lists and reports.

| File | What it is |
| --- | --- |
| [`fincrm-demo.mp4`](fincrm-demo.mp4) | The video: 2 minutes 7 seconds, Vietnamese narration, every sentence also on screen |
| `page/index.html` | The clickable page: 23 real screens, a tab per role. Open it in a browser from a clone; it needs its `img/` folder beside it |
| `video/` | What the video is built from |

The screens were taken on 2026-12-27 from a local CRM holding generated data only. They are pictures: when the CRM's screens change, take them again (1360 × 800 at 1.5×, WebP) and correct the highlight boxes, which are percentages of the screen, in both `page/index.html` and `video/scenes.js`. Never use screens from an instance that may hold real customers.

## Change the video

You need Node 24.5 or later, Google Chrome and `ffmpeg`. Text, order and highlights are in `video/scenes.js`; the look is in `video/film.html`.

```bash
cd docs/demo/video
npm install
npm run render      # about a minute; writes ../fincrm-demo.mp4
```

`narration/N.flac` is the voice for scene N, counted from 0. After changing a sentence, record it again before rendering. To use a person's voice instead, replace the files.

```bash
uv venv -p 3.12 build-venv
uv pip install -p build-venv/bin/python vieneu mlx-whisper
build-venv/bin/python narrate.py 3 9          # scenes 3 and 9; no numbers records them all
build-venv/bin/python check_narration.py      # words a speech recogniser hears differently
```

The voice is "Mai Anh" of [VieNeu-TTS v3 Turbo](https://github.com/pnnbao97/VieNeu-TTS) (Apache 2.0). It runs on your computer, so the script is sent nowhere; the first run downloads the models. The check needs a Mac with Apple silicon. No two recordings are the same, so record a sentence again when a word is missed.
