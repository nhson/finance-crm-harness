// Builds ../fincrm-demo.mp4 from scenes.js, film.html, the screens in ../page/img and narration/.
// Needs Google Chrome, ffmpeg and ffprobe.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

process.chdir(import.meta.dirname);
const FPS = 30;
const WORKERS = 4;
const scenes = new Function(`${readFileSync('scenes.js', 'utf8')};return SCENES`)();
const ffmpeg = (...args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args]);

rmSync('build', { recursive: true, force: true });
mkdirSync('build');

// Each scene lasts as long as its sentence, plus a pause; its sound is padded to the same length.
const seconds = scenes.map((scene, i) => {
  const voice = `narration/${i}.flac`;
  const spoken = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', voice]));
  const length = Math.round(Math.max(spoken + 1.5, scene.map ? 6.8 : 5) * FPS) / FPS;
  ffmpeg('-i', voice, '-af', 'adelay=500:all=1,apad', '-t', String(length), '-ar', '48000', '-ac', '2', `build/${i}.wav`);
  return length;
});

// A frame that equals the one before it is not drawn again, only shown for longer.
const frames = scenes.map(() => []);
const errors = [];
const browser = await chromium.launch({ channel: 'chrome' });
let next = 0;
await Promise.all(
  Array.from({ length: WORKERS }, async () => {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    page.on('pageerror', (error) => errors.push(error.message));
    await page.goto(new URL('film.html', import.meta.url).href);
    await page.evaluate(() => Promise.all(['400', '600', '800'].map((weight) => document.fonts.load(`${weight} 30px "Be Vietnam Pro"`, 'Đủ ệ'))));
    while (next < scenes.length) {
      const i = next++;
      await page.evaluate((scene) => load(scene), i);
      let last = '';
      for (let f = 0; f < Math.round(seconds[i] * FPS); f++) {
        const now = await page.evaluate(([scene, t, length]) => JSON.stringify(state(scene, t, length)), [i, f / FPS, seconds[i]]);
        if (now === last) {
          frames[i].at(-1).count++;
          continue;
        }
        last = now;
        await page.evaluate((s) => paint(JSON.parse(s)), now);
        const file = `${i}-${frames[i].length}.jpg`;
        await page.screenshot({ path: `build/${file}`, type: 'jpeg', quality: 95 });
        frames[i].push({ file, count: 1 });
      }
    }
  }),
);
await browser.close();
if (errors.length) throw new Error(`film.html failed: ${errors.join('; ')}`);

const all = frames.flat();
const total = seconds.reduce((sum, s) => sum + s, 0);
// ffmpeg ignores the duration of the last entry unless its file is named once more.
writeFileSync('build/frames.txt', `${all.map(({ file, count }) => `file '${file}'\nduration ${count / FPS}`).join('\n')}\nfile '${all.at(-1).file}'\n`);
writeFileSync('build/sound.txt', scenes.map((_, i) => `file '${i}.wav'`).join('\n'));
ffmpeg(
  '-f', 'concat', '-i', 'build/frames.txt', '-f', 'concat', '-i', 'build/sound.txt',
  '-vf', `fps=${FPS},format=yuv420p`, '-af', 'loudnorm=I=-16:TP=-1.5',
  '-c:v', 'libx264', '-crf', '19', '-preset', 'fast', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000',
  '-t', String(total), '-movflags', '+faststart', '../fincrm-demo.mp4',
);
console.log(`../fincrm-demo.mp4: ${scenes.length} scenes, ${total.toFixed(1)} seconds`);
