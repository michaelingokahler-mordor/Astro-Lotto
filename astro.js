import { Body, Ecliptic, GeoVector } from 'astronomy-engine';
import { aboveAverage, stats } from './data.js';

// Fixed calendar boundaries and lucky numbers from the individual sign
// profiles at https://www.zodiacsign.com/zodiac-signs/{slug}/ .
const signs = [
  [120, 'Wassermann', 'aquarius', [4, 7, 11, 22, 29]],
  [219, 'Fische', 'pisces', [3, 9, 12, 15, 18, 24]],
  [321, 'Widder', 'aries', [1, 8, 17]],
  [420, 'Stier', 'taurus', [2, 6, 9, 12, 24]],
  [521, 'Zwillinge', 'gemini', [5, 7, 14, 23]],
  [621, 'Krebs', 'cancer', [2, 3, 15, 20]],
  [723, 'Löwe', 'leo', [1, 3, 10, 19]],
  [823, 'Jungfrau', 'virgo', [5, 14, 15, 23, 32]],
  [923, 'Waage', 'libra', [4, 6, 13, 15, 24]],
  [1023, 'Skorpion', 'scorpio', [8, 11, 18, 22]],
  [1122, 'Schütze', 'sagittarius', [3, 7, 9, 12, 21]],
  [1222, 'Steinbock', 'capricorn', [4, 8, 13, 22]],
];

const berlin = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Berlin',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const berlinHour = new Intl.DateTimeFormat('de-DE', {
  timeZone: 'Europe/Berlin',
  hour: '2-digit',
  hourCycle: 'h23',
});
export function today(now = new Date()) {
  const parts = Object.fromEntries(berlin.formatToParts(now).map(({ type, value }) => [type, value]));
  return [parts.year, parts.month, parts.day].join('-');
}

// All draws are in the evening, long after any local DST transition.
// Determine Berlin's UTC offset at noon on the actual draw date.
export function upcoming(now = new Date()) {
  const noon = new Date(today(now) + 'T12:00:00Z');
  const results = [];
  for (let i = 0; i < 8 && results.length < 2; i++) {
    const weekday = noon.getUTCDay();
    if (weekday === 3 || weekday === 6) {
      const hour = weekday === 3 ? 18 : 19;
      const offset = Number(berlinHour.formatToParts(noon).find((p) => p.type === 'hour').value) - 12;
      const time = new Date(noon);
      time.setUTCHours(hour - offset, 25);
      if (time > now) results.push({ date: today(time), localTime: hour + ':25', time });
    }
    noon.setUTCDate(noon.getUTCDate() + 1);
  }
  return results;
}

export function birthday(raw, now = new Date()) {
  const text = raw.trim();
  const match = text.match(/^(\d{2})(\d{2})(\d{4})$/) || text.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (!match) return null;
  const [d, m, y] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (
    y < 1000 ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d ||
    date.toISOString().slice(0, 10) > today(now)
  )
    return null;
  const [, sign, slug, options] = signs.findLast(([start]) => m * 100 + d >= start) ?? signs.at(-1);
  const sum = [...match.slice(1).join('')].reduce((a, c) => a + Number(c), 0);
  return { day: d, sign, slug, options, sum };
}

export function skyAt(time) {
  // Apparent geocentric ecliptic longitude in the true ecliptic of date.
  const longitude = (body) => Ecliptic(GeoVector(body, time, true)).elon;
  return { moon: longitude(Body.Moon), venus: longitude(Body.Venus), jupiter: longitude(Body.Jupiter) };
}

export function createTip(person, draw, archive) {
  const sky = skyAt(draw.time);
  const picked = new Set();
  const pick = (source, original, extra = {}) => {
    let n = ((original - 1) % 49) + 1;
    while (picked.has(n)) n = (n % 49) + 1;
    picked.add(n);
    return { source, original, n, ...extra };
  };
  const balls = [
    pick('sign', person.options[(person.day - 1) % person.options.length]),
    pick('birth', person.sum),
  ];
  for (const name of ['venus', 'jupiter']) {
    const angle = (sky[name] - sky.moon + 360) % 360;
    balls.push(pick(name, Math.floor((angle * 49) / 360) + 1, { angle }));
  }
  // No future results, including the target draw itself, may influence a tip.
  const data = archive.filter((row) => row.date < draw.date);
  const frequencies = stats(data);
  const leaders = aboveAverage(frequencies);
  for (const item of leaders) {
    if (picked.has(item.n)) continue;
    balls.push(pick('gap', item.n, { delta: item.gapDelta }));
    if (balls.length === 6) break;
  }
  // A sparse archive or an unusually flat distribution can have fewer
  // than two eligible numbers. Keep the alternative explicit in the UI.
  if (balls.length < 6) {
    for (const item of frequencies.sort((a, b) => (b.gap ?? -1) - (a.gap ?? -1) || a.n - b.n)) {
      if (picked.has(item.n)) continue;
      balls.push(pick('fallback', item.n, { gap: item.gap }));
      if (balls.length === 6) break;
    }
  }
  return { balls, sky, asOf: data.at(-1)?.date };
}
