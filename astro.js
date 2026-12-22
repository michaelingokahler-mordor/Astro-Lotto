import { Body, Ecliptic, GeoVector } from 'astronomy-engine';

// Fields: start date, sign, slug, original ZodiacSign.com numbers, LOTTO aktuell numbers.
// Keep all original entries. For shorter profiles use the first unused entries from
// LOTTO Sachsen-Anhalt, LOTTO aktuell Oct–Dec 2023, pp. 12–13, in printed order.
const signs = [
  [120, 'Wassermann', 'aquarius', [4, 7, 11, 22, 29], [6, 10, 11, 25, 38, 40]],
  [219, 'Fische', 'pisces', [3, 9, 12, 15, 18, 24], [9, 10, 24, 31, 37, 41]],
  [321, 'Widder', 'aries', [1, 8, 17], [2, 7, 11, 35, 36, 40]],
  [420, 'Stier', 'taurus', [2, 6, 9, 12, 24], [10, 15, 18, 26, 29, 40]],
  [521, 'Zwillinge', 'gemini', [5, 7, 14, 23], [13, 14, 24, 33, 48, 49]],
  [621, 'Krebs', 'cancer', [2, 3, 15, 20], [6, 8, 22, 37, 40, 42]],
  [723, 'Löwe', 'leo', [1, 3, 10, 19], [1, 4, 33, 38, 42, 45]],
  [823, 'Jungfrau', 'virgo', [5, 14, 15, 23, 32], [22, 27, 30, 31, 36, 46]],
  [923, 'Waage', 'libra', [4, 6, 13, 15, 24], [8, 12, 27, 21, 42, 43]],
  [1023, 'Skorpion', 'scorpio', [8, 11, 18, 22], [15, 19, 22, 41, 44, 48]],
  [1122, 'Schütze', 'sagittarius', [3, 7, 9, 12, 21], [3, 8, 30, 34, 39, 45]],
  [1222, 'Steinbock', 'capricorn', [4, 8, 13, 22], [12, 15, 26, 31, 34, 49]],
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
  const [, sign, slug, profile, published] =
    signs.findLast(([start]) => m * 100 + d >= start) ?? signs.at(-1);
  const additions = published.filter((n) => !profile.includes(n)).slice(0, 6 - profile.length);
  return { sign, slug, profile, additions, date };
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

// Resolve repeated planet sectors within the planet row only.
function resolveRow(candidates) {
  const used = new Set();
  return candidates.map((ball) => {
    let n = ball.original;
    while (used.has(n)) n = (n % 49) + 1;
    used.add(n);
    return { ...ball, n };
  });
}

export function createTip({ profile, additions, date }) {
  const sky = skyAt(date);
  const positions = Object.keys(planets).map((source) => {
    const angle = (sky[source] - sky.moon + 360) % 360;
    return { source, angle, original: Math.floor((angle * 49) / 360) + 1 };
  });
  const signRow = [...profile, ...additions].map((n) => ({ source: 'sign', n }));
  return { sky, signRow, planetRow: resolveRow(positions) };
}
