// Exports the README and post media from docs/mockup into docs/screenshots:
// the stills at 2x, and the demo video as demo.mp4 (1920x1080, for posts)
// and demo.gif (for the README). Needs ffmpeg for the video. Run with
// `npm run screenshots`.
const { app, BrowserWindow } = require('electron');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PAGE = path.join(ROOT, 'docs', 'mockup', 'index.html');
const OUT = path.join(ROOT, 'docs', 'screenshots');

// compare shows hero.png, so it comes after it.
const STILLS = ['hero', 'pace', 'limits', 'sessions', 'compare'];
const FPS = 30;

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const run = (contents, code) => contents.executeJavaScript(code);
// Two frames, so what was just drawn is what gets captured.
const painted = (contents) => run(contents, 'new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done(true))))');

async function load(win, view) {
  await win.loadFile(PAGE, { query: { view } });
  for (let attempt = 0; !(await run(win.webContents, 'window.mockupReady?.() ?? false')); attempt += 1) {
    if (attempt === 80) throw new Error('The mockup did not render: ' + view);
    await delay(100);
  }
  await delay(300);
  const { width, height } = await run(win.webContents, 'window.mockupSize()');
  return { x: 0, y: 0, width, height };
}

// Run without blocking the app: a blocking call stopped returning after the
// first of the two.
const ffmpeg = (args) => new Promise((resolve, reject) => {
  const child = spawn('ffmpeg', ['-nostdin', '-y', '-loglevel', 'error', ...args], { stdio: ['ignore', 'inherit', 'inherit'] });
  child.on('error', reject);
  child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error('ffmpeg ended with ' + code))));
});

async function video(win) {
  const rect = await load(win, 'video');
  const duration = await run(win.webContents, 'window.duration');
  const frames = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-plus-frames-'));
  for (let frame = 0; frame < duration * FPS; frame += 1) {
    await run(win.webContents, `window.renderAt(${frame / FPS})`);
    await painted(win.webContents);
    const image = await win.webContents.capturePage(rect);
    fs.writeFileSync(path.join(frames, `frame${String(frame).padStart(4, '0')}.png`), image.toPNG());
  }
  const input = ['-framerate', String(FPS), '-i', path.join(frames, 'frame%04d.png')];
  await ffmpeg([...input, '-vf', 'scale=1920:1080:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-crf', '19', '-preset', 'slow',
    '-movflags', '+faststart', path.join(OUT, 'demo.mp4')]);
  await ffmpeg([...input, '-vf',
    'fps=12,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle',
    '-loop', '0', path.join(OUT, 'demo.gif')]);
  fs.rmSync(frames, { recursive: true });
}

app.commandLine.appendSwitch('force-device-scale-factor', '2');
app.dock?.hide();

app.whenReady().then(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const win = new BrowserWindow({
    show: false,
    width: 1400,
    height: 1000,
    useContentSize: true,
    enableLargerThanScreen: true,
    transparent: true,
    backgroundColor: '#00000000',
    webPreferences: { backgroundThrottling: false },
  });
  win.webContents.on('console-message', (event) => {
    if (event.level === 'error') console.error('mockup: ' + event.message);
  });

  for (const view of STILLS) {
    const rect = await load(win, view);
    await painted(win.webContents);
    fs.writeFileSync(path.join(OUT, view + '.png'), (await win.webContents.capturePage(rect)).toPNG());
    console.log('docs/screenshots/' + view + '.png');
  }
  await video(win);
  console.log('docs/screenshots/demo.mp4\ndocs/screenshots/demo.gif');
  app.quit();
}).catch((error) => {
  console.error(error);
  app.exit(1);
});
