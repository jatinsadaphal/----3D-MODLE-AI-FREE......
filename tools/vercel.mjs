// Makes vercel-site/, the folder that is uploaded to Vercel: npm run vercel
// Vercel's free plan takes at most 100 MB, so the 4K films stay out, the HD ones are packed tighter and the 4K pictures go as WebP.
import { build } from 'esbuild';
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';

const OUT = 'vercel-site', FILMS = 'film-work/vercel-films-27', STILLS = 'film-work/vercel-stills';
if (!existsSync('dist/index.html')) throw new Error('run npm run build first');
for (const d of [FILMS, STILLS]) mkdirSync(d, { recursive: true });
const run = (args) => new Promise((ok, no) => spawn('ffmpeg', args, { stdio: 'inherit' }).on('close', (c) => (c ? no(new Error('ffmpeg failed')) : ok())));
const newer = (a, b) => existsSync(a) && statSync(a).mtimeMs > statSync(b).mtimeMs;
const todo = readdirSync('dist/tour').filter((f) => f.endsWith('_1920.mp4') && !newer(`${FILMS}/${f}`, `public/tour/${f}`));
const lane = async () => {
  for (let f; (f = todo.shift()); ) {
    const back = f.includes('_back'), take = f.replace(/(_back)?_1920\.mp4$/, '');
    await run(['-hide_banner', '-loglevel', 'error', '-y', '-framerate', '30', '-start_number', '0', '-i', `film-work/frames/${take}/%04d.jpg`, '-an', '-vf', `scale=1920:1080:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p${back ? ',reverse' : ''}`, '-c:v', 'libx264', '-preset', 'slower', '-crf', back ? '28.5' : '27.5', '-profile:v', 'high', '-g', '60', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart', `${FILMS}/${f}`]);
  }
};
const pics = readdirSync('dist/tour').filter((f) => /(_3840|_hd\d)\.jpg$/.test(f) && !newer(`${STILLS}/${f.replace('.jpg', '.webp')}`, `public/tour/${f}`));
const picLane = async () => {
  for (let f; (f = pics.shift()); ) await run(['-hide_banner', '-loglevel', 'error', '-y', '-i', `dist/tour/${f}`, '-c:v', 'libwebp', '-quality', '78', '-compression_level', '5', `${STILLS}/${f.replace('.jpg', '.webp')}`]);
};
await Promise.all([lane(), lane(), picLane(), picLane()]);

// keep .vercel, which remembers which project this folder belongs to
for (const f of ['public', 'api', 'vercel.json', 'package.json']) rmSync(`${OUT}/${f}`, { recursive: true, force: true });
cpSync('dist', `${OUT}/public`, { recursive: true, filter: (f) => !/_3840\.mp4\.\d+$|_1920\.mp4$|(_3840|_hd\d)\.jpg$|_headers$|_routes\.json$/.test(f) });
for (const d of [FILMS, STILLS]) cpSync(d, `${OUT}/public/tour`, { recursive: true });
writeFileSync(`${OUT}/public/tour/parts.json`, '{"webp":true}');
await build({ entryPoints: ['server/vercel.js'], outfile: `${OUT}/api/index.js`, bundle: true, platform: 'node', format: 'esm', target: 'node20', logLevel: 'error' });
writeFileSync(`${OUT}/package.json`, JSON.stringify({ name: 'prisma-business-centre', private: true, type: 'module' }, null, 2));

const headers = [];
for (const line of readFileSync('public/_headers', 'utf8').split(/\r?\n/)) {
  if (/^\//.test(line)) headers.push({ source: line.trim().replace('*', '(.*)'), headers: [] });
  else if (line.trim()) { const i = line.indexOf(':'); headers.at(-1).headers.push({ key: line.slice(0, i).trim(), value: line.slice(i + 1).trim() }); }
}
// a demo link, not the official site: search engines stay out until this line goes
headers.push({ source: '/(.*)', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] });
writeFileSync(`${OUT}/vercel.json`, JSON.stringify({ $schema: 'https://openapi.vercel.sh/vercel.json', framework: null, buildCommand: '', installCommand: '', outputDirectory: 'public', cleanUrls: true, regions: ['bom1'], headers, rewrites: [{ source: '/api/:path*', destination: '/api/index?path=:path*' }] }, null, 2));
const size = (d) => readdirSync(d, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? size(`${d}/${e.name}`) : statSync(`${d}/${e.name}`).size), 0);
const mb = (size(`${OUT}/public`) + size(`${OUT}/api`)) / 1e6;
console.log(`${OUT} is ready, ${mb.toFixed(1)} MB`); if (mb > 97) { console.error('Too big for the free plan (100 MB)'); process.exit(1); }
