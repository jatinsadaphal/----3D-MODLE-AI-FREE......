// The 3D building, used the way a visitor would: open a level, read about a place, step inside, walk, ride, take the lift, look at
// a motorcycle, change the light and the style, and go back out.
//   node tools/test_explore.mjs <base> desktop|phone <part> [outDir]     parts: levels, places1, places2, walk, bikes, rest
import { createRequire } from 'module';
import { execSync } from 'child_process';
import { mkdirSync } from 'fs';
const { chromium } = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright');
const [base, kind = 'desktop', part = 'levels', out = 'film-work/check'] = process.argv.slice(2),
  phone = kind === 'phone';
mkdirSync(out, { recursive: true });
const b = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'],
});
const ctx = await b.newContext({
  viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 },
  deviceScaleFactor: phone ? 2 : 1,
  isMobile: phone,
  hasTouch: phone,
  permissions: ['clipboard-read', 'clipboard-write'],
});
const page = await ctx.newPage(),
  bad = [];
page.setDefaultTimeout(9000);
page.on('console', (m) => m.type() === 'error' && bad.push(m.text().slice(0, 200)));
page.on('pageerror', (e) => bad.push('PAGE ' + e.message));
page.on('response', (r) => r.status() >= 400 && bad.push(`${r.status()} ${r.url()}`));
let fails = 0;
const ok = (name, pass, info = '') => {
  if (!pass) fails++;
  console.log(pass ? 'pass' : 'FAIL', name, info);
};
const step = async (name, fn) => {
  try {
    const r = await fn();
    ok(name, r !== false, typeof r === 'string' ? r : '');
  } catch (e) {
    ok(name, false, e.message.split('\n')[0].slice(0, 200));
    await page.screenshot({ path: `${out}/${kind}_${part}_fail${fails}.png` }).catch(() => {});
  }
};
const wait = (ms) => page.waitForTimeout(ms),
  S = (k) => page.evaluate((k) => __prisma.store.getState()[k], k),
  is = (k, v, t = 12000) =>
    page.waitForFunction(([k, v]) => __prisma.store.getState()[k] === v, [k, v], { timeout: t }).then(() => true),
  press = (l) => (phone ? l.tap() : l.click()),
  btn = (name, exact = false) => page.getByRole('button', { name, exact }),
  levels = page.locator('nav[aria-label="Levels of the building"]'),
  side = page.locator('aside.side'),
  stops = page.locator('nav[aria-label="Jump to a spot"]'),
  shot = (n) => page.screenshot({ path: `${out}/${kind}_${n}.png` });
const load = async (q = '') => {
  await page.goto(`${base}/walk?debug&fixed${q}`);
  await page.waitForFunction(() => window.__prisma?.store.getState().ready, null, { timeout: 60000 });
  await wait(700);
};
const still = () => page.waitForFunction(() => !__prisma.r.tween && !__prisma.r.onStairs, null, { timeout: 20000 });
const here = () =>
  page.evaluate(() => {
    const { camera: c, contract, store, r } = __prisma,
      s = store.getState(),
      nav = contract.navOf(s.on);
    return { free: !!nav.nearest(c.position.x, c.position.z, 0.1), eye: +(c.position.y - r.floorNow()).toFixed(2), place: s.place, x: c.position.x, z: c.position.z };
  });
const openLevel = async (name) => press(levels.getByRole('button', { name, exact: false }).first());
const LEVELS = [
  ['Roof garden', 'roof', 1],
  ['Floor 8', 'o8', 7],
  ['Floor 7', 'o7', 7],
  ['Floor 6', 'o6', 7],
  ['Floor 5', 'o5', 7],
  ['Floor 4', 'o4', 7],
  ['Podium', 'l3', 2],
  ['Floor 2', 'l2', 2],
  ['Floor 1', 'l1', 9],
  ['Ground floor', 'g', 13],
  ['Parking', 'park', 1],
];

