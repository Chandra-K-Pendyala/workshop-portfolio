import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const root = path.dirname(fileURLToPath(import.meta.url));

// The real profile (name, career, contact) lives in content/, a separate private repo.
// Without it, the site builds from the sample in content.example/.
const privateContent = path.join(root, 'content');
const contentDir = fs.existsSync(path.join(privateContent, 'site.ts'))
  ? privateContent
  : path.join(root, 'content.example');

// Model files keep fixed names, so their URLs carry a content hash: a new export is never served from an old cache.
function modelVersion() {
  const hash = createHash('sha256');
  const dir = path.join(root, 'public', 'models', 'rbd');
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => !f.startsWith('.')).sort() : [];
  for (const f of files) {
    hash.update(f);
    hash.update(fs.readFileSync(path.join(dir, f)));
  }
  return hash.digest('hex').slice(0, 10);
}

type Meta = { title: string; description: string; url: string; author: string; /** Share image in the content folder, served at the site root. */ image?: string };
const meta = JSON.parse(fs.readFileSync(path.join(contentDir, 'meta.json'), 'utf8')) as Meta;

/**
 * Fills the site-wide placeholders in index.html and adds the share image tags. Per-page titles,
 * descriptions and canonical URLs are written by the prerenderer (scripts/prerender.mjs).
 */
function siteMeta(values: Meta): Plugin {
  const escape = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const imagePath = values.image ? path.join(contentDir, values.image) : '';
  const hasImage = Boolean(imagePath && fs.existsSync(imagePath));
  return {
    name: 'site-meta',
    transformIndexHtml(html) {
      const filled = html.replace(/%META_([A-Z]+)%/g, (_, key: string) => {
        const value = values[key.toLowerCase() as keyof Meta];
        return value === undefined ? '' : escape(String(value));
      });
      const imageUrl = hasImage ? new URL(path.basename(imagePath), values.url).href : '';
      const share = [
        `<meta name="twitter:card" content="${hasImage ? 'summary_large_image' : 'summary'}" />`,
        ...(hasImage
          ? [
              `<meta property="og:image" content="${escape(imageUrl)}" />`,
              '<meta property="og:image:width" content="1200" />',
              '<meta property="og:image:height" content="630" />',
              `<meta property="og:image:alt" content="${escape(values.title)}" />`,
              `<meta name="twitter:image" content="${escape(imageUrl)}" />`,
            ]
          : []),
      ].join('\n    ');
      return filled.replace('</head>', `    ${share}\n  </head>`);
    },
    generateBundle(options) {
      // The client build only: the server bundle for prerendering needs no copy.
      if (hasImage && !options.dir?.includes('dist-ssr')) {
        this.emitFile({ type: 'asset', fileName: path.basename(imagePath), source: fs.readFileSync(imagePath) });
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), siteMeta(meta)],
  define: {
    __MODEL_VERSION__: JSON.stringify(modelVersion()),
    __BUILD_YEAR__: JSON.stringify(new Date().getFullYear()),
  },
  resolve: {
    alias: {
      '@content': contentDir,
      '@': path.join(root, 'src'),
    },
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1800,
  },
});
