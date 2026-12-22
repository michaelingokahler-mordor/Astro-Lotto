import test from 'node:test';
import assert from 'node:assert/strict';
import { birthday, upcoming, today, skyAt, createTip } from './astro.js';

const now = new Date('2026-12-22T13:00Z');
const person = birthday('15.05.1985', now);
const [wed, sat] = upcoming(now);
const chosen = (row) => row.map((b) => b.n);

test('Geburtsdatum akzeptiert Punkte und Ziffern, prüft Kalendertag und Zukunft in Berlin', () => {
  assert.equal(today(new Date('2026-12-22T23:59:00Z')), '2026-12-23');
  assert.deepEqual(birthday(' 15051985 ', now), person);
  assert.deepEqual(birthday('15.5.1985', now), person);
  assert.equal(person.date.toISOString(), '1985-05-15T12:00:00.000Z');
  assert.equal(person.sign, 'Stier');
  assert.equal(birthday('29.02.2000', now).sign, 'Fische');
  assert.ok(birthday('22.12.2026', now));
  for (const raw of [
    '',
    '31.04.2000',
    '00002010',
    '29021900',
    '29.02.2001',
    '23.12.2026',
    '28/13/1982',
    '15x05x1985',
    '00.12.1985',
  ]) {
    assert.equal(birthday(raw, now), null, raw);
  }
});

test('Sternzeichen wechseln an den Tabellenstichtagen einschließlich Jahreswechsel', () => {
  for (const [date, sign] of [
    ['01.01', 'Steinbock'],
    ['19.01', 'Steinbock'],
    ['20.01', 'Wassermann'],
    ['19.02', 'Fische'],
    ['21.03', 'Widder'],
    ['20.04', 'Stier'],
    ['21.05', 'Zwillinge'],
    ['21.06', 'Krebs'],
    ['23.07', 'Löwe'],
    ['23.08', 'Jungfrau'],
    ['23.09', 'Waage'],
    ['23.10', 'Skorpion'],
    ['22.11', 'Schütze'],
    ['22.12', 'Steinbock'],
  ]) {
    const who = birthday(date + '.1984', now);
    assert.equal(who.sign, sign);
    const { signRow } = createTip(who);
    assert.equal(signRow.length, 6);
    assert.ok(signRow.every((ball) => ball.source === 'sign'));
    assert.ok(who.profile.every((n) => chosen(signRow).includes(n)));
    assert.equal(new Set(chosen(signRow)).size, 6);
    assert.ok(chosen(signRow).every((n) => Number.isInteger(n) && n >= 1 && n <= 49));
  }
});

test('Zum Ziehungsbeginn rückt der Kalender weiter, auch über Silvester', () => {
  assert.deepEqual([wed.localTime, sat.localTime], ['18:25', '19:25']);
  assert.deepEqual([wed.date, sat.date], ['2026-12-23', '2026-12-26']);
  assert.deepEqual(upcoming(new Date(wed.time.getTime() - 1)), [wed, sat]);
  assert.deepEqual(
    upcoming(wed.time).map((d) => d.date),
    ['2026-12-26', '2026-12-30'],
  );
  assert.deepEqual(
    upcoming(sat.time).map((d) => d.date),
    ['2026-12-30', '2027-01-02'],
  );
});

test('Sommer- und Winterzeit richten sich nach dem Ziehungstag in Berlin', () => {
  const times = (day) => upcoming(new Date(day)).map((d) => d.time.toISOString());
  assert.deepEqual(times('2026-03-28'), ['2026-03-28T18:25:00.000Z', '2026-04-01T16:25:00.000Z']);
  assert.deepEqual(times('2026-10-24'), ['2026-10-24T17:25:00.000Z', '2026-10-28T17:25:00.000Z']);
  assert.deepEqual(times('2026-06-08'), ['2026-06-10T16:25:00.000Z', '2026-06-13T17:25:00.000Z']);
});

