import { unzipSync } from 'fflate';

const source =
  'https://www.westlotto.de/wlinfo/WL_InfoService?gruppe=ErgebnisDownload&client=wldl&jahr_von=2022&jahr_bis=2035&spielart=LOTTO&format=csv';
const iso = (date) => date.toISOString().slice(0, 10);
const ascending = (a, b) => a - b;

export function parse(text) {
  let previous = '';
  return text
    .trim()
    .split(/\r?\n/)
    .map((line) => {
      const [date, ...fields] = line.split(',');
      const numbers = fields.slice(0, 6).map(Number);
      const extra = fields.length === 7 ? Number(fields[6]) : null;
      if (
        !/^\d{4}-\d\d-\d\d$/.test(date) ||
        iso(new Date(date)) !== date ||
        date <= previous ||
        fields.length !== (date >= '1991-12-07' ? 7 : 6) ||
        fields.some((n) => !/^\d{1,2}$/.test(n)) ||
        new Set(numbers).size !== 6 ||
        numbers.some((n) => n < 1 || n > 49) ||
        extra > 9
      ) {
        throw new Error('Ungültige Ziehung am ' + date);
      }
      previous = date;
      return { date, numbers: numbers.sort(ascending), extra };
    });
}
export function csv(draws) {
  return draws
    .map(({ date, numbers, extra }) => [date, ...numbers, extra].filter((n) => n !== null).join(','))
    .join('\n');
}

// WestLotto supplies a ZIP with one semicolon-separated file. The two
// placeholders after the sixth ball are not part of the result.
export function readWestLotto(zip) {
  const files = Object.values(
    unzipSync(zip, {
      filter: (file) => /\.csv$/i.test(file.name) && file.originalSize < 2_000_000,
    }),
  );
  if (files.length !== 1) throw Error('Unerwartetes Archiv');
  const lines = new TextDecoder('windows-1252').decode(files[0]).split(/\r?\n/);
  const rows = [];
  for (const line of lines) {
    if (!/^\s*\d/.test(line)) continue;
    const cols = line.split(';').map((s) => s.trim());
    if (!/^\d\d\.\d\d\.\d{4}$/.test(cols[0]) || cols.length < 11) throw Error('Unbekanntes Format');
    const date = cols[0].split('.').reverse().join('-');
    rows.push([date, ...cols.slice(2, 8), cols[10]].join(','));
  }
  return parse(rows.join('\n'));
}

export function merge(saved, update, today = iso(new Date())) {
  const latest = saved.at(-1).date;
  if (update.at(-1).date < latest || update.at(-1).date > today) throw Error('Datenstand prüfen');
  const overlap = update.findIndex((row) => row.date === latest);
  if (overlap < 0 || csv([saved.at(-1)]) !== csv([update[overlap]])) throw Error('Archivanschluss fehlt');
  const more = update.slice(overlap + 1);
  let prev = latest;
  for (const { date } of more) {
    const next = new Date(prev);
    next.setUTCDate(next.getUTCDate() + (next.getUTCDay() === 3 ? 3 : 4));
    if (date !== iso(next)) throw Error('Ziehung fehlt');
    prev = date;
  }
  return saved.concat(more);
}

export async function download(saved) {
  const response = await fetch(source, {
    signal: AbortSignal.timeout(18000),
    cache: 'no-store',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  });
  if (!response.ok) throw Error('WestLotto HTTP ' + response.status);
  const bytes = new Uint8Array(await response.arrayBuffer());
  return merge(saved, readWestLotto(bytes));
}

// Check from 21:00 German time on the two weekly draw days.
export function expected(now = new Date()) {
  const parts = new Intl.DateTimeFormat('de-DE', {
    timeZone: 'Europe/Berlin',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const part = (name) => Number(parts.find((p) => p.type === name).value);
  const date = new Date(Date.UTC(part('year'), part('month') - 1, part('day')));
  if (part('hour') < 21) date.setUTCDate(date.getUTCDate() - 1);
  while (![3, 6].includes(date.getUTCDay())) date.setUTCDate(date.getUTCDate() - 1);
  return iso(date);
}

// Counts are period-specific. Pauses always use the full matching weekday history.
export function stats(draws, weekdayHistory = draws) {
  const items = Array.from({ length: 49 }, (_, i) => ({
    n: i + 1,
    count: 0,
    last: null,
    gap: null,
    avgGap: null,
    gapDelta: null,
    maxGap: 0,
    maxStart: null,
    maxEnd: null,
  }));
  for (const draw of draws) {
    for (const n of draw.numbers) items[n - 1].count++;
  }
  const previous = Array(49).fill(-1);
  const completed = Array(49).fill(0);
  const missed = Array(49).fill(0);

  // The range [start, end) contains only draws without this number.
  // For equal records show the most recent one.
  function record(item, start, end) {
    if (start === end || end - start < item.maxGap) return;
    item.maxGap = end - start;
    item.maxStart = weekdayHistory[start].date;
    item.maxEnd = weekdayHistory[end - 1].date;
  }

  weekdayHistory.forEach(({ numbers, date }, index) => {
    for (const n of numbers) {
      const i = n - 1;
      const start = previous[i] + 1;
      record(items[i], start, index);
      // A mean needs two bounding hits. Consecutive hits contribute zero.
      if (previous[i] !== -1) {
        missed[i] += index - start;
        completed[i]++;
      }
      previous[i] = index;
      items[i].last = date;
    }
  });
  items.forEach((item, i) => {
    const start = previous[i] + 1;
    const end = weekdayHistory.length;
    record(item, start, end);
    if (previous[i] !== -1) item.gap = end - start;
    if (completed[i]) {
      item.avgGap = missed[i] / completed[i];
      item.gapDelta = item.gap - item.avgGap;
    }
  });
  return items;
}

// Compare all 49 numbers in the same archive, independently of dashboard filters.
// The square root keeps short pauses distinguishable even with a long outlier.
export function ballMarkers(items) {
  const maxGap = Math.max(1, ...items.map(({ gap }) => gap ?? 0));
  const top = new Set(
    [...items]
      .filter(({ count }) => count > 0)
      .sort((a, b) => b.count - a.count || a.n - b.n)
      .slice(0, 5)
      .map(({ n }) => n),
  );
  return new Map(
    items.map(({ n, gap, count }) => [
      n,
      {
        count,
        gap,
        frequent: top.has(n),
        depth: gap === null ? 0 : Math.sqrt(gap / maxGap),
      },
    ]),
  );
}

// Only rank positive differences. Round after sorting, for display only.
export function aboveAverage(items) {
  return items
    .filter((item) => item.gapDelta !== null && item.gapDelta > 0)
    .sort((a, b) => b.gapDelta - a.gapDelta || a.n - b.n);
}

export function filterDraws(draws, span, day) {
  const last = draws.at(-1).date;
  const start = new Date(last);
  if (span !== 'all') {
    // Limit the day to the end of the target month, including leap years.
    const months = parseInt(span, 10) * (span.endsWith('y') ? 12 : 1);
    const originalDay = start.getUTCDate();
    start.setUTCMonth(start.getUTCMonth() - months + 1, 0);
    start.setUTCDate(Math.min(originalDay, start.getUTCDate()));
  }
  const since = span === 'all' ? '' : iso(start);
  return draws.filter(
    (row) => row.date > since && (day === 'all' || new Date(row.date).getUTCDay() === Number(day)),
  );
}
