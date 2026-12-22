import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { zipSync, strToU8 } from 'fflate';
import {
  parse,
  csv,
  stats,
  ballMarkers,
  aboveAverage,
  merge,
  expected,
  readWestLotto,
  filterDraws,
} from './data.js';

const draws = parse(readFileSync('draws.csv', 'utf8'));
const history = draws.filter((d) => d.date <= '2026-12-19');
test('WestLotto-Archiv und unabhängige Kontrollwerte', () => {
  assert.equal(history[0].date, '1955-10-09');
  assert.equal(history.length, 5074);
  const hits = stats(history);
  assert.equal(hits.length, 49);
  assert.equal(
    hits.reduce((a, b) => a + b.count, 0),
    5074 * 6,
  );
  assert.equal(hits[5].count, 689);
  assert.equal(hits[44].count, 556);
  assert.deepEqual(parse(csv(draws)), draws);
});
test('Fehler im Archiv führen zum Abbruch', () => {
  const ok = '2026-12-19,14,19,26,32,44,49,4';
  for (const row of [
    ok.replace('49', '50'),
    ok.replace('32', '14'),
    ok.replace('12-19', '02-30'),
    ok.replace('44,', ''),
    ok + '4',
    ok + '\n' + ok,
  ])
    assert.throws(() => parse(row));
});
test('Die Superzahl wird beim Zählen ignoriert', () => {
  const [last] = history.slice(-1);
  assert.equal(last.extra, 4);
  assert.equal(stats([last])[3].count, 0);
});
test('ZIP-Import mit Platzhaltern, unsortierten Zahlen und Fußzeile', () => {
  const zip = zipSync({
    'LOTTO_ab_2022.csv': strToU8(
      'Datum; ;Gewinnzahlen;ZZ;S\r\n19.12.2026; ;14;44;26;19;49;32;--;--;4;1965254;809032;\r\nAlle Angaben ohne Gewähr',
    ),
  });
  assert.deepEqual(readWestLotto(zip), history.slice(-1));
});
test('Keine Lücken, Duplikate oder Rückschritte beim Ergänzen', () => {
  const saved = history.slice(0, -2);
  assert.deepEqual(merge(saved, history.slice(-3), '2026-12-19'), history);
  assert.deepEqual(merge(history, history.slice(-3), '2026-12-19'), history);
  assert.throws(() => merge(saved, [saved.at(-1), history.at(-1)], '2026-12-19'));
  assert.throws(() => merge(history, saved, '2026-12-19'));
  assert.throws(() => merge(saved, history.slice(-3), '2026-12-18'));
});
test('Mittwoch und Samstag ab 21 Uhr in Deutschland, Sommer- und Winterzeit', () => {
  assert.equal(expected(new Date('2026-12-19T19:59Z')), '2026-12-16');
  assert.equal(expected(new Date('2026-12-19T20:00Z')), '2026-12-19');
  assert.equal(expected(new Date('2026-07-08T18:59Z')), '2026-07-04');
  assert.equal(expected(new Date('2026-07-08T19:00Z')), '2026-07-08');
});
test('Zeitraum relativ zur letzten Ziehung, mit Wochentag und Monatsende', () => {
  assert.equal(filterDraws(history, '1y', '3').length, 52);
  assert.equal(filterDraws(history, '1y', '6').length, 53);
  assert.equal(filterDraws(history, 'all', 'all').length, 5074);
  const dates = ['2025-02-28', '2025-03-01', '2025-03-31'].map((date) => ({ date }));
  assert.deepEqual(filterDraws(dates, '1m', 'all'), dates.slice(1));
  for (const span of ['1m', '3m', '6m', '1y', '5y', '10y', 'all'])
    for (const day of ['all', '3', '6']) {
      const filtered = filterDraws(draws, span, day);
      assert.ok(filtered.length > 0);
      assert.equal(
        stats(filtered).reduce((a, b) => a + b.count, 0),
        filtered.length * 6,
      );
    }
});

test('Ziehungspausen zählen lückenlos ab dem letzten Treffer, ohne Superzahl', () => {
  const values = stats(history);
  assert.deepEqual(
    values.filter((v) => v.gap === 0).map((v) => v.n),
    history.at(-1).numbers,
  );
  assert.equal(values[3].gap, 1); // Hauptzahl am 16.12., nur Superzahl am 19.12.
  assert.equal(values[1].gap, 38);
  assert.equal(values[1].last, '2026-08-08');
  assert.equal(stats(history.slice(-1))[1].gap, null);
});

test('Auch bei kurzen Zeiträumen reicht die Pause bis zum letzten passenden Ziehungstag zurück', () => {
  for (const day of ['all', '3', '6']) {
    const allDays = filterDraws(history, 'all', day);
    const month = filterDraws(history, '1m', day);
    const result = stats(month, allDays);
    const latestFirst = [...allDays].reverse();
    for (const item of result) {
      const gap = latestFirst.findIndex((row) => row.numbers.includes(item.n));
      assert.equal(item.gap, gap);
      assert.equal(item.last, latestFirst[gap].date);
      assert.equal(item.count, month.filter((row) => row.numbers.includes(item.n)).length);
    }
  }
});