if (part === 'levels') {
  await load();
  ok('the building is on screen', (await S('mode')) === 'building' && (await page.getByText('Explore the building').isVisible()));
  for (const [name, id, n] of LEVELS)
    await step(`${name} opens and lists ${n}`, async () => {
      await openLevel(name);
      await is('level', id);
      await page.waitForFunction(() => __prisma.world.isOpen(), null, { timeout: 5000 });
      await wait(250);
      const rows = await side.locator('.row').count();
      return rows === n || `${rows} rows` === `${n} rows`;
    });
  await step('back to the whole building', async () => {
    await press(btn('Back to the whole building'));
    await is('mode', 'building');
  });
  await wait(1700);
  await step('touching the building itself opens a level', async () => {
    const at = await page.evaluate(() => {
      const { camera, gl } = __prisma,
        v = camera.position.clone().set(-6, 25, 1.9).project(camera),
        q = gl.domElement.getBoundingClientRect();
      return [q.left + ((v.x + 1) / 2) * q.width, q.top + ((1 - v.y) / 2) * q.height];
    });
    await (phone ? page.touchscreen.tap(...at) : page.mouse.click(...at));
    await is('mode', 'level');
    return `opened ${await S('level')}`;
  });
  await step('Escape closes it', async () => {
    await page.keyboard.press('Escape');
    await is('mode', 'building');
  });
  await step('every level opens again after quick changes of mind', async () => {
    for (const id of ['g', 'o7', 'l2', 'park', 'o5']) {
      await page.evaluate((id) => __prisma.api.open(id), id);
      await wait(180);
    }
    // the floors above are gone, the open one stands where it belongs, and it stays that way
    const right = () => {
      const { store, world } = __prisma,
        { o5, o6 } = world.modules;
      return store.getState().level === 'o5' && world.isOpen() && !o6.group.visible && o5.group.position.y === 0;
    };
    await page.waitForFunction(right, null, { timeout: 8000 });
    await wait(700);
    return page.evaluate(right);
  });
  await shot('level');
}

if (part.startsWith('places')) {
  await load();
  const go = [
    ['Ground floor', 'Glass showroom', 'corner'],
    ['Ground floor', 'Garden court', 'garden'],
    ['Floor 1', 'Shop 1-04', 'shop-f4'],
    ['Floor 2', 'Terrace restaurant', 'dining'],
    ['Podium', 'Sky lounge', 'cafe'],
    ['Floor 8', 'Suite 804', '804'],
    ['Floor 7', 'Games lounge', '704'],
    ['Floor 4', 'Garden wing', 'wing-4'],
    ['Roof garden', 'Roof garden', 'roofgarden'],
    ['Parking', 'Covered parking', 'parking'],
  ];
  for (const [level, name, id] of part.endsWith('1') ? go.slice(0, 5) : part.endsWith('2') ? go.slice(5) : go) {
    await step(`${name}: from the list to standing inside`, async () => {
      await openLevel(level);
      await side.locator('.row', { hasText: name }).first().waitFor();
      await wait(500);
      await press(side.locator('.row', { hasText: name }).first());
      await press(btn('Step inside'));
      await is('mode', 'inside');
      const h = await here();
      return h.place === id && h.free && Math.abs(h.eye - 1.62) < 0.03 && `eye at ${h.eye} m`;
    });
    await step(`${name}: every stop is reached on foot`, async () => {
      const n = await stops.locator('button').count();
      let off = 0;
      for (let i = 0; i < n; i++) {
        await press(stops.locator('button').nth(i));
        off += await page.evaluate(async () => {
          let off = 0;
          await new Promise(requestAnimationFrame);
          while (__prisma.r.tween) {
            await new Promise(requestAnimationFrame);
            const p = __prisma.camera.position,
              s = __prisma.store.getState();
            if (!__prisma.contract.navOf(s.on).nearest(p.x, p.z, 0.12)) off++;
          }
          return off;
        });
        if ((await stops.locator('button').nth(i).getAttribute('aria-pressed')) !== 'true') return false;
      }
      return off === 0 && `${n} stops`;
    });
    await step(`${name}: back out to the open level`, async () => {
      await press(btn(/^Back/));
      await is('mode', 'level');
      await wait(200);
    });
  }
}

