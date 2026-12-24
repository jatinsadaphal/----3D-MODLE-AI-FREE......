import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { localServer } from './server/local.js';
import { PROJECT } from './src/config/site.js';

// The public address, for link previews and search engines. Cloudflare Pages fills in its own; set SITE_URL for your domain.
const SITE = (process.env.SITE_URL || process.env.CF_PAGES_URL || '').replace(/\/$/, '');

// a short code that changes whenever the pictures or films do; it is added to their addresses
const PICTURES = createHash('md5')
  .update(
    ['public/img/tower_1600.webp', 'public/img/day_1600.webp', 'public/tour/maps.json', 'public/tour/a_1920.mp4']
      .map((f) =>
        existsSync(f) ? `${statSync(f).size}-${createHash('md5').update(readFileSync(f)).digest('hex')}` : '',
      )
      .join(),
  )
  .digest('hex')
  .slice(0, 8);
// the same for the models and light maps of the building and its showroom
const MODELS = createHash('md5')
  .update(
    ['public/models/building', 'public/models/showroom']
      .filter(existsSync)
      .flatMap((d) => readdirSync(d).map((f) => `${d}/${f}`))
      .sort()
      .map((f) => `${f}${statSync(f).size}${statSync(f).mtimeMs}`)
      .join(),
  )
  .digest('hex')
  .slice(0, 8);
const freshPictures = {
  name: 'prisma-fresh-pictures',
  enforce: 'pre',
  transform: (code, id) =>
    /[\\/]src[\\/].*\.jsx$/.test(id) ? code.replace(/\.webp(?=[`'" ])/g, `.webp?v=${PICTURES}`) : null,
};

function pageHead() {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  return {
    name: 'prisma-page-head',
    transformIndexHtml: {
      order: 'pre',
      handler(html, { path }) {
        const text = html.replaceAll('%NAME%', PROJECT.name).replaceAll('%RERA%', PROJECT.rera);
        const title = /<title>(.*?)<\/title>/s.exec(text)?.[1] ?? PROJECT.name;
        const about = /name="description" content="(.*?)"/s.exec(text)?.[1] ?? '';
        const page = `/${path.replace(/^\//, '').replace(/(index)?\.html$/, '')}`;
        const place = {
          '@context': 'https://schema.org',
          '@type': 'Place',
          name: PROJECT.name,
          description: about,
          address: {
            '@type': 'PostalAddress',
            streetAddress: '474/1 AB Road, Rajendra Nagar, Opposite Best Price, Rau',
            addressLocality: 'Indore',
            addressRegion: 'Madhya Pradesh',
            postalCode: '452012',
            addressCountry: 'IN',
          },
          geo: { '@type': 'GeoCoordinates', latitude: PROJECT.lat, longitude: PROJECT.lon },
          hasMap: PROJECT.mapUrl,
          ...(SITE ? { url: SITE } : {}),
        };
        const tags = [
          '<link rel="icon" href="/favicon.svg" type="image/svg+xml" />',
          '<link rel="apple-touch-icon" href="/icon-180.png" />',
          '<link rel="manifest" href="/site.webmanifest" />',
          '<meta name="theme-color" content="#fbf8f2" />',
          `<meta property="og:type" content="website" />`,
          `<meta property="og:title" content="${esc(title)}" />`,
          `<meta property="og:description" content="${esc(about)}" />`,
          `<meta property="og:locale" content="en_IN" />`,
          '<meta name="twitter:card" content="summary_large_image" />',
          ...(SITE
            ? [
                `<link rel="canonical" href="${SITE}${page}" />`,
                `<meta property="og:url" content="${SITE}${page}" />`,
                `<meta property="og:image" content="${SITE}/img/share.jpg" />`,
                '<meta property="og:image:width" content="1200" />',
                '<meta property="og:image:height" content="630" />',
              ]
            : []),
          ...(page === '/'
            ? [`<script type="application/ld+json">${JSON.stringify(place).replace(/</g, '\\u003c')}</script>`]
            : []),
        ];
        return text.replace('<!--head-->', tags.join('\n    '));
      },
    },
  };
}

export default defineConfig(() => ({
  appType: 'mpa',
  plugins: [freshPictures, react(), tailwindcss(), pageHead(), localServer({ root: import.meta.dirname })],
  define: {
    __PICTURES__: JSON.stringify(PICTURES),
    __MODELS__: JSON.stringify(MODELS),
  },
  server: {
    port: 5190,
    strictPort: true,
    watch: { ignored: ['**/film-work/**', '**/public/tour/**', '**/data/**', '**/dist/**'] },
  },
  preview: { port: 5191, strictPort: true },
  build: {
    chunkSizeWarningLimit: 2000,
    rolldownOptions: {
      input: ['index.html', 'tour.html', 'walk.html', 'manage.html', 'privacy.html', 'sheet.html', '404.html'],
    },
  },
}));