test('Pausen zwischen Treffern enthalten auch die Null, laufende Pausen zählen nur für den Rekord', () => {
  const example = [1, 1, 2, 2, 1, 2, 2, 2].map((n, i) => ({ date: '2026-01-0' + (i + 1), numbers: [n] }));
  const [one, two, three] = stats(example);
  assert.equal(one.avgGap, 1);
  assert.equal(one.maxGap, 3);
  assert.equal(one.maxStart, '2026-01-06');
  assert.equal(one.maxEnd, '2026-01-08');
  assert.equal(two.avgGap, 0.25);
  assert.equal(two.maxGap, 2);
  assert.equal(two.maxStart, '2026-01-01');
  assert.equal(three.avgGap, null);
  assert.equal(three.maxGap, 8);
  assert.equal(stats(example.slice(0, 1))[0].avgGap, null);
  assert.equal(stats(example.slice(0, 2))[0].avgGap, 0);
  assert.equal(stats(example.slice(0, 2))[0].maxGap, 0);
});

test('Historische Pausen für alle Zahlen und Wochentage, auch bei kurzem Zeitraum', () => {
  for (const day of ['all', '3', '6']) {
    const archive = filterDraws(history, 'all', day);
    const month = filterDraws(history, '1m', day);
    for (const item of stats(month, archive)) {
      const flags = archive.map((row) => row.numbers.includes(item.n));
      const first = flags.indexOf(true);
      const last = flags.lastIndexOf(true);
      const intervals = flags.filter(Boolean).length - 1;
      assert.equal(item.avgGap, (last - first - intervals) / intervals);
      const runs = flags
        .map((hit) => (hit ? 'x' : '-'))
        .join('')
        .split('x');
      assert.equal(item.maxGap, Math.max(...runs.map((run) => run.length)));
      const record = archive.filter((row) => row.date >= item.maxStart && row.date <= item.maxEnd);
      assert.equal(record.length, item.maxGap);
      assert.ok(record.every((row) => !row.numbers.includes(item.n)));
    }
  }
  const numbers = stats(history);
  assert.equal(numbers[1].maxGap, 55);
  assert.equal(numbers[20].maxGap, 84);
  assert.equal(numbers[20].maxStart, '2017-11-08');
  assert.equal(numbers[20].maxEnd, '2018-08-25');
});

test('Über dem Durchschnitt zählt nur positive Abweichungen und sortiert vor dem Runden', () => {
  const input = [null, -1, 0, 3.001, 3.003, 3.003, 0.1].map((gapDelta, n) => ({ n, gapDelta }));
  assert.deepEqual(
    aboveAverage(input).map((row) => row.n),
    [4, 5, 3, 6],
  );
  assert.deepEqual(aboveAverage(stats(history.slice(-1))), []);
  assert.equal(stats(history.slice(-1))[0].gapDelta, null);
});
test('Die Abweichung ist die aktuelle Pause abzüglich der durchschnittlichen Pause pro Zahl', () => {
  for (const [day, n, length, expected] of [
    ['all', 2, 21, '30.87'],
    ['3', 9, 18, '35.21'],
    ['6', 12, 18, '24.84'],
  ]) {
    const archive = filterDraws(history, 'all', day);
    const rows = aboveAverage(stats(filterDraws(history, '1m', day), archive));
    assert.equal(rows.length, length);
    assert.equal(rows[0].n, n);
    assert.equal(rows[0].gapDelta.toFixed(2), expected);
    for (const row of rows) assert.equal(row.gapDelta, row.gap - row.avgGap);
  }
});

test('Kugeln werden mit der aktuellen Pause aller 49 Zahlen dunkler, unabhängig von der Häufigkeit', () => {
  const items = [16, 4, 1, 0, null, 4].map((gap, i) => ({ n: i + 1, gap, count: i === 4 ? 0 : i + 1 }));
  const copy = structuredClone(items);
  const markers = ballMarkers(items);
  assert.deepEqual(
    [...markers.values()].map(({ depth }) => depth),
    [1, 0.5, 0.25, 0, 0, 0.5],
  );
  assert.deepEqual(markers.get(5), { gap: null, depth: 0, count: 0, frequent: false });
  assert.equal(ballMarkers([{ n: 1, count: 1, gap: 0 }]).get(1).depth, 0);
  assert.deepEqual(items, copy);
});

test('Bei Gleichstand um den fünften Platz wird die kleinere Zahl hervorgehoben', () => {
  const items = [6, 5, 4, 3, 2, 1].map((n) => ({ n, gap: 1, count: n > 2 ? 10 : 9 }));
  const markers = ballMarkers(items);
  assert.deepEqual(
    items.filter(({ n }) => markers.get(n).frequent).map(({ n }) => n),
    [6, 5, 4, 3, 1],
  );
});

test('Aktualisierte Archivdaten ändern die Markierungen', () => {
  const before = ballMarkers(stats(history));
  assert.deepEqual(
    [...before].filter(([, m]) => m.frequent).map(([n]) => n),
    [6, 11, 26, 32, 49],
  );
  assert.equal(before.get(2).gap, 38);
  const after = ballMarkers(stats([...history, { date: '2026-12-23', numbers: [1, 2, 3, 4, 5, 6] }]));
  assert.equal(after.get(2).count, before.get(2).count + 1);
  assert.equal(after.get(2).depth, 0);
  assert.equal(after.get(32).gap, 1);
});
