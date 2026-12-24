// How long the 3D building takes to open, what it downloads, and how heavy the picture is. node tools/test_load.mjs <base> [phone]
import { createRequire } from 'module';
import { execSync } from 'child_process';
const { chromium } = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright');
setTimeout(() => {
  console.log('not ready after 80 s');
  process.exit(1);
}, 80000);
const b = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
});
const phone = process.argv[3] === 'phone';
const p = await (
  await b.newContext(
    phone
      ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
      : { viewport: { width: 1200, height: 760 } },
  )
).newPage();
let bytes = 0;
p.on('response', async (r) => (bytes += +(r.headers()['content-length'] || 0) || (await r.body().catch(() => '')).length));
p.on('pageerror', (e) => console.log('ERR', e.message));
const t = Date.now();
await p.goto(`${process.argv[2]}/walk?debug`);
await p.waitForFunction(() => window.__prisma?.store.getState().ready, null, { timeout: 78000 });
console.log(`ready in ${((Date.now() - t) / 1000).toFixed(1)} s`);
await p.waitForTimeout(1500);
const { calls, triangles, programs } = await p.evaluate(async () => {
  const { info } = __prisma.gl;
  // one whole frame, shadows and finishing passes included
  info.autoReset = false;
  info.reset();
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const o = { calls: info.render.calls, triangles: info.render.triangles, programs: info.programs.length };
  info.autoReset = true;
  return o;
});
console.log(`${(bytes / 1048576).toFixed(1)} MB downloaded`);
console.log(`${calls} draw calls and ${triangles} triangles in about one frame, ${programs} programs`);
process.exit(0);