test('Die Beispielreihen nutzen den Himmel am Geburtstag um 12 Uhr UTC', () => {
  const { sky, signRow, planetRow } = createTip(person);
  assert.deepEqual(sky, skyAt(new Date('1985-05-15T12:00:00Z')));
  for (const [source, longitude] of Object.entries({
    moon: 6.70934,
    mercury: 32.14386,
    venus: 12.96342,
    mars: 73.17037,
    jupiter: 316.31,
    saturn: 234.85093,
    uranus: 256.874,
  }))
    assert.ok(Math.abs(sky[source] - longitude) < 0.001, source);
  assert.deepEqual(person.profile, [2, 6, 9, 12, 24]);
  assert.deepEqual(person.additions, [10]);
  assert.deepEqual(
    planetRow.map((b) => b.source),
    ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus'],
  );
  assert.deepEqual(chosen(signRow), [2, 6, 9, 12, 24, 10]);
  assert.deepEqual(chosen(planetRow), [4, 1, 10, 43, 32, 35]);
});

test('Nur die Planetenreihe hängt vom genauen Geburtstag innerhalb eines Sternzeichens ab', () => {
  const a = createTip(birthday('15.05.1985', wed.time));
  assert.deepEqual(a, createTip(birthday('15.05.1985', sat.time)));
  for (const raw of ['15.05.1986', '20.04.1985']) {
    const other = createTip(birthday(raw, wed.time));
    assert.deepEqual(a.signRow, other.signRow);
    assert.notDeepEqual(chosen(a.planetRow), chosen(other.planetRow));
  }
});

test('Alle zwölf Sternzeichen nutzen die Profilzahlen und nur die fehlenden Werte aus LOTTO aktuell', () => {
  const expected = [
    [4, 8, 12, 13, 15, 22],
    [4, 6, 7, 11, 22, 29],
    [3, 9, 12, 15, 18, 24],
    [1, 2, 7, 8, 11, 17],
    [2, 6, 9, 10, 12, 24],
    [5, 7, 13, 14, 23, 24],
    [2, 3, 6, 8, 15, 20],
    [1, 3, 4, 10, 19, 33],
    [5, 14, 15, 22, 23, 32],
    [4, 6, 8, 13, 15, 24],
    [8, 11, 15, 18, 19, 22],
    [3, 7, 8, 9, 12, 21],
  ];
  expected.forEach((numbers, index) => {
    const who = birthday('1.' + (index + 1) + '.1985', now);
    const { signRow } = createTip(who);
    assert.deepEqual(
      chosen(signRow).sort((a, b) => a - b),
      numbers,
      who.sign,
    );
    assert.deepEqual(chosen(signRow), [...who.profile, ...who.additions]);
  });
});

test('Nur doppelte Zahlen innerhalb der Planetenreihe rücken vor', () => {
  const leap = birthday('29.02.2000', now);
  const { signRow, planetRow } = createTip(leap);
  assert.deepEqual(leap.additions, []);
  assert.deepEqual(chosen(signRow), [3, 9, 12, 15, 18, 24]);
  assert.deepEqual(chosen(planetRow), [10, 6, 14, 16, 18, 7]);
  assert.equal(planetRow.at(-1).original, 6);
  const wrap = createTip(birthday('25.01.1985', now));
  assert.equal(wrap.planetRow[2].original, 49);
  assert.equal(wrap.planetRow[2].n, 1);
});

test('Alle Geburtstage eines Schaltjahres ergeben je zwei gültige 6aus49-Reihen', () => {
  for (let d = 1; d <= 366; d++) {
    const raw = new Date(Date.UTC(2000, 0, d)).toISOString().slice(0, 10).split('-').reverse().join('.');
    const who = birthday(raw, now);
    const { signRow, planetRow } = createTip(who);
    for (const row of [signRow, planetRow]) {
      assert.equal(row.length, 6, raw);
      assert.equal(new Set(chosen(row)).size, 6, raw);
      assert.ok(
        chosen(row).every((n) => Number.isInteger(n) && n >= 1 && n <= 49),
        raw,
      );
    }
    assert.ok(
      signRow.every((b) => b.source === 'sign'),
      raw,
    );
    assert.ok(
      planetRow.every(
        (b) => b.angle >= 0 && b.angle < 360 && b.original === Math.floor((b.angle * 49) / 360) + 1,
      ),
    );
  }
});