if (part === 'walk') {
  await load('&place=garden');
  await is('mode', 'inside');
  for (const id of ['garden', 'shop-g3', 'dining', 'cafe', 'terrace', '802', '804', '704', 'lifts-6', 'open-5', 'wing-8', 'parking'])
    await step(`${id}: random walking stays on open floor`, async () => {
      await page.evaluate((id) => __prisma.r.jump(id), id);
      const r = await page.evaluate(async () => {
        const K = __prisma.r.keys,
          t0 = performance.now();
        let off = 0,
          dist = 0,
          last = null,
          next = 0;
        while (performance.now() - t0 < 2600) {
          await new Promise(requestAnimationFrame);
          if (performance.now() > next) {
            K.clear();
            for (const k of ['w', 'w', 'a', 'd', 'arrowleft', 'arrowright']) if (Math.random() < 0.45) K.add(k);
            K.add('shift');
            next = performance.now() + 220 + Math.random() * 500;
          }
          const p = __prisma.camera.position,
            s = __prisma.store.getState();
          if (!__prisma.contract.navOf(s.on).ok(p.x, p.z)) off++;
          if (last) dist += Math.hypot(p.x - last[0], p.z - last[1]);
          last = [p.x, p.z];
        }
        K.clear();
        return { off, dist };
      });
      return r.off === 0 && r.dist > 0.8 && `${r.dist.toFixed(0)} m`;
    });
  await step('a touch on the floor walks there', async () => {
    await page.evaluate(() => __prisma.r.jump('garden', 'walk'));
    await wait(300);
    const at = await page.evaluate(() => {
      const { camera: c, gl, r, contract } = __prisma,
        nav = contract.navOf('g'),
        q = gl.domElement.getBoundingClientRect();
      for (let d = 6; d > 2; d -= 0.4) {
        const x = c.position.x - Math.sin(r.yaw) * d,
          z = c.position.z - Math.cos(r.yaw) * d;
        if (!nav.ok(x, z)) continue;
        const v = c.position.clone().set(x, r.floorNow(), z).project(c),
          sx = q.left + ((v.x + 1) / 2) * q.width,
          sy = q.top + ((1 - v.y) / 2) * q.height;
        if (document.elementFromPoint(sx, sy)?.tagName === 'CANVAS') return [sx, sy, x, z];
      }
      return null;
    });
    if (!at) return false;
    await (phone ? page.touchscreen.tap(at[0], at[1]) : page.mouse.click(at[0], at[1]));
    await wait(150);
    await still();
    const h = await here();
    return Math.hypot(h.x - at[2], h.z - at[3]) < 0.4;
  });
  await step('the moving stairs carry you up and down', async () => {
    await page.evaluate(() => (__prisma.r.jump('garden', 'stairs'), __prisma.api.ride(0)));
    await wait(300);
    await is('on', 'l1', 25000);
    await still();
    const up = await here();
    await page.evaluate(() => __prisma.api.ride(2));
    await wait(300);
    await is('on', 'l2', 25000);
    await still();
    await page.evaluate(() => __prisma.api.ride(2));
    await wait(300);
    await is('on', 'l1', 25000);
    await still();
    const h = await here();
    return up.eye === 1.62 && h.free && `then in ${h.place}`;
  });
  await step('the lift goes to every level', async () => {
    const to = [];
    for (const [name, id] of LEVELS) {
      await press(btn('Lift', true));
      await press(levels.getByRole('button', { name }).first());
      await is('level', id);
      await page.waitForFunction(() => !__prisma.store.getState().riding);
      const h = await here();
      if (!h.free || Math.abs(h.eye - 1.62) > 0.05) return false;
      to.push(h.place);
    }
    return to.join(' ');
  });
}

if (part === 'bikes') {
  await load();
  await step('the showroom loads and opens', async () => {
    await openLevel('Ground floor');
    await press(side.locator('.row', { hasText: 'Royal Enfield' }));
    await press(btn(/Enter showroom/));
    await is('mode', 'inside', 40000);
    return (await S('place')) === 'showroom';
  });
  const list = await page.evaluate(() => Object.keys(__prisma.store.getState().hall === 'ready' ? __prisma.api.bikes : {}));
  ok('ten motorcycles', list.length === 10, list.length);
  const seen = new Set();
  for (const id of list)
    await step(`${id}: card with its published figures`, async () => {
      await page.evaluate((id) => __prisma.api.look(id), id);
      await is('bike', id);
      const specs = btn('Specifications');
      if (phone && (await specs.getAttribute('aria-expanded')) === 'false') await press(specs);
      const t = await page.locator('main').innerText();
      seen.add(/(Classic 350|Bullet 350|Hunter 350|Himalayan 450|Interceptor 650|Continental GT 650|Super Meteor 650)/.exec(t)?.[1]);
      return t.includes('Engine') && t.includes('cc') && !/₹|price/i.test(t);
    });
  ok('seven models', seen.size === 7, [...seen].join(', '));
  await step('back to walking, then out', async () => {
    await press(btn('Back to showroom', true));
    await is('mode', 'inside');
    await still();
    await press(btn(/^Back/));
    await is('mode', 'level');
  });
}

