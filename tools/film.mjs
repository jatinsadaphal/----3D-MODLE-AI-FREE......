// Saves stills, takes and hover maps from the film stage (needs `node tools/film_stage.mjs` running).
//   node tools/film.mjs stills <outDir> <width> [names]              the still pictures + maps.json
//   node tools/film.mjs zoom   <outDir> <width> [names]              sharp pieces and wide views for zooming
//   node tools/film.mjs strip  <outDir> <width> <take> <count>       a few frames of a take, to look at
//   node tools/film.mjs take   <outDir> <width> <take> [fps] [from] [to]   every frame of a take, numbered
import { createRequire } from 'module'; import { execSync } from 'child_process'; import { mkdirSync, writeFileSync, existsSync } from 'fs';
const { chromium } = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright');
const [job, out, width, take, a4, a5, a6] = process.argv.slice(2), w = +width, h = Math.round((w * 9) / 16); mkdirSync(out, { recursive: true });
// one browser profile for every job, so the graphics card keeps the shaders it has compiled and the stage is up in seconds
const b = await chromium.launchPersistentContext(process.env.PROFILE || 'film-work/profile', { channel: 'chrome', headless: true, viewport: { width: w, height: h }, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'] }), page = await b.newPage();
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message)); page.on('console', (m) => m.type() === 'error' && console.log('ERROR', m.text().slice(0, 300)));
const T0 = Date.now(); await page.goto(`${process.env.FILM || 'http://localhost:5192'}/film.html?slot=${process.env.SLOT || 6}&theme=${process.env.THEME || 'warm'}`); await page.waitForFunction(() => window.__filmReady, null, { timeout: 300000 }); console.log('stage ready in', ((Date.now() - T0) / 1000).toFixed(1), 's');
const save = (f, d) => writeFileSync(f, Buffer.from(d.split(',')[1], 'base64')), t0 = Date.now();
if (job === 'stills') { for (const s of take ? take.split(',') : ['aerial', 'tower', 'plan', 'lounge', 'cabin', 'meeting', 'showroom', 'cafe', 'garden', 'day']) save(`${out}/${s}.jpg`, await page.evaluate((s) => __film.still(s), s)); writeFileSync(`${out}/maps.json`, JSON.stringify(await page.evaluate(() => __film.maps()))); }
if (job === 'zoom') {      // four overlapping sharp pieces and one wider view of each still, for zooming in and out on the page
  for (const s of take ? take.split(',') : ['tower', 'plan', 'lounge', 'cabin', 'meeting', 'showroom', 'cafe']) {
    for (let i = 0; i < 4; i++) save(`${out}/${s}_hd${i}.jpg`, await page.evaluate(([s, i]) => __film.still(s, 0.97, { k: 7 / 4, x: i % 2 ? 3 / 7 : -3 / 7, y: i > 1 ? -3 / 7 : 3 / 7 }), [s, i]));
    if (!/^plan/.test(s)) save(`${out}/${s}_wide.jpg`, await page.evaluate(([s, k]) => __film.still(s, 0.97, { k: 1 / k }), [s, s === 'tower' ? 1.8 : 1.6])); console.log(s, ((Date.now() - t0) / 1000).toFixed(0) + ' s');
  }
}
if (job === 'strip') { const n = +a4; await page.evaluate((t) => __film.begin(t), take); for (let i = 0; i < n; i++) save(`${out}/${take}_${String(i).padStart(2, '0')}.jpg`, await page.evaluate(([t, i, n]) => __film.frame(t, i, n, 0.85), [take, i, n])); }
if (job === 'take') {
  const fps = +(a4 || 30), secs = await page.evaluate((t) => __film.secs[t], take), n = secs * fps, from = +(a5 || 0), to = Math.min(n, +(a6 || n)); await page.evaluate((t) => __film.begin(t), take);
  for (let i = 0; i < to; i++) { const d = await page.evaluate(([t, i, n, k]) => { const f = __film.frame(t, i, n, 0.97); return k ? f : null; }, [take, i, n, i >= from]); if (d) save(`${out}/${String(i).padStart(4, '0')}.jpg`, d); if (i % 30 === 29) console.log(take, i + 1, '/', n, ((Date.now() - t0) / 1000).toFixed(0) + ' s'); }
}
console.log('done', job, take || '', ((Date.now() - t0) / 1000).toFixed(1) + ' s', existsSync(out)); await b.close();
