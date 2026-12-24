// Cloudflare Pages runs this for every /api/ address. DB is the D1 database, ADMIN_PASSWORD and LEAD_WEBHOOK are settings.
import { api } from '../../server/api.js';

export const onRequest = ({ request, env, waitUntil }) => api(request, { db: env.DB, env, later: (p) => waitUntil(p) });
