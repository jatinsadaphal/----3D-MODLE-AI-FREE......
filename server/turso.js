// The few database calls server/api.js uses, sent to a Turso (hosted SQLite) database over its web address.
const typed = (v) =>
  v === null || v === undefined
    ? { type: 'null' }
    : typeof v === 'number'
      ? Number.isInteger(v)
        ? { type: 'integer', value: String(v) }
        : { type: 'float', value: v }
      : { type: 'text', value: String(v) };
const plain = (c) => (c.type === 'null' ? null : c.type === 'integer' ? Number(c.value) : c.value);

export function turso(address, token) {
  const url = `${address.replace(/^libsql:/, 'https:').replace(/\/$/, '')}/v2/pipeline`;
  const run = async (sql, args) => {
    const r = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requests: [{ type: 'execute', stmt: { sql, args: args.map(typed) } }, { type: 'close' }],
      }),
    });
    if (!r.ok) throw new Error(`database answered ${r.status}`);
    const [first] = (await r.json()).results;
    if (first.type !== 'ok') throw new Error(first.error?.message || 'database error');
    const { cols, rows } = first.response.result;
    return rows.map((row) => Object.fromEntries(row.map((c, i) => [cols[i].name, plain(c)])));
  };
  const statement = (sql, args = []) => ({
    bind: (...v) => statement(sql, v),
    first: async () => (await run(sql, args))[0] ?? null,
    all: async () => ({ results: await run(sql, args) }),
    run: async () => void (await run(sql, args)),
  });
  return { prepare: (sql) => statement(sql) };
}
