import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { parse, csv } from '../data.js';
import { createRankings } from '../rankings.js';

const file = 'web/oracle/history.json';
const readSeals = () => JSON.parse(readFileSync('web/oracle/seals.json', 'utf8'));

// Detect corrections to the archived results or to the input seals instead of
// silently combining old tallies with a different dataset.
function fingerprint(seals, draws) {
  return createHash('sha256')
    .update(JSON.stringify(seals.map(({ id, lines }) => [id, lines])))
    .update(csv(draws))
    .digest('hex');
}

export function bundledHistory(draws) {
  const { fingerprint: saved, series } = JSON.parse(readFileSync(file, 'utf8'));
  const seals = readSeals();
  const n = series.all.count;
  if (draws[n - 1]?.date !== series.all.last || fingerprint(seals, draws.slice(0, n)) !== saved)
    throw new Error('Das Archiv oder die Siegel haben sich geändert. Bitte npm run rankings ausführen.');
  if (draws.length > n) {
    const { append } = createRankings(seals, series);
    draws.slice(n).forEach(append);
  }
  return series;
}

if (import.meta.main) {
  const draws = parse(readFileSync('draws.csv', 'utf8'));
  const seals = readSeals();
  const { series, append } = createRankings(seals);
  for (const [i, draw] of draws.entries()) {
    append(draw);
    if ((i + 1) % 500 === 0) console.log(i + 1, draw.date);
  }
  const checkpoint = { fingerprint: fingerprint(seals, draws), series };
  writeFileSync(file, JSON.stringify(checkpoint, null, 2) + '\n');
  console.log('Ranglisten bis', series.all.last, series.all.count, series.moon.count);
}
