import { Body, Ecliptic, GeoVector } from 'astronomy-engine';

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
  // Only the date is requested. UTC noon makes the reference sky independent of the browser's zone.
  const date = new Date(Date.UTC(y, m - 1, d, 12));
  if (
    y < 1000 ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d ||
    date.toISOString().slice(0, 10) > today(now)
  )
    return null;
  const [, sign, slug, options] = signs.findLast(([start]) => m * 100 + d >= start) ?? signs.at(-1);
  return { day: d, sign, slug, options, date };
}

// Apparent geocentric ecliptic longitude in the true ecliptic of date.
const longitude = (body, time) => Ecliptic(GeoVector(body, time, true)).elon;

export function moonAt(time) {
  return longitude(Body.Moon, time);
}

const planets = {
  mercury: Body.Mercury,
  venus: Body.Venus,
  mars: Body.Mars,
  jupiter: Body.Jupiter,
  saturn: Body.Saturn,
  uranus: Body.Uranus,
};

export function skyAt(time) {
  const sky = { moon: moonAt(time) };
  for (const [name, body] of Object.entries(planets)) sky[name] = longitude(body, time);
  return sky;
}

// The same sector may be occupied in one row and free in the other.
function resolveRow(candidates) {
  const used = new Set();
  return candidates.map((ball) => {
    let n = ball.original;
    while (used.has(n)) n = (n % 49) + 1;
    used.add(n);
    return { ...ball, n };
  });
}

export function createTip({ day, options, date }) {
  const sky = skyAt(date);
  const positions = Object.keys(planets).map((source) => {
    const angle = (sky[source] - sky.moon + 360) % 360;
    return { source, angle, original: Math.floor((angle * 49) / 360) + 1 };
  });
  const signRow = resolveRow([
    { source: 'sign', original: options[(day - 1) % options.length] },
    { source: 'sign', original: options[day % options.length] },
    ...positions.filter(({ source }) => source !== 'mars' && source !== 'uranus'),
  ]);
  return { sky, signRow, planetRow: resolveRow(positions) };
}
