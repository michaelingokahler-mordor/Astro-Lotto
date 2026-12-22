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
    const fromSign = signRow.filter((ball) => ball.source === 'sign');
    assert.equal(fromSign.length, 2);
    assert.ok(fromSign.every(({ n }) => who.options.includes(n)));
    assert.equal(fromSign[0].n, who.options[(who.day - 1) % who.options.length]);
    assert.equal(fromSign[1].n, who.options[who.day % who.options.length]);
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
  assert.deepEqual(
    signRow.map((b) => b.source),
    ['sign', 'sign', 'mercury', 'venus', 'jupiter', 'saturn'],
  );
  assert.deepEqual(
    planetRow.map((b) => b.source),
    ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus'],
  );
  assert.deepEqual(chosen(signRow), [24, 2, 4, 1, 43, 32]);
  assert.deepEqual(chosen(planetRow), [4, 1, 10, 43, 32, 35]);
});

test('Nur das Geburtsdatum bestimmt die Reihen, einschließlich des Geburtsjahres', () => {
  const a = createTip(birthday('15.05.1985', wed.time));
  const b = createTip(birthday('15.05.1985', sat.time));
  const c = createTip(birthday('15.05.1986', wed.time));
  assert.deepEqual(a, b);
  assert.deepEqual(a.signRow.slice(0, 2), c.signRow.slice(0, 2));
  assert.notDeepEqual(chosen(a.planetRow), chosen(c.planetRow));
  assert.notDeepEqual(chosen(a.signRow), chosen(c.signRow));
});

test('Am Ende der Sternzeichenreihe zählt die erste Zahl wieder mit', () => {
  for (const [raw, expected] of [
    ['15.05.1985', [24, 2]],
    ['21.03.1990', [17, 1]],
    ['29.02.2000', [18, 24]],
  ]) {
    const { signRow } = createTip(birthday(raw, now));
    assert.deepEqual(chosen(signRow).slice(0, 2), expected);
  }
});

test('Jede Reihe behandelt Kollisionen für sich und lässt die beiden Sternzeichenzahlen stehen', () => {
  const { signRow, planetRow } = createTip(birthday('29.02.2000', now));
  assert.deepEqual(chosen(signRow), [18, 24, 10, 6, 16, 19]);
  assert.deepEqual(chosen(planetRow), [10, 6, 14, 16, 18, 7]);
  assert.equal(signRow.at(-1).original, 18);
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
    assert.equal(signRow.filter((b) => b.source === 'sign' && who.options.includes(b.n)).length, 2, raw);
    assert.ok(
      planetRow.every(
        (b) => b.angle >= 0 && b.angle < 360 && b.original === Math.floor((b.angle * 49) / 360) + 1,
      ),
    );
  }
});
