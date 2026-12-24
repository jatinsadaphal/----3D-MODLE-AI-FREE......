// The gaming zone on floor 7, and text that must stay clear of the floor numbers.
// node tools/test_new.mjs <base> <outDir>
import { createRequire } from 'module';
import { execSync } from 'child_process';
import { mkdirSync } from 'fs';
const { chromium } = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright');
const [base, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
});
let fails = 0;
const bad = [];
const ok = (n, p, i = '') => {
  if (!p) fails++;
  console.log(p ? 'pass' : 'FAIL', n, i);
};
const open = async (w, h, phone) => {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: phone, hasTouch: phone });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => bad.push('PAGE ' + e.message));
  p.on('response', (r) => r.status() >= 400 && bad.push(r.status() + ' ' + r.url()));
  return p;
};
{
  const p = await open(1440, 900, false);
  await p.goto(base);
  await p.waitForTimeout(700);
  await p.screenshot({ path: `${out}/home.png` });
  await p.locator('.hero-rung').nth(2).click();
  await p.waitForURL(/\/walk\?level=o6/);
  ok('a click on the building opens the floor', true);
  await p.context().close();
}
for (const [w, h] of [[1920, 1080], [1440, 900], [1280, 720], [1150, 900], [1000, 900], [990, 840], [900, 700], [820, 700], [768, 1024], [390, 844], [320, 630], [844, 390]]) {
  const p = await open(w, h, w < 700);
  await p.goto(base);
  await p.waitForTimeout(500);
  const r = await p.evaluate(() => {
    const nums = [...document.querySelectorAll('.hero-rung')].map((e) => e.getBoundingClientRect());
    const copy = [...document.querySelectorAll('.hero-copy h1, .hero-copy p, .hero-copy a')].flatMap((e) => {
      const g = document.createRange();
      g.selectNodeContents(e);
      return [...g.getClientRects()];
    });
    const hit = (a, q) => a.right > q.left - 4 && a.left < q.right && a.bottom > q.top && a.top < q.bottom;
    return {
      text: copy.some((c) => nums.some((q) => hit(c, q))),
      side: document.documentElement.scrollWidth > innerWidth,
    };
  });
  ok(`${w}x${h} nothing overlaps`, !r.text && !r.side, JSON.stringify(r));
  if (w === 1000) await p.screenshot({ path: `${out}/mid.png` });
  await p.context().close();
}
{
  const p = await open(1440, 900, false);
  const at = (s) =>
    p.waitForFunction((s) => window.__tour?.live.current === s, s, { timeout: 15000 }).then(
      () => true,
      () => false,
    );
  await p.goto(base + '/tour?debug&open=7');
  ok('floor 7 opens', await at('plan'));
  await p.waitForTimeout(700);
  await p.screenshot({ path: `${out}/floor7.png` });
  ok('with the gaming zone in its list', (await p.locator('.plan-panel').innerText()).includes('Games hall'));
  await p.locator('.spot').first().click();
  ok('step into the games hall', await at('room:games'));
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${out}/games.png` });
  await p.getByRole('tab', { name: 'Console and VR lounge' }).click();
  ok('and the console lounge', await at('room:play'));
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${out}/play.png` });
  await p.getByRole('button', { name: 'Back to floor plan' }).click();
  ok('back to the plan', await at('plan'));
  await p.getByRole('button', { name: 'One floor down' }).click();
  await p.waitForTimeout(700);
  ok('floor 6 shows offices again', (await p.locator('.plan-panel').innerText()).includes("Director's cabin") && !(await p.evaluate(() => __tour.s.now.src.src.includes('plan7'))));
  await p.goto(base + '/tour?debug&floor=7&room=play');
  ok('a link opens the lounge', await at('room:play'));
  await p.context().close();
}
ok('no errors', !bad.length, [...new Set(bad)].slice(0, 5).join(' | '));
console.log(fails ? fails + ' FAILED' : 'all passed');
await b.close();
