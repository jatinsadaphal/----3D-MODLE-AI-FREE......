// Opens the packed site the way a visitor does: node tools/vercel_check.mjs [https://live-link]   (no link = vercel-site/ on this computer)
import { createRequire } from 'node:module'; import { execSync } from 'node:child_process'; import { createServer } from 'node:http'; import { existsSync, readFileSync, mkdirSync, statSync } from 'node:fs'; import { extname } from 'node:path';
const { chromium } = createRequire(execSync('npm root -g').toString().trim() + '/x.js')('playwright');
let base = process.argv[2]?.replace(/\/$/, ''), srv; const shots = 'film-work/vercel-check'; mkdirSync(shots, { recursive: true });
if (!base) {
  const root = 'vercel-site/public', conf = JSON.parse(readFileSync('vercel-site/vercel.json')), fn = await import('../vercel-site/api/index.js');
  const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
  srv = createServer(async (q, r) => {
    const u = new URL(q.url, 'http://x'); for (const h of conf.headers) if (new RegExp('^' + h.source + '$').test(u.pathname)) for (const { key, value } of h.headers) if (!/Transport/.test(key)) r.setHeader(key, value);
    if (u.pathname.startsWith('/api/')) { const body = await new Promise((ok) => { const b = []; q.on('data', (d) => b.push(d)).on('end', () => ok(Buffer.concat(b))); }); u.searchParams.set('path', u.pathname.slice(5)); const o = await fn[q.method](new Request(`http://localhost:5197/api/index${u.search}`, { method: q.method, headers: { ...q.headers }, body: body.length ? body : undefined })); r.writeHead(o.status, Object.fromEntries(o.headers)); return r.end(await o.text()); }
    let f = root + decodeURIComponent(u.pathname); if (f.endsWith('/')) f += 'index.html'; if ((!existsSync(f) || statSync(f).isDirectory()) && existsSync(f + '.html')) f += '.html';
    if (!existsSync(f) || statSync(f).isDirectory()) { r.writeHead(404, { 'Content-Type': 'text/html' }); return r.end(readFileSync(root + '/404.html')); }
    r.writeHead(200, { 'Content-Type': T[extname(f)] || 'application/octet-stream' }); r.end(readFileSync(f));
  }).listen(5197); base = 'http://localhost:5197';
}
const br = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu'] }); let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'BAD ', m); };
const visit = async (path, w, h, touch, act) => {
  const c = await br.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch }), p = await c.newPage(), errs = [], kinds = {};
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/api\/|503/.test(m.text() + m.location().url) && errs.push(m.text() + ' ' + m.location().url)); p.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('/api/')) errs.push(r.status() + ' ' + r.url()); const x = extname(new URL(r.url()).pathname); kinds[x] = (kinds[x] || 0) + 1; });
  const t = Date.now(); const r = await p.goto(base + path, { waitUntil: 'load', timeout: 45000 }); let note = ''; try { note = (await act?.(p)) || ''; } catch (e) { errs.push('act: ' + e.message.split('\n')[0]); }
  await p.screenshot({ path: `${shots}/${(path.slice(1) || 'home').replace(/\W/g, '_')}_${w}.jpg`, type: 'jpeg', quality: 80 }); say(r.status() === 200 && !errs.length, `${path} ${w}px ${((Date.now() - t) / 1000).toFixed(0)} s ${JSON.stringify(kinds)} ${note} ${errs.slice(0, 4).join(' | ')}`); await c.close();
};
const quiet = (ms) => async (p) => { await p.waitForLoadState('networkidle', { timeout: ms }).catch(() => {}); await p.waitForTimeout(2500); };
const form = async (p) => { const F = p.locator('form').last(); await F.getByLabel('Name').fill('Test Visitor'); await F.getByLabel('Mobile number').fill('9000000001'); await F.getByLabel('Visit date').fill(new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10)); await F.getByRole('button', { name: 'Request a site visit' }).click(); await p.waitForTimeout(2500); return 'form says: ' + ((await F.locator('[role=alert]').allInnerTexts()).join(' ') || (await p.getByText('Your visit is requested').count() ? 'requested' : 'NOTHING')).slice(0, 140); };
await Promise.all([visit('/', 1440, 900, false, form), visit('/', 390, 844, true, quiet(9000)), visit('/privacy', 390, 844, true, quiet(5000)), visit('/manage', 1440, 900, false, quiet(5000))]);
await Promise.all([visit('/walk', 1440, 900, false, quiet(25000)), visit('/tour', 1920, 1080, false, quiet(15000))]); await visit('/walk', 390, 844, true, quiet(25000));
const no = await fetch(base + '/nothing-here'); say(no.status === 404, 'unknown page gives 404'); const h = await fetch(base + '/'); say(/noindex/.test(h.headers.get('x-robots-tag')) && h.headers.get('content-security-policy'), 'noindex and security headers'); const a = await fetch(base + '/api/leads'); say(a.status >= 400, `enquiries are not public (${a.status})`);
await br.close(); srv?.close(); console.log(bad ? `${bad} problems` : 'all passed');
