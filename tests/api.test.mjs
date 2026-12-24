// npm test: checks the server side on an empty database held in memory
import test from 'node:test';
import assert from 'node:assert/strict';
import { api, mobile } from '../server/api.js';
import { sqlite } from '../server/local.js';

const HOST = 'https://prisma.test';
const PASSWORD = 'a-long-test-password';
const setup = (env = { ADMIN_PASSWORD: PASSWORD }) => {
  const db = sqlite(':memory:');
  let now = Date.parse('2026-12-21T10:00:00+05:30');
  let session = '';
  const passed = [];
  const call = async (
    method,
    path,
    data,
    { origin = HOST, ip = '1.2.3.4', cookie = session, type = 'application/json' } = {},
  ) => {
    const headers = {
      'cf-connecting-ip': ip,
      ...(origin ? { origin } : {}),
      ...(cookie ? { cookie } : {}),
      ...(data !== undefined ? { 'content-type': type } : {}),
    };
    const res = await api(
      new Request(`${HOST}/api/${path}`, {
        method,
        headers,
        body: data === undefined ? undefined : typeof data === 'string' ? data : JSON.stringify(data),
      }),
      { db, env, now, later: (p) => passed.push(p) },
    );
    const set = res.headers.get('set-cookie');
    return { status: res.status, set, body: await res.json() };
  };
  return {
    db,
    call,
    passed,
    skip: (ms) => (now += ms),
    signIn: async () => {
      const r = await call('POST', 'session', { password: PASSWORD });
      session = r.set.split(';')[0];
      return r;
    },
    signOut: () => (session = ''),
  };
};
const visit = (over = {}) => ({
  name: 'Asha Verma',
  phone: '98260 12345',
  date: '2026-12-24',
  unit: '604',
  style: 'warm',
  message: 'Need parking for 3 cars',
  ...over,
});

test('mobile numbers', () => {
  for (const v of ['9826012345', '+91 98260 12345', '91-9826012345', '09826012345', '(98260) 12345'])
    assert.equal(mobile(v), '+919826012345', v);
  for (const v of ['12345', '5826012345', '98260123456', '', null, 'abc']) assert.equal(mobile(v), null, String(v));
});

test('an enquiry is stored and only the owner can read it', async () => {
  const s = setup();
  const r = await s.call('POST', 'visits', visit());
  assert.equal(r.status, 201);
  assert.match(r.body.ref, /^[0-9A-F]{6}$/);
  assert.equal((await s.call('GET', 'leads')).status, 401);
  await s.signIn();
  const { body } = await s.call('GET', 'leads');
  assert.equal(body.leads.length, 1);
  assert.deepEqual(
    { ...body.leads[0], id: 0, created: 0 },
    {
      id: 0,
      created: 0,
      name: 'Asha Verma',
      phone: '+919826012345',
      visit: '2026-12-24',
      unit: '604',
      style: 'warm',
      message: 'Need parking for 3 cars',
      status: 'new',
      remark: '',
    },
  );
});

test('bad enquiries are refused with a reason for each field', async () => {
  const s = setup();
  const r = await s.call('POST', 'visits', visit({ name: 'A', phone: '123', date: '2026-12-20' }));
  assert.equal(r.status, 422);
  assert.deepEqual(Object.keys(r.body.fields).sort(), ['date', 'name', 'phone']);
  assert.equal((await s.call('POST', 'visits', 'not json')).status, 400);
  assert.equal((await s.call('POST', 'visits', visit(), { type: 'text/plain' })).status, 400);
  assert.equal((await s.call('POST', 'visits', visit({ message: 'x'.repeat(9000) }))).status, 400);
  assert.equal((await s.call('POST', 'visits', visit(), { origin: 'https://evil.test' })).status, 403);
  assert.equal((await s.call('POST', 'visits', visit({ unit: '999', style: '<b>' }))).status, 201);
  await s.signIn();
  const { leads } = (await s.call('GET', 'leads')).body;
  assert.equal(leads[0].unit + leads[0].style, '');
});

test('robots, double clicks and floods', async () => {
  const s = setup();
  assert.equal((await s.call('POST', 'visits', visit({ website: 'http://spam' }))).status, 201);
  const a = await s.call('POST', 'visits', visit());
  const b = await s.call('POST', 'visits', visit());
  assert.equal(a.body.ref, b.body.ref);
  for (let i = 0; i < 4; i++)
    assert.equal((await s.call('POST', 'visits', visit({ phone: `982601230${i}` }))).status, 201);
  assert.equal((await s.call('POST', 'visits', visit({ phone: '9826012399' }))).status, 429);
  assert.equal((await s.call('POST', 'visits', visit({ phone: '9826012399' }), { ip: '5.6.7.8' })).status, 201);
  s.skip(61 * 60e3);
  assert.equal((await s.call('POST', 'visits', visit({ phone: '9826012398' }))).status, 201);
  await s.signIn();
  assert.equal((await s.call('GET', 'leads')).body.leads.length, 7);
});