if (part === 'rest') {
  await load('&place=803&theme=dark&time=20');
  await step('a link opens the suite in its style and hour', async () => {
    await is('mode', 'inside');
    return (await S('theme')) === 'dark' && (await S('hours')) === 20 && (await S('place')) === '803';
  });
  if (phone) await press(btn(/^About/));
  for (const n of ['Warm Executive', 'Minimalist White', 'Dark Modern Studio'])
    await step(`style: ${n}`, async () => {
      await press(page.getByRole('radio', { name: n }));
      await wait(1900);
      return (await page.getByRole('radio', { name: n }).getAttribute('aria-checked')) === 'true';
    });
  await step('sizes, price and availability point to the developer', async () => {
    const t = await side.innerText();
    return (t.match(/Contact developer for details/g) || []).length === 3 && !/sq\.ft|₹/.test(t);
  });
  await step('book a visit knows the unit', async () => {
    await press(side.getByRole('button', { name: 'Book a visit' }));
    const v = await page.locator('dialog select[name=unit]').inputValue();
    await page.keyboard.press('Escape');
    return v === '803';
  });
  await step('share copies a link to this place', async () => {
    await press(btn(/^Share/));
    await wait(300);
    return phone || (await page.evaluate(() => navigator.clipboard.readText())).includes('/walk?place=803');
  });
  if (phone) await press(btn('Hide panel'));
  await step('day and night', async () => {
    await press(btn('Day', true));
    await wait(900);
    const day = await page.evaluate(() => __prisma.rig.lamps);
    await press(btn('Night', true));
    await wait(900);
    const night = await page.evaluate(() => __prisma.rig.lamps);
    return day === 0 && night > 0.99;
  });
  await step('the slider has every hour between', async () => {
    const s = page.getByRole('slider', { name: 'Time of day' });
    await s.focus();
    await s.evaluate((e) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, '15.75');
      e.dispatchEvent(new Event('input', { bubbles: true }));
    });
    return (await page.locator('.timebar').innerText()).includes('3:45 PM');
  });
  for (const [q, place, level] of [
    ['place=G-05', 'shop-g3', 'g'],
    ['floor=7&unit=104', '704', 'o7'],
    ['place=garden&spot=walk', 'garden', 'g'],
    ['level=l3', null, 'l3'],
  ])
    await step(`link ?${q}`, async () => {
      await load(`&${q}`);
      await is('level', level);
      await wait(400);
      return (await S('place')) === place;
    });
  await step('the building shows itself round, and stops at a touch', async () => {
    await load();
    await press(btn('Show me around'));
    await page.waitForFunction(() => __prisma.store.getState().guide?.title === 'The garden court', null, { timeout: 40000 });
    const seen = await page.locator('.guide').innerText();
    const c = [phone ? 195 : 700, 300];
    await (phone ? page.touchscreen.tap(...c) : page.mouse.click(...c));
    await wait(400);
    const on = await S('guide'),
      mode = await S('mode');
    await is('mode', 'inside');
    await still();
    return !on && seen.includes('garden court') && (await here()).free && mode !== 'building';
  });
  await step('without 3D there are pictures instead', async () => {
    await page.goto(`${base}/walk?no3d`);
    await wait(900);
    return (await page.locator('main img').count()) > 3;
  });
}
ok('no console errors', !bad.length, [...new Set(bad)].slice(0, 4).join(' | '));
console.log(fails ? `${fails} FAILED` : 'all passed');
await b.close();
process.exit(fails ? 1 : 0);
