import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { birthday, upcoming, today, skyAt, createTip } from './astro.js';
import { parse } from './data.js';

const now = new Date('2026-12-22T13:00Z');
const archive = parse(readFileSync('draws.csv', 'utf8')).filter((row) => row.date <= '2026-12-19');
const person = birthday('15.05.1985', now);
const [wed, sat] = upcoming(now);
const chosen = (tip) => tip.balls.map((b) => b.n);

test('Geburtsdatum akzeptiert Punkte und Ziffern, prüft Kalendertag und Zukunft in Berlin', () => {
  assert.equal(today(new Date('2026-12-22T23:59:00Z')), '2026-12-23');
  assert.deepEqual(birthday(' 15051985 ', now), person);
  assert.deepEqual(birthday('15.5.1985', now), person);
  assert.equal(person.sum, 34);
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
    const tip = createTip(who, wed, archive);
    assert.ok(who.options.includes(tip.balls[0].n));
    assert.equal(new Set(chosen(tip)).size, 6);
    assert.ok(chosen(tip).every((n) => Number.isInteger(n) && n >= 1 && n <= 49));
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

test('Himmelspositionen und Zahlen im Beispiel sind je Ziehung reproduzierbar', () => {
  const sky = skyAt(wed.time);
  assert.ok(Math.abs(sky.moon - 87.0941) < 0.001);
  assert.ok(Math.abs(sky.venus - 225.5018) < 0.001);
  assert.ok(Math.abs(sky.jupiter - 146.8376) < 0.001);
  const tip = createTip(person, wed, archive);
  assert.deepEqual(
    tip.balls.map((b) => b.source),
    ['sign', 'birth', 'venus', 'jupiter', 'gap', 'gap'],
  );
  assert.deepEqual(chosen(tip), [24, 34, 19, 9, 2, 46]);
  assert.equal(tip.asOf, '2026-12-19');
  assert.deepEqual(tip, createTip(person, wed, archive));
  assert.deepEqual(
    chosen(createTip(person, sat, archive)).sort((a, b) => a - b),
    [2, 13, 24, 29, 34, 46],
  );
});

test('Bei Überschneidungen werden Zahlen nur einmal vergeben und bereits belegte Pausenplätze übersprungen', () => {
  const tip = createTip({ day: 1, options: [19], sum: 19 }, wed, archive);
  assert.deepEqual(chosen(tip), [19, 20, 21, 9, 2, 46]);
  assert.equal(tip.balls[2].original, 19);
  const wrap = createTip({ day: 1, options: [49], sum: 49 }, wed, archive);
  assert.deepEqual(chosen(wrap).slice(0, 2), [49, 1]);
  const duplicate = createTip({ day: 1, options: [2], sum: 34 }, wed, archive);
  assert.equal(duplicate.balls[4].n, 46);
  assert.equal(new Set(chosen(duplicate)).size, 6);
});

test('Die Zielziehung und spätere Ergebnisse beeinflussen den Tipp nicht', () => {
  const future = [wed, sat].map(({ date }) => ({ date, numbers: [2, 3, 4, 5, 6, 46], extra: 1 }));
  assert.deepEqual(createTip(person, wed, [...archive, ...future]), createTip(person, wed, archive));
  assert.equal(createTip(person, sat, [...archive, ...future]).asOf, wed.date);
});

test('Bei fehlenden Mittelwerten werden ersatzweise die längsten aktuellen Pausen verwendet', () => {
  const tiny = [
    { date: '2026-12-16', numbers: [5, 6, 7, 8, 9, 10] },
    { date: '2026-12-19', numbers: [1, 2, 3, 4, 7, 8] },
  ];
  const tip = createTip(person, wed, tiny);
  assert.deepEqual(
    tip.balls.slice(4).map((b) => b.source),
    ['fallback', 'fallback'],
  );
  assert.deepEqual(chosen(tip).slice(4), [5, 6]);
});
