// Bundles src/ into single self-contained HTML files:
//   ../index.html            the original look, Indonesian
//   ../codex-sanguine.html   Edwan's title screen, cathedral background and Ink-Wraith sprite, English
//   npm run build        minified
//   npm run build:dev    unminified, for debugging
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const here = path.dirname(fileURLToPath(import.meta.url));
const dev = process.argv.includes('--dev');

// the original build never loads the images
const noArt = {
  name: 'no-art',
  setup(b) { b.onResolve({ filter: /\/assets\.js$/ }, () => ({ path: path.join(here, 'src/assets-none.js') })); },
};

async function bundle({ codex, out, title, lang }) {
  const res = await build({
    entryPoints: [path.join(here, 'src/main.js')],
    bundle: true, format: 'iife', target: 'es2020', write: false,
    minify: !dev, legalComments: 'none',
    define: { __CODEX__: String(codex) },
    loader: { '.jpg': 'dataurl', '.png': 'dataurl' },
    plugins: codex ? [] : [noArt],
  });
  const js = res.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
  let html = readFileSync(path.join(here, 'template.html'), 'utf8').replace('/*SCRIPT*/', () => js);
  if (codex) {
    html = html.replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`).replace('<html lang=id>', `<html lang=${lang}>`)
      .replace('Game ini butuh JavaScript.', 'This game needs JavaScript.');
  }
  writeFileSync(path.join(here, '..', out), html);
  const gz = gzipSync(Buffer.from(html), { level: 9 }).length;
  console.log(`${out}: ${(html.length / 1024).toFixed(1)} kB, ${(gz / 1024).toFixed(1)} kB gzipped${dev ? ' (dev)' : ''}`);
}

await bundle({ codex: false, out: 'index.html' });
await bundle({ codex: true, out: 'codex-sanguine.html', title: 'Codex Sanguine', lang: 'en' });
