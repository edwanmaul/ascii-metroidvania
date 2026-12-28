// Bundles src/ into the single self-contained ../index.html
//   npm run build        minified
//   npm run build:dev    unminified, for debugging
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const here = path.dirname(fileURLToPath(import.meta.url));
const dev = process.argv.includes('--dev');
const res = await build({
  entryPoints: [path.join(here, 'src/main.js')],
  bundle: true, loader: { '.png': 'dataurl' }, format: 'iife', target: 'es2020', write: false,
  minify: !dev, legalComments: 'none',
});
const js = res.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const html = readFileSync(path.join(here, 'template.html'), 'utf8').replace('/*SCRIPT*/', () => js);
const out = path.join(here, '..', 'index.html');
writeFileSync(out, html);
const gz = gzipSync(Buffer.from(html), { level: 9 }).length;
console.log(`index.html: ${(html.length / 1024).toFixed(1)} kB, ${(gz / 1024).toFixed(1)} kB gzipped${dev ? ' (dev)' : ''}`);
