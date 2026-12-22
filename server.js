import { createServer } from 'node:http';
import { readFileSync, writeFileSync, renameSync } from 'node:fs';
import { parse, csv, download, expected } from './data.js';

const template = readFileSync('docs/index.html', 'utf8').replace('data-hosted="no"', 'data-hosted="yes"');
let draws = parse(readFileSync('draws.csv', 'utf8'));
let lastTry = 0,
  pending,
  failed = false;

async function update() {
  lastTry = Date.now();
  try {
    const next = await download(draws);
    if (next.length > draws.length) {
      writeFileSync('draws.csv.new', csv(next));
      renameSync('draws.csv.new', 'draws.csv');
      draws = next;
    }
    failed = false;
    console.log(new Date(), draws.length, 'Ziehungen bis', draws.at(-1).date);
  } catch (error) {
    failed = true;
    console.error(new Date(), error.message);
  } finally {
    pending = null;
  }
}

function check(manual = false) {
  if (
    !pending &&
    Date.now() - lastTry >= (manual ? 60000 : 3600000) &&
    (manual || draws.at(-1).date < expected())
  )
    pending = update();
  return pending;
}
setInterval(check, 15 * 60000);
check();
const port = Number(process.env.PORT || 3000);
createServer(async (req, res) => {
  const path = req.url.split('?')[0];
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (path === '/' || path === '/index.html') {
    check();
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(template.replace(/(<script id="data" type="text\/plain">)[^<]*/, (_, tag) => tag + csv(draws)));
  } else if (path === '/draws.csv') {
    await check(req.method === 'POST');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    if (failed) res.setHeader('X-Update-Failed', 'true');
    res.end(csv(draws));
  } else {
    res.writeHead(404);
    res.end();
  }
}).listen(port, '0.0.0.0', () => console.log('LottoRadar auf Port', port));
