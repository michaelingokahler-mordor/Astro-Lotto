import { readFileSync as file, writeFileSync, mkdirSync } from 'node:fs';
import { build } from 'esbuild';
import { parse, csv } from './data.js';

const read = (path) => file(path, 'utf8');
const script = await build({
  entryPoints: ['web/main.js'],
  bundle: true,
  write: false,
  minify: true,
  target: 'es2022',
});
const font = file('node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2').toString(
  'base64',
);
const licenses = ['fflate', '@fontsource-variable/dm-sans', 'lucide-static']
  .map((name) => read('node_modules/' + name + '/LICENSE'))
  .join('\n');
// Inline the same vector in the header and the tab icon, including for offline use.
const radar = read('web/radar.svg').trim();
const html = read('web/index.html')
  .replace('<!--RADAR-->', () => radar)
  .replace('RADAR_ICON', () => 'data:image/svg+xml;base64,' + Buffer.from(radar).toString('base64'))
  .replace(
    '/*STYLE*/',
    () =>
      read('web/style.css').replace('FONT_DATA', font) +
      '\n' +
      read('web/astro.css') +
      '\n' +
      read('web/legal.css'),
  )
  .replace('<!--LEGAL-->', () => read('web/legal.html'))
  .replace('<!--ASTRO-->', () => read('web/astro.html'))
  .replace('<!--SKY-->', () => read('web/sky.svg'))
  .replace('<!--ART-->', () => read('web/balls.svg'))
  .replaceAll(/<i data-icon="([\w-]+)"><\/i>/g, (_, icon) =>
    read('node_modules/lucide-static/icons/' + icon + '.svg').replace('<svg', '<svg aria-hidden="true"'),
  )
  .replace('/*APP*/', () => script.outputFiles[0].text.replace(/^[ \t]+$/gm, ''))
  .replace('<!--LICENSES-->', () => '<!--\n' + licenses.replaceAll('--', '–') + '\n-->');
mkdirSync('docs', { recursive: true });
writeFileSync('docs/index.html', html.replace('DRAW_DATA', csv(parse(read('draws.csv')))));
