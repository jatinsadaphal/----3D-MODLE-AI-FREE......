// Vercel runs this for every /api/ address. vercel.json passes the rest of the address in ?path=
import { api } from './api.js';
import { turso } from './turso.js';

let db;
async function handle(request) {
  const env = process.env;
  const address = env.TURSO_DATABASE_URL;
  if (address && env.TURSO_AUTH_TOKEN) db ??= turso(address, env.TURSO_AUTH_TOKEN);
  const url = new URL(request.url, `https://${request.headers.get('host')}`);
  const path = url.searchParams.get('path');
  if (path !== null) {
    url.pathname = `/api/${path}`;
    url.searchParams.delete('path');
  }
  // the visitor's address comes from Vercel itself, never from what the visitor sends
  const headers = new Headers(request.headers);
  headers.delete('cf-connecting-ip');
  headers.set('x-local-ip', request.headers.get('x-real-ip') || 'unknown');
  const body = ['GET', 'HEAD'].includes(request.method) ? undefined : await request.arrayBuffer();
  const waiting = [];
  const out = await api(new Request(url, { method: request.method, headers, body }), {
    db,
    env,
    later: (p) => waiting.push(p),
  });
  await Promise.allSettled(waiting);
  return out;
}
export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
