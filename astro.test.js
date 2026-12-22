import test from 'node:test';
import assert from 'node:assert/strict';
import { birthday, upcoming, today, skyAt, createTip } from './astro.js';

const now = new Date('2026-12-22T13:00Z');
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
    const tip = createTip(who, wed);
    const fromSign = tip.balls.filter((ball) => ball.source === 'sign');
    assert.equal(fromSign.length, 2);
    assert.ok(fromSign.every(({ n }) => who.options.includes(n)));
    assert.equal(fromSign[0].n, who.options[(who.day - 1) % who.options.length]);
    assert.equal(fromSign[1].n, who.options[who.day % who.options.length]);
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
  assert.ok(Math.abs(sky.saturn - 8.07674) < 0.001);
  const tip = createTip(person, wed);
  assert.deepEqual(
    tip.balls.map((b) => b.source),
    ['sign', 'sign', 'birth', 'venus', 'jupiter', 'saturn'],
  );
  assert.deepEqual(chosen(tip), [24, 2, 34, 19, 9, 39]);
  assert.deepEqual(tip, createTip(person, wed));
  assert.deepEqual(chosen(createTip(person, sat)), [24, 2, 34, 13, 3, 32]);
});

test('Am Reihenende kommt die zweite Zahl vom Anfang, auch bei der kurzen Widder-Reihe', () => {
  for (const [raw, expected] of [
    ['15.05.1985', [24, 2]],
    ['21.03.1990', [17, 1]],
    ['29.02.2000', [18, 24]],
  ]) {
    const who = birthday(raw, now);
    for (const draw of [wed, sat]) assert.deepEqual(chosen(createTip(who, draw)).slice(0, 2), expected);
  }
});

test('Beide Sternzeichenzahlen haben Vorrang bei Kollisionen mit Quersumme und Planeten', () => {
  const who = { day: 1, options: [19, 20, 21], sum: 19 };
  const tip = createTip(who, wed);
  assert.deepEqual(chosen(tip), [19, 20, 21, 22, 9, 39]);
  assert.deepEqual(
    tip.balls.slice(2, 4).map((b) => b.original),
    [19, 19],
  );
  const wrap = createTip({ day: 1, options: [49, 1], sum: 49 }, wed);
  assert.deepEqual(chosen(wrap).slice(0, 3), [49, 1, 2]);
  const jupiter = createTip(person, sat).balls[4];
  assert.equal(jupiter.original, 2);
  assert.equal(jupiter.n, 3);
  const saturn = createTip({ day: 1, options: [39, 40], sum: 41 }, wed).balls[5];
  assert.equal(saturn.original, 39);
  assert.equal(saturn.n, 42);
});

test('Ein volles Geburtsjahr liefert auch ohne Archiv sechs verschiedene Hauptzahlen pro Tipp', () => {
  for (let d = 1; d <= 366; d++) {
    const raw = new Date(Date.UTC(2000, 0, d)).toISOString().slice(0, 10).split('-').reverse().join('.');
    const who = birthday(raw, now);
    const tip = createTip(who, wed);
    assert.equal(new Set(chosen(tip)).size, 6, raw);
    assert.ok(
      chosen(tip).every((n) => Number.isInteger(n) && n >= 1 && n <= 49),
      raw,
    );
    assert.equal(tip.balls.filter((b) => b.source === 'sign' && who.options.includes(b.n)).length, 2, raw);
    assert.ok(tip.balls.slice(3).every((b) => b.angle >= 0 && b.angle < 360));
  }
});
