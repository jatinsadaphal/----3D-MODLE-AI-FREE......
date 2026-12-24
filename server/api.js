// The whole server side of the site: enquiries, unit prices and availability, view counts and the owner's sign-in.
//
// It speaks plain web Request/Response and D1-style SQL, so exactly the same code runs
//   - on Cloudflare Pages, through functions/api/[[path]].js with a D1 database
//   - on this computer, through server/local.js with a SQLite file (data/site.db)
import { THEMES } from '../src/config/site.js';
import { SPACES } from '../src/config/units.js';

const TABLES = [
  `CREATE TABLE IF NOT EXISTS leads (id TEXT PRIMARY KEY, created INTEGER NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL, visit TEXT NOT NULL, unit TEXT NOT NULL DEFAULT '', style TEXT NOT NULL DEFAULT '', message TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'new', remark TEXT NOT NULL DEFAULT '')`,
  `CREATE INDEX IF NOT EXISTS leads_created ON leads (created DESC)`,
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS hits (day TEXT NOT NULL, kind TEXT NOT NULL, item TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, kind, item))`,
  `CREATE TABLE IF NOT EXISTS limits (bucket TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL)`,
];
export const LEAD_STATUS = ['new', 'called', 'visited', 'booked', 'closed'];
export const UNIT_STATUS = ['', 'available', 'hold', 'sold'];
const HIT_KINDS = ['page', 'floor', 'unit', 'style', 'room', 'action'];
const CODES = new Set(SPACES.map((s) => s.code));
const SESSION_HOURS = 12;

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...headers,
    },
  });
const fail = (status, error, fields) => json({ error, ...(fields ? { fields } : {}) }, status);

// ---- small helpers
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha = async (text) => hex(await crypto.subtle.digest('SHA-256', enc.encode(text)));
async function sign(secret, text) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, [
    'sign',
  ]);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(text)));
}
function same(a, b) {
  // compares every character, so the time taken says nothing about where two values differ
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
const clean = (v, max) =>
  String(v ?? '')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '')
    .trim()
    .slice(0, max);
export function mobile(v) {
  const digits = String(v ?? '')
    .replace(/[\s\-().]/g, '')
    .replace(/^(\+?91|0)(?=[6-9]\d{9}$)/, '');
  return /^[6-9]\d{9}$/.test(digits) ? `+91${digits}` : null;
}
const istDay = (ms) => new Date(ms + 5.5 * 3600e3).toISOString().slice(0, 10);

async function body(request, limit = 8000) {
  if (!/^application\/json/i.test(request.headers.get('content-type') || '')) return null;
  const text = await request.text();
  if (text.length > limit) return null;
  try {
    const v = JSON.parse(text);
    return v && typeof v === 'object' && !Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}

// ---- sign-in
const secretOf = (env) => sha(`session:${env.ADMIN_PASSWORD}`);
async function signedIn(request, env, now) {
  if (!env.ADMIN_PASSWORD) return false;
  const m = /(?:^|;\s*)prisma_session=(\d+)\.([0-9a-f]{64})/.exec(request.headers.get('cookie') || '');
  if (!m || +m[1] < now) return false;
  return same(m[2], await sign(await secretOf(env), m[1]));
}
const cookie = (request, value, age) =>
  `prisma_session=${value}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${age}${new URL(request.url).protocol === 'https:' ? '; Secure' : ''}`;
// changes are only accepted from pages of this same site
function ownPage(request) {
  const origin = request.headers.get('origin');
  return !!origin && origin === new URL(request.url).origin;
}

// ---- limits: at most `max` calls per `mins` from one address. Only a scrambled, daily-changing form of the address is kept.
async function tooMany(db, request, env, now, name, max, mins) {
  const ip = request.headers.get('cf-connecting-ip') || request.headers.get('x-local-ip') || 'unknown';
  const bucket = `${name}:${(await sha(`${istDay(now)}|${env.ADMIN_PASSWORD || 'site'}|${ip}`)).slice(0, 24)}`;
  const row = await db
    .prepare(
      `INSERT INTO limits (bucket, n, until) VALUES (?1, 1, ?2)
       ON CONFLICT (bucket) DO UPDATE SET n = CASE WHEN until < ?3 THEN 1 ELSE n + 1 END, until = CASE WHEN until < ?3 THEN ?2 ELSE until END RETURNING n`,
    )
    .bind(bucket, now + mins * 60e3, now)
    .first();
  if (Math.random() < 0.02) await db.prepare('DELETE FROM limits WHERE until < ?1').bind(now).run();
  return row.n > max;
}

// ---- what the owner can change
async function readSite(db) {
  const row = await db.prepare(`SELECT value FROM settings WHERE key = 'site'`).first();
  const v = row ? JSON.parse(row.value) : {};
  return { contact: v.contact || {}, rates: v.rates || {}, units: v.units || {} };
}
function checkSite(input) {
  const errors = {};
  const contact = {};
  for (const k of ['phone', 'whatsapp']) {
    const raw = clean(input.contact?.[k], 24);
    if (!raw) continue;
    const m = mobile(raw);
    if (m) contact[k] = m;
    else errors[k] = 'Enter a 10-digit mobile number';
  }
  const email = clean(input.contact?.email, 120);
  if (email) {
    if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) contact.email = email;
    else errors.email = 'Enter a full email address';
  }
  const rates = {};
  for (const t of THEMES) {
    const raw = input.rates?.[t.id];
    if (raw === undefined || raw === null || raw === '') continue;
    const n = Number(raw);
    if (Number.isInteger(n) && n >= 0 && n <= 50000) rates[t.id] = n;
    else errors[`rate_${t.id}`] = 'Enter whole rupees, up to 50,000';
  }
  const units = {};
  for (const [code, u] of Object.entries(input.units || {})) {
    if (!CODES.has(code) || !u || typeof u !== 'object') continue;
    const status = UNIT_STATUS.includes(u.status) ? u.status : '';
    const whole = (v) => (v === undefined || v === null || v === '' ? null : Number(v));
    const price = whole(u.price);
    const area = whole(u.area); // carpet area in sq.ft., from the approved plan
    if (price !== null && !(Number.isInteger(price) && price > 0 && price <= 1e10)) {
      errors[`unit_${code}`] = 'Enter the price in whole rupees';
      continue;
    }
    if (area !== null && !(Number.isInteger(area) && area > 0 && area <= 200000)) {
      errors[`unit_${code}`] = 'Enter the carpet area in whole sq.ft.';
      continue;
    }
    if (status || price || area)
      units[code] = { ...(status ? { status } : {}), ...(price ? { price } : {}), ...(area ? { area } : {}) };
  }
  return { errors, site: { contact, rates, units } };
}

function checkVisit(input, now) {
  const fields = {};
  const name = clean(input.name, 80);
  const phone = mobile(input.phone);
  const visit = clean(input.date, 10);
  if (name.length < 2) fields.name = 'Enter your name';
  if (!phone) fields.phone = 'Enter a 10-digit mobile number';
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(visit) ||
    Number.isNaN(Date.parse(visit)) ||
    visit < istDay(now) ||
    visit > istDay(now + 366 * 864e5)
  )
    fields.date = 'Choose a date from today, within a year';
  const unit = clean(input.unit, 8);
  const style = clean(input.style, 12);
  return {
    fields,
    lead: {
      name,
      phone,
      visit,
      unit: CODES.has(unit) ? unit : '',
      style: THEMES.some((t) => t.id === style) ? style : '',
      message: clean(input.message, 600),
    },
  };
}

let ready = new WeakMap();
async function open(db) {
  if (!ready.has(db))
    ready.set(
      db,
      (async () => {
        for (const t of TABLES) await db.prepare(t).run();
      })(),
    );
  try {
    await ready.get(db);
  } catch (e) {
    ready.delete(db);
    throw e;
  }
}

export async function api(request, { db, env = {}, now = Date.now(), later = () => {} }) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api\/?/, '').replace(/\/$/, '');
  const method = request.method;
  if (!db) return fail(503, 'Online booking is not open yet. Please try again later.');

  try {
    await open(db);

    // ---------------------------------------------------------------- for every visitor
    if (path === 'site' && method === 'GET')
      return json(await readSite(db), 200, { 'Cache-Control': 'public, max-age=30' });

    if (path === 'visits' && method === 'POST') {
      if (!ownPage(request)) return fail(403, 'Please send this form from the website itself.');
      const input = await body(request);
      if (!input) return fail(400, 'The form could not be read. Reload the page and try again.');
      if (clean(input.website, 50)) return json({ ok: true }, 201); // a hidden field people never see; only robots fill it
      const { fields, lead } = checkVisit(input, now);
      if (Object.keys(fields).length) return fail(422, 'Please check the highlighted fields.', fields);
      if (await tooMany(db, request, env, now, 'visit', 6, 60))
        return fail(429, 'That is a lot of requests from one connection. Please try again in an hour.');
      const twin = await db
        .prepare(`SELECT id FROM leads WHERE phone = ?1 AND visit = ?2 AND unit = ?3 AND created > ?4`)
        .bind(lead.phone, lead.visit, lead.unit, now - 600e3)
        .first();
      const id = twin?.id || crypto.randomUUID();
      if (!twin) {
        await db
          .prepare(
            `INSERT INTO leads (id, created, name, phone, visit, unit, style, message) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`,
          )
          .bind(id, now, lead.name, lead.phone, lead.visit, lead.unit, lead.style, lead.message)
          .run();
        // optional: pass each enquiry on to a sheet, CRM or messaging tool the owner has chosen
        if (/^https:\/\//.test(env.LEAD_WEBHOOK || ''))
          later(
            fetch(env.LEAD_WEBHOOK, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ id, received: new Date(now).toISOString(), ...lead }),
            }).catch(() => {}),
          );
      }
      return json({ ok: true, ref: id.slice(0, 6).toUpperCase() }, 201);
    }

    if (path === 'track' && method === 'POST') {
      const input = await body(request, 3000);
      if (!input || !Array.isArray(input.events) || !ownPage(request)) return fail(400, 'Nothing to count.');
      if (await tooMany(db, request, env, now, 'track', 240, 10)) return json({ ok: true });
      const day = istDay(now);
      for (const e of input.events.slice(0, 20)) {
        if (!Array.isArray(e) || !HIT_KINDS.includes(e[0]) || !/^[a-z0-9_-]{1,24}$/i.test(String(e[1]))) continue;
        await db
          .prepare(
            `INSERT INTO hits (day, kind, item, n) VALUES (?1, ?2, ?3, 1) ON CONFLICT (day, kind, item) DO UPDATE SET n = n + 1`,
          )
          .bind(day, e[0], String(e[1]))
          .run();
      }
      return json({ ok: true });
    }

    // ---------------------------------------------------------------- for the owner
    if (path === 'session') {
      if (method === 'GET') return json({ signedIn: await signedIn(request, env, now), setUp: !!env.ADMIN_PASSWORD });
      if (!ownPage(request)) return fail(403, 'Sign in from the website itself.');
      if (method === 'DELETE') return json({ ok: true }, 200, { 'Set-Cookie': cookie(request, '', 0) });
      if (method === 'POST') {
        if (!env.ADMIN_PASSWORD || env.ADMIN_PASSWORD.length < 10)
          return fail(
            503,
            'No owner password is set yet. Add ADMIN_PASSWORD (10 characters or more) as README.md explains.',
          );
        if (await tooMany(db, request, env, now, 'signin', 8, 15))
          return fail(429, 'Too many tries. Wait 15 minutes and try again.');
        const input = await body(request, 1000);
        if (!input || !same(await sha(String(input.password ?? '')), await sha(env.ADMIN_PASSWORD)))
          return fail(401, 'That password is not right.');
        const until = String(now + SESSION_HOURS * 3600e3);
        return json({ ok: true }, 200, {
          'Set-Cookie': cookie(request, `${until}.${await sign(await secretOf(env), until)}`, SESSION_HOURS * 3600),
        });
      }
    }

    if (/^(leads|insights|settings)(\/|$)/.test(path)) {
      if (!(await signedIn(request, env, now))) return fail(401, 'Please sign in.');
      if (method !== 'GET' && !ownPage(request)) return fail(403, 'Changes are only accepted from the website itself.');

      if (path === 'leads' && method === 'GET') {
        const { results } = await db
          .prepare(
            `SELECT id, created, name, phone, visit, unit, style, message, status, remark FROM leads ORDER BY created DESC LIMIT 2000`,
          )
          .all();
        return json({ leads: results });
      }
      const id = /^leads\/([0-9a-f-]{36})$/.exec(path)?.[1];
      if (id && method === 'PATCH') {
        const input = await body(request);
        if (!input || (input.status !== undefined && !LEAD_STATUS.includes(input.status)))
          return fail(400, 'That status is not known.');
        const row = await db.prepare(`SELECT status, remark FROM leads WHERE id = ?1`).bind(id).first();
        if (!row) return fail(404, 'This enquiry no longer exists.');
        const next = {
          status: input.status ?? row.status,
          remark: input.remark === undefined ? row.remark : clean(input.remark, 1000),
        };
        await db
          .prepare(`UPDATE leads SET status = ?2, remark = ?3 WHERE id = ?1`)
          .bind(id, next.status, next.remark)
          .run();
        return json({ ok: true, ...next });
      }
      if (id && method === 'DELETE') {
        await db.prepare(`DELETE FROM leads WHERE id = ?1`).bind(id).run();
        return json({ ok: true });
      }
      if (path === 'settings' && method === 'PUT') {
        const input = await body(request, 30000);
        if (!input) return fail(400, 'The settings could not be read.');
        const { errors, site } = checkSite(input);
        if (Object.keys(errors).length) return fail(422, 'Please check the highlighted fields.', errors);
        await db
          .prepare(`INSERT INTO settings (key, value) VALUES ('site', ?1) ON CONFLICT (key) DO UPDATE SET value = ?1`)
          .bind(JSON.stringify(site))
          .run();
        return json(site);
      }
      if (path === 'insights' && method === 'GET') {
        const days = Math.min(90, Math.max(7, Number(url.searchParams.get('days')) || 30));
        const from = istDay(now - (days - 1) * 864e5);
        const { results: totals } = await db
          .prepare(
            `SELECT kind, item, SUM(n) AS n FROM hits WHERE day >= ?1 GROUP BY kind, item ORDER BY n DESC LIMIT 400`,
          )
          .bind(from)
          .all();
        const { results: daily } = await db
          .prepare(`SELECT day, SUM(n) AS n FROM hits WHERE day >= ?1 AND kind = 'page' GROUP BY day ORDER BY day`)
          .bind(from)
          .all();
        const { results: leads } = await db
          .prepare(`SELECT status, COUNT(*) AS n FROM leads WHERE created >= ?1 GROUP BY status`)
          .bind(Date.parse(`${from}T00:00:00+05:30`))
          .all();
        return json({ days, from, today: istDay(now), totals, daily, leads });
      }
    }
    return fail(404, 'Nothing here.');
  } catch (e) {
    console.error('api', method, path, e);
    return fail(500, 'Something went wrong on our side. Please try again.');
  }
}

export function forgetTables() {
  ready = new WeakMap();
}
