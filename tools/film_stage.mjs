// Builds a frozen copy of the film stage and serves it on port 5192, so edits to the site cannot disturb a render.
import { build, preview } from 'vite'; import react from '@vitejs/plugin-react'; import tailwindcss from '@tailwindcss/vite';
const common = { configFile: false, logLevel: 'error', plugins: [react(), tailwindcss()], build: { outDir: 'film-work/stage', emptyOutDir: true, copyPublicDir: false, chunkSizeWarningLimit: 9000, rolldownOptions: { input: 'film.html' } } };
if (!process.argv.includes('--serve-only')) { await build(common); const { cpSync } = await import('fs'); for (const d of ['tex', 'draco', 'models']) cpSync(`public/${d}`, `film-work/stage/${d}`, { recursive: true }); }
await preview({ ...common, preview: { port: 5192, strictPort: true } }); console.log('film stage on 5192');