test('sign-in', async () => {
  const s = setup();
  assert.equal((await s.call('POST', 'session', { password: 'wrong' })).status, 401);
  const r = await s.signIn();
  assert.match(r.set, /HttpOnly; SameSite=Strict; Max-Age=43200; Secure/);
  assert.equal((await s.call('GET', 'session')).body.signedIn, true);
  const until = /=(\d+)\./.exec(r.set)[1];
  assert.equal(
    (await s.call('GET', 'leads', undefined, { cookie: `prisma_session=${+until + 1}.${'0'.repeat(64)}` })).status,
    401,
    'made-up cookie',
  );
  s.skip(12.1 * 3600e3);
  assert.equal((await s.call('GET', 'leads')).status, 401, 'expired');
  for (let i = 0; i < 9; i++) await s.call('POST', 'session', { password: 'guess' }, { ip: '9.9.9.9' });
  assert.equal(
    (await s.call('POST', 'session', { password: PASSWORD }, { ip: '9.9.9.9' })).status,
    429,
    'locked out after many tries',
  );
  const none = setup({});
  assert.equal((await none.call('POST', 'session', { password: '' })).status, 503);
  assert.equal((await none.call('GET', 'leads', undefined, { cookie: r.set.split(';')[0] })).status, 401);
});

test('the owner updates an enquiry, prices and contact details', async () => {
  const s = setup();
  await s.call('POST', 'visits', visit());
  await s.signIn();
  const { id } = (await s.call('GET', 'leads')).body.leads[0];
  assert.equal(
    (await s.call('PATCH', `leads/${id}`, { status: 'called', remark: 'Coming with partner' })).body.remark,
    'Coming with partner',
  );
  assert.equal((await s.call('PATCH', `leads/${id}`, { status: 'visited' })).body.remark, 'Coming with partner');
  assert.equal((await s.call('PATCH', `leads/${id}`, { status: 'nonsense' })).status, 400);
  assert.equal(
    (await s.call('PATCH', `leads/${id}`, { status: 'called' }, { origin: 'https://evil.test' })).status,
    403,
  );
  const bad = await s.call('PUT', 'settings', {
    contact: { phone: '12', email: 'x' },
    rates: { warm: -4 },
    units: { 604: { price: 1.5 }, 'G-05': { area: -3 } },
  });
  assert.deepEqual(Object.keys(bad.body.fields).sort(), ['email', 'phone', 'rate_warm', 'unit_604', 'unit_G-05']);
  const good = await s.call('PUT', 'settings', {
    contact: { phone: '9826012345' },
    rates: { warm: 1700 },
    units: {
      604: { status: 'sold' },
      401: { status: 'available', price: 4800000 },
      101: { status: 'sold' },
      402: { status: 'odd' },
      301: { status: 'available', price: 100 }, // there is no such unit, so this must not be saved
      'G-05': { area: 420 }, // a carpet area from the approved plan
      '3-01': { area: '', price: '' },
    },
  });
  assert.deepEqual(good.body, {
    contact: { phone: '+919826012345' },
    rates: { warm: 1700 },
    units: { 401: { status: 'available', price: 4800000 }, 604: { status: 'sold' }, 'G-05': { area: 420 } },
  });
  s.signOut();
  assert.deepEqual((await s.call('GET', 'site')).body, good.body);
  assert.equal((await s.call('PUT', 'settings', {})).status, 401);
  await s.signIn();
  assert.equal((await s.call('DELETE', `leads/${id}`)).status, 200);
  assert.equal((await s.call('GET', 'leads')).body.leads.length, 0);
});

test('view counts hold no personal data', async () => {
  const s = setup();
  await s.call('POST', 'track', {
    events: [['page', 'home'], ['unit', '604'], ['unit', '604'], ['bogus', 'x'], ['unit', '<script>'], 'junk'],
  });
  s.skip(864e5);
  await s.call('POST', 'track', { events: [['page', 'tour']] });
  await s.signIn();
  const { body } = await s.call('GET', 'insights?days=30');
  assert.deepEqual(body.totals, [
    { kind: 'unit', item: '604', n: 2 },
    { kind: 'page', item: 'home', n: 1 },
    { kind: 'page', item: 'tour', n: 1 },
  ]);
  assert.equal(body.daily.length, 2);
  assert.ok(!JSON.stringify(await s.db.prepare('SELECT * FROM limits').all()).includes('1.2.3.4'));
});

test('enquiries are passed on only when a web address is set', async () => {
  const seen = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (u, o) => (seen.push([u, JSON.parse(o.body)]), new Response('ok'));
  try {
    const s = setup({ ADMIN_PASSWORD: PASSWORD, LEAD_WEBHOOK: 'https://hooks.test/abc' });
    await s.call('POST', 'visits', visit());
    await Promise.all(s.passed);
    assert.equal(seen[0][0], 'https://hooks.test/abc');
    assert.equal(seen[0][1].phone, '+919826012345');
    const t = setup();
    await t.call('POST', 'visits', visit());
    assert.equal(seen.length, 1);
  } finally {
    globalThis.fetch = real;
  }
});

test('no database', async () => {
  const r = await api(new Request(`${HOST}/api/site`), {});
  assert.equal(r.status, 503);
});
