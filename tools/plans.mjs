// Pictures of every level from above for the unit sheets, and the outline of each unit in them. Needs the film stage:
//   node tools/film_stage.mjs   (in another window), then   node tools/plans.mjs
import { createRequire } from 'module';
import { execSync } from 'child_process';
import { writeFileSync, mkdirSync } from 'fs';
import { FLOOR_LEVELS } from '../src/config/site.js';
const { chromium } = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright');
const SIZE = { width: 1600, height: 720 },
  plans = {};
mkdirSync('film-work/plans', { recursive: true });
const b = await chromium.launchPersistentContext(process.env.PROFILE || 'film-work/profile', {
  channel: 'chrome',
  headless: true,
  viewport: SIZE,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'],
});
const page = await b.newPage();
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
for (const [slot, levels] of [
  [6, ['g', 'l1', 'l2', 'l3', 'o6']],
  [7, ['o7']],
]) {
  await page.goto(`${process.env.FILM || 'http://localhost:5192'}/film.html?slot=${slot}&theme=warm`);
  await page.waitForFunction(() => window.__filmReady, null, { timeout: 240000 });
  for (const id of levels) {
    const { pic, places } = await page.evaluate((id) => __film.level(id), id),
      img = id === 'o6' ? 'plan_office' : id === 'o7' ? 'plan_games' : `plan_${id}`;
    writeFileSync(`film-work/plans/${img}.jpg`, Buffer.from(pic.split(',')[1], 'base64'));
    if (id === 'o6')
      for (const n of FLOOR_LEVELS)
        plans[`o${n}`] = { img, w: 1600, h: 720, places: Object.fromEntries(Object.entries(places).map(([c, p]) => [n + c.slice(1), p])) };
    else plans[id] = { img, w: 1600, h: 720, places };
    console.log(id, Object.keys(places).length, 'units');
  }
}
writeFileSync('src/config/plans.json', JSON.stringify(plans));
await b.close();
