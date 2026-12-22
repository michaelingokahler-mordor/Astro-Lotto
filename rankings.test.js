import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from './data.js';
import { moonAt } from './astro.js';
import { oracle } from './oracle.js';
import { createRankings, historicalAngle, rankSeals } from './rankings.js';
import { bundledHistory } from './scripts/ranking-history.js';
import seals from './web/oracle/seals.json' with { type: 'json' };
import checkpoint from './web/oracle/history.json' with { type: 'json' };

const draws = parse(readFileSync('draws.csv', 'utf8')).slice(0, checkpoint.series.all.count);
const sabnock = seals.find((item) => item.id === 43);
const six = { date: '2026-12-23', numbers: [8, 18, 32, 40, 42, 43], extra: 6 };

test('Historische Mond-Drehung zur Berliner Ziehungszeit im Sommer und Winter', () => {
  for (const utc of ['2026-06-13T17:25:00Z', '2026-12-23T17:25:00Z']) {
    assert.equal(historicalAngle(utc.slice(0, 10)), +moonAt(new Date(utc)).toFixed(3));
  }
  assert.equal(historicalAngle('1955-10-09'), null);
});

test('Nur Mittwoch und Samstag zählen für den direkten Vergleich, jede Ziehung nur einmal', () => {
  const { series, fixed, append } = createRankings([sabnock]);
  const sunday = { date: '1955-10-09', numbers: fixed[0] };
  append(sunday);
  append(six);
  append(six);
  append(sunday);
  assert.equal(series.all.count, 2);
  assert.equal(series.all.first, sunday.date);
  assert.equal(series.weekly.count, 1);
  assert.equal(series.moon.count, 1);
  assert.equal(series.moon.first, six.date);
  // Die Superzahl 6 zählt nicht als Treffer im festen Tipp.
  assert.deepEqual(series.all.hits[0], [1, 0, 0, 0, 0, 0, 1]);
  assert.deepEqual(series.weekly.hits[0], [1, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(series.moon.hits[0], [0, 0, 0, 0, 0, 0, 1]);
  assert.deepEqual(series.moon.highlights, [
    { index: 0, date: six.date, tip: six.numbers, matched: six.numbers },
  ]);
});

test('Gleiche Punktzahl ergibt gleiche Plätze und alle vier Wertungen zählen exakt', () => {
  const stats = {
    hits: [
      [0, 1, 1, 2, 1, 0, 0],
      [1, 1, 0, 0, 1, 1, 1],
      [0, 0, 3, 1, 0, 1, 0],
    ],
  };
  const result = (metric) => rankSeals(stats, metric).map(({ index, rank, score }) => [index, rank, score]);
  assert.deepEqual(result('3'), [
    [0, 1, 3],
    [1, 1, 3],
    [2, 3, 2],
  ]);
  assert.deepEqual(result('4'), [
    [1, 1, 3],
    [0, 2, 1],
    [2, 2, 1],
  ]);
  assert.deepEqual(result('5'), [
    [1, 1, 2],
    [2, 2, 1],
    [0, 3, 0],
  ]);
  assert.deepEqual(result('total'), [
    [1, 1, 16],
    [2, 2, 14],
    [0, 3, 13],
  ]);
});

test('Die vorberechneten Treffer und alle Fünfer und Sechser passen zu den archivierten Ziehungen', () => {
  const history = bundledHistory(draws);
  const weekly = draws.filter((d) => [3, 6].includes(new Date(d.date).getUTCDay()));
  for (const [mode, series] of Object.entries(history)) {
    const source = mode === 'all' ? draws : weekly;
    assert.equal(series.count, source.length);
    assert.equal(series.first, source[0].date);
    assert.equal(series.last, source.at(-1).date);
    assert.equal(series.hits.length, 72);
    for (const hits of series.hits) {
      assert.equal(hits.length, 7);
      assert.equal(
        hits.reduce((sum, n) => sum + n, 0),
        series.count,
      );
    }
    assert.equal(
      series.highlights.length,
      series.hits.reduce((sum, hits) => sum + hits[5] + hits[6], 0),
    );
    for (const { index, date, tip, matched } of series.highlights) {
      const draw = source.find((d) => d.date === date);
      assert.deepEqual(tip, oracle(seals[index].lines, mode === 'moon' ? historicalAngle(date) : 0).tip);
      assert.deepEqual(
        matched,
        tip.filter((n) => draw.numbers.includes(n)),
      );
      assert.ok(matched.length >= 5);
    }
  }
});

test('Der Build prüft den Archivanschluss und ergänzt neue Ziehungen in allen drei Reihen', () => {
  const corrected = draws.slice();
  corrected[0] = { ...draws[0], numbers: [1, 2, 3, 4, 5, 6] };
  assert.throws(() => bundledHistory(corrected), /npm run rankings/);
  const next = new Date(draws.at(-1).date);
  do next.setUTCDate(next.getUTCDate() + 1);
  while (next.getUTCDay() !== 3);
  const added = { date: next.toISOString().slice(0, 10), numbers: oracle(sabnock.lines).tip, extra: 0 };
  const extended = bundledHistory([...draws, added]);
  for (const [mode, series] of Object.entries(extended)) {
    assert.equal(series.count, checkpoint.series[mode].count + 1);
    assert.equal(series.last, added.date);
    const hits = series.hits[seals.indexOf(sabnock)];
    const original = checkpoint.series[mode].hits[seals.indexOf(sabnock)];
    if (mode !== 'moon') assert.equal(hits[6], original[6] + 1);
    else
      assert.equal(
        hits.reduce((sum, n, i) => sum + n - original[i], 0),
        1,
      );
  }
});
