import { readFileSync as file, writeFileSync, mkdirSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { build } from 'esbuild';
import { parse, csv } from './data.js';
import { bundledHistory } from './scripts/ranking-history.js';

const read = (path) => file(path, 'utf8');
const draws = parse(read('draws.csv'));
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
const sealData = deflateRawSync(file('web/oracle/seals.json'), { level: 9 }).toString('base64');
const displayFont = (style) =>
  file(
    'node_modules/@fontsource/cormorant-garamond/files/cormorant-garamond-latin-600-' + style + '.woff2',
  ).toString('base64');
const licenses = ['@fontsource/cormorant-garamond', 'fflate', '@fontsource-variable/dm-sans', 'lucide-static']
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
      read('web/tip-balls.css') +
      '\n' +
      read('web/astro.css') +
      '\n' +
      read('web/legal.css') +
      '\n' +
      read('web/oracle/panel.css')
        .replace('FONT_R', displayFont('normal'))
        .replace('FONT_I', displayFont('italic')) +
      '\n' +
      read('web/oracle/rankings.css'),
  )
  .replace('<!--LEGAL-->', () => read('web/legal.html'))
  .replace('<!--ORACLE-->', () => read('web/oracle/panel.html').replace('SEALS_DATA', sealData))
  .replace('<!--RANKINGS-->', () =>
    read('web/oracle/rankings.html').replace('RANK_HISTORY', JSON.stringify(bundledHistory(draws))),
  )
  .replace('<!--ASTRO-->', () => read('web/astro.html'))
  .replaceAll('<!--BALL_LEGEND-->', read('web/ball-legend.html').trim())
  .replace('<!--SKY-->', () => read('web/sky.svg'))
  .replace('<!--ART-->', () => read('web/balls.svg'))
  .replaceAll(/<i data-icon="([\w-]+)"><\/i>/g, (_, icon) =>
    read('node_modules/lucide-static/icons/' + icon + '.svg').replace('<svg', '<svg aria-hidden="true"'),
  )
  .replace('/*APP*/', () => script.outputFiles[0].text.replace(/^[ \t]+$/gm, ''))
  .replace('<!--LICENSES-->', () => '<!--\n' + licenses.replaceAll('--', '–') + '\n-->');
mkdirSync('docs', { recursive: true });
writeFileSync('docs/index.html', html.replace('DRAW_DATA', csv(draws)));
