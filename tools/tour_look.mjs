// Pictures of the tour at rest and in motion, for looking at by eye. node tools/tour_look.mjs <base> <outDir>
import { createRequire } from 'module'; import { execSync } from 'child_process'; import { mkdirSync } from 'fs';
const { chromium } = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright'), [base, out] = process.argv.slice(2); mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const run = async (n, w, h, phone) => { const p = await (await b.newContext({ viewport: { width: w, height: h }, isMobile: phone, hasTouch: phone })).newPage(), shot = (k) => p.screenshot({ path: `${out}/${n}_${k}.png` }), at = (s) => p.waitForFunction((s) => window.__tour?.live.current === s, s, { timeout: 20000 });
  await p.goto(base + '/tour?debug&skip'); await at('tower'); await p.waitForTimeout(900); await shot('tower');
  if (phone) await p.locator('.floor[data-plan=true]').nth(4).tap({ force: true }).catch(() => {}); else await p.locator('.rung').nth(4).hover(); await p.waitForTimeout(500); await shot('hover');
  if (phone) await p.getByRole('button', { name: /Slide this floor/ }).click(); else await p.locator('.rung').nth(4).click(); await p.waitForTimeout(1500); await shot('slide'); await at('plan'); await p.waitForTimeout(700); await shot('plan');
  if (!phone) { for (let i = 0; i < 4; i++) { await p.keyboard.press('-'); await p.waitForTimeout(150); } await p.waitForTimeout(900); await shot('plan_out'); } await p.close(); };
await Promise.all([run('desk', 1440, 900, false), run('phone', 390, 844, true), run('mid', 990, 840, false)]); await b.close(); console.log('done');
