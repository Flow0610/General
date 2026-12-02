// HTML 페이지를 프레임 단위로 캡처해 ffmpeg 로 MP4(영상만)를 만든다.
// node render.js page.html out.mp4 video <duration> <fps>
// node render.js page.html outdir stills <t1,t2,...>
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

(async () => {
  const [page_, out, mode, arg, fpsArg] = process.argv.slice(2);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  await page.goto('file://' + path.resolve(page_));
  await page.evaluate(async () => { await document.fonts.ready; });
  await page.evaluate(() => Promise.all([...document.fonts].map((f) => f.load())));

  if (mode === 'stills') {
    fs.mkdirSync(out, { recursive: true });
    const ts = arg.split(',').map(Number);
    for (let i = 0; i < ts.length; i++) {
      await page.evaluate((t) => window.seek(t), ts[i]);
      await page.screenshot({ path: path.join(out, `s${String(i).padStart(2, '0')}_${ts[i].toFixed(2)}.png`) });
    }
    await browser.close();
    return;
  }

  const dur = Number(arg), fps = Number(fpsArg || 30);
  const n = Math.ceil(dur * fps);
  const ff = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps),
    '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p',
    '-r', String(fps), out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  for (let i = 0; i < n; i++) {
    await page.evaluate((t) => window.seek(t), i / fps);
    const buf = await page.screenshot({ type: 'jpeg', quality: 93 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    if (i % 300 === 0) console.error(`  frame ${i}/${n} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
  }
  ff.stdin.end();
  await new Promise((r) => ff.on('close', r));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
