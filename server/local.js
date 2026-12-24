// Runs the real API on this computer, inside `npm run dev` and `npm run preview`, with a SQLite file as the database.
// Also sends the headers from public/_headers in preview, so what you test here is what Cloudflare will serve.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

// the few D1 calls server/api.js uses, on top of Node's own SQLite
export function sqlite(file) {
  if (file !== ':memory:') mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL');
  // D1 numbers its parameters ?1 ?2; SQLite takes the same numbers as names
  const args = (list) => Object.fromEntries(list.map((v, i) => [`?${i + 1}`, v]));
  const statement = (sql, list = []) => ({
    bind: (...v) => statement(sql, v),
    first: async () => db.prepare(sql).get(args(list)) ?? null,
    all: async () => ({ results: db.prepare(sql).all(args(list)) }),
    run: async () => db.prepare(sql).run(args(list)),
  });
  return { prepare: (sql) => statement(sql), close: () => db.close() };
}

function readVars(file) {
  if (!existsSync(file)) {
    writeFileSync(
      file,
      `# Settings for this computer only. Cloudflare has its own (see README.md). Never share this file.\nADMIN_PASSWORD=${randomBytes(9).toString('base64url')}\n`,
    );
    console.log(`\n  Made ${path.basename(file)} with a new password for /manage on this computer.\n`);
  }
  return Object.fromEntries(
    readFileSync(file, 'utf8')
      .split(/\r?\n/)
      .map((l) => /^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/.exec(l))
      .filter(Boolean)
      .map((m) => [m[1], m[2].replace(/^(["'])(.*)\1$/, '$2')]),
  );
}

function headerRules(file) {
  const rules = [];
  if (existsSync(file))
    for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
      if (/^\S/.test(line) && !line.startsWith('#'))
        rules.push({
          match: new RegExp(
            `^${line
              .trim()
              .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
              .replace(/\*/g, '.*')}$`,
          ),
          set: [],
        });
      else if (/^\s+\S/.test(line) && rules.length) {
        const i = line.indexOf(':');
        rules.at(-1).set.push([line.slice(0, i).trim(), line.slice(i + 1).trim()]);
      }
    }
  return rules;
}

export function localServer({ root = process.cwd() } = {}) {
  let db, env, api;
  const start = async (load) => {
    env ??= {
      ...readVars(path.join(root, '.dev.vars')),
      ...(process.env.ADMIN_PASSWORD ? { ADMIN_PASSWORD: process.env.ADMIN_PASSWORD } : {}),
    };
    db ??= sqlite(process.env.SITE_DB || path.join(root, 'data', 'site.db'));
    api ??= (await load()).api;
  };
  const handle = (load) => async (req, res, next) => {
    if (!req.url.startsWith('/api')) return next();
    try {
      await start(load);
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const headers = new Headers();
      for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
      headers.set('x-local-ip', req.socket.remoteAddress || 'local');
      const out = await api(
        new Request(`http://${req.headers.host}${req.url}`, {
          method: req.method,
          headers,
          body: chunks.length ? Buffer.concat(chunks) : undefined,
        }),
        { db, env },
      );
      res.statusCode = out.status;
      out.headers.forEach((v, k) => res.setHeader(k, v));
      res.end(Buffer.from(await out.arrayBuffer()));
    } catch (e) {
      console.error(e);
      res.statusCode = 500;
      res.end('{"error":"The local server stopped on an error."}');
    }
  };
  const load = () => import('./api.js');
  return {
    name: 'prisma-local-server',
    configureServer(server) {
      server.middlewares.use(handle(load));
    },
    configurePreviewServer(server) {
      const rules = headerRules(path.join(root, 'dist', '_headers'));
      server.middlewares.use((req, res, next) => {
        const p = req.url.split('?')[0];
        for (const r of rules) if (r.match.test(p)) for (const [k, v] of r.set) res.setHeader(k, v);
        // the same tidy addresses Cloudflare Pages uses: /tour serves tour.html
        if (/^\/(tour|walk|manage|privacy|sheet)$/.test(p)) req.url = req.url.replace(p, `${p}.html`);
        next();
      });
      server.middlewares.use(handle(load));
      return () =>
        server.middlewares.use((req, res, next) => {
          const file = path.join(root, 'dist', decodeURIComponent(req.url.split('?')[0]));
          if (existsSync(file) || req.url === '/') return next();
          res.statusCode = 404;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(readFileSync(path.join(root, 'dist', '404.html')));
        });
    },
  };
}
