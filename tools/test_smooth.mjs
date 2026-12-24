// How smoothly things move: time between frames while scrolling, opening a floor in the tour, turning the building, opening a
// level of it, going into a suite and walking there.
// node tools/test_smooth.mjs <base> [slow]     slow = a processor four times slower
import { createRequire } from 'module';
import { execSync } from 'child_process';
const { chromium } = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright');
const [base, slow] = process.argv.slice(2);
const b = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
});
const open = async (url) => {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  if (slow) await (await p.context().newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await p.goto(base + url);
  return p;
};
const measure = async (p, name, act) => {
  await p.evaluate(() => {
    window.__f = [];
    let last = performance.now();
    const t = (n) => {
      __f.push(n - last);
      last = n;
      window.__on = requestAnimationFrame(t);
    };
    window.__on = requestAnimationFrame(t);
  });
  await act();
  const f = await p.evaluate(() => (cancelAnimationFrame(__on), __f.slice(2)));
  f.sort((x, y) => x - y);
  const over = f.filter((v) => v > 34).length;
  console.log(
    `${name}: middle ${f[f.length >> 1].toFixed(0)} ms, slowest 5% ${f[Math.floor(f.length * 0.95)].toFixed(0)} ms, worst ${f.at(-1).toFixed(0)} ms, ${over} of ${f.length} frames late`,
  );
};
const drag = async (p, x0, x1, y, n = 60) => {
  await p.mouse.move(x0, y);
  await p.mouse.down();
  for (let i = 1; i <= n; i++) {
    await p.mouse.move(x0 + ((x1 - x0) * i) / n, y);
    await p.waitForTimeout(12);
  }
  await p.mouse.up();
};
{
  const p = await open('/');
  await p.waitForTimeout(800);
  await measure(p, 'home, scrolling', async () => {
    for (let i = 0; i < 40; i++) {
      await p.mouse.wheel(0, 150);
      await p.waitForTimeout(16);
    }
  });
  await p.close();
}
{
  const p = await open('/tour?debug&skip');
  await p.waitForFunction(() => window.__tour?.live.current === 'tower');
  await p.waitForTimeout(1200);
  await measure(p, 'tour, floor slides out', async () => {
    await p.locator('.rung').nth(3).click();
    await p.waitForFunction(() => __tour.live.current === 'plan', null, { timeout: 15000 });
  });
  await measure(p, 'tour, zooming', async () => {
    await p.mouse.move(500, 450);
    for (let i = 0; i < 24; i++) {
      await p.mouse.wheel(0, i < 12 ? -120 : 120);
      await p.waitForTimeout(40);
    }
  });
  await p.close();
}
{
  const p = await open('/walk?debug');
  await p.waitForFunction(() => window.__prisma?.store.getState().ready, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  const is = (mode) =>
    p.waitForFunction((m) => __prisma.store.getState().mode === m && !__prisma.r.tween, mode, { timeout: 20000 });
  await measure(p, '3D, turning the building', () => drag(p, 700, 300, 450));
  await measure(p, '3D, a level opens', async () => {
    await p.evaluate(() => __prisma.api.open('o6'));
    await p.waitForTimeout(1600);
  });
  await measure(p, '3D, into a suite', async () => {
    await p.evaluate(() => __prisma.api.enter('604'));
    await is('inside');
  });
  await measure(p, '3D, walking', async () => {
    await p.keyboard.down('w');
    await p.waitForTimeout(1200);
    await p.keyboard.up('w');
  });
  await measure(p, '3D, back out', async () => {
    await p.evaluate(() => __prisma.api.exit());
    await is('level');
  });
  await p.close();
}
await b.close();
