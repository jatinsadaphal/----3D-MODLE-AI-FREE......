// Writes the home page's words into dist/index.html, so it shows at once and search engines can read it. Part of `npm run build`.
import { readFileSync, writeFileSync } from 'node:fs';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { createServer } from 'vite';

const vite = await createServer({ server: { middlewareMode: true, watch: null }, appType: 'custom', logLevel: 'error' });
try {
  const { default: Home } = await vite.ssrLoadModule('/src/home/Home.jsx');
  const html = renderToString(createElement(Home));
  const page = readFileSync('dist/index.html', 'utf8');
  if (!page.includes('<!--app-->')) throw new Error('dist/index.html has no place for the page');
  writeFileSync('dist/index.html', page.replace('<!--app-->', () => html));
  console.log(`home page written ahead of time, ${Math.round(html.length / 1024)} KB`);
} finally {
  await vite.close();
}
