// Bundles src/ into the single self-contained ../index.html
//   npm run build        minified
//   npm run build:dev    unminified, for debugging
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { build } from 'esbuild';

const here = path.dirname(fileURLToPath(import.meta.url));
const dev = process.argv.includes('--dev');
const res = await build({
  entryPoints: [path.join(here, 'src/main.js')],
  // Ship only the sampled parts of the two original paintings.
  plugins: [{
    name: 'cathedral-plates',
    setup(builder) {
      builder.onLoad({ filter: /inkwraith\.png$/ }, async ({path: file}) => {
        const contents = await sharp(file).webp({quality:88}).toBuffer();
        return {contents:'data:image/webp;base64,'+contents.toString('base64'),loader:'text'};
      });
      builder.onLoad({ filter: /[\\/]cathedral[\\/](title|cathedral)\.jpg$/ }, async ({path: file}) => {
        const portrait = path.basename(file) === 'title.jpg';
        const contents = await sharp(file)
          .extract({left:0, top:portrait?258:0, width:1600, height:portrait?458:530})
          .resize(portrait?400:480, portrait?128:160, {fit:'fill'})
          .webp({quality:90}).toBuffer();
        return {contents:'data:image/webp;base64,'+contents.toString('base64'),loader:'text'};
      });
    },
  }],
  bundle: true, loader: { '.png': 'dataurl' }, format: 'iife', target: 'es2020', write: false,
  minify: !dev, legalComments: 'none',
});
const js = res.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const html = readFileSync(path.join(here, 'template.html'), 'utf8').replace('/*SCRIPT*/', () => js);
const out = path.join(here, '..', 'index.html');
writeFileSync(out, html);
const gz = gzipSync(Buffer.from(html), { level: 9 }).length;
console.log(`index.html: ${(html.length / 1024).toFixed(1)} kB, ${(gz / 1024).toFixed(1)} kB gzipped${dev ? ' (dev)' : ''}`);
