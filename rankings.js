import { moonAt, upcoming } from './astro.js';
import { oracle } from './oracle.js';

// Use the very same rotation as the live oracle, including its rounding before fitting.
export const moonAngle = (time) => +moonAt(time).toFixed(3);

export function historicalAngle(date) {
  const start = new Date(date + 'T00:00:00Z');
  if (![3, 6].includes(start.getUTCDay())) return null;
  const [draw] = upcoming(start);
  return moonAngle(draw.time);
}

function emptySeries(seals) {
  return {
    first: null,
    last: null,
    count: 0,
    hits: seals.map(() => Array(7).fill(0)),
    highlights: [],
  };
}

function record(series, draw, tips) {
  series.first ??= draw.date;
  series.last = draw.date;
  series.count++;
  tips.forEach((tip, index) => {
    let n = 0;
    for (const number of tip) if (draw.numbers.includes(number)) n++;
    series.hits[index][n]++;
    if (n >= 5) {
      series.highlights.push({
        index,
        date: draw.date,
        tip,
        matched: tip.filter((x) => draw.numbers.includes(x)),
      });
    }
  });
}

// The archive loader only appends verified, chronologically ordered rows.
// A saved checkpoint belongs to a single instance of this accumulator.
export function createRankings(seals, history) {
  const fixed = seals.map((seal) => oracle(seal.lines).tip);
  const series = history ?? {
    all: emptySeries(seals),
    weekly: emptySeries(seals),
    moon: emptySeries(seals),
  };
  function append(draw) {
    if (draw.date <= series.all.last) return;
    const angle = historicalAngle(draw.date);
    if (angle !== null) {
      const rotated = seals.map((seal) => oracle(seal.lines, angle).tip);
      record(series.weekly, draw, fixed);
      record(series.moon, draw, rotated);
    }
    record(series.all, draw, fixed);
  }
  return { series, fixed, append };
}

export function rankSeals(series, metric) {
  const rows = series.hits.map((hits, index) => {
    const total = hits.reduce((sum, count, matches) => sum + count * matches, 0);
    const score =
      metric === 'total' ? total : hits.slice(Number(metric)).reduce((sum, count) => sum + count, 0);
    return { index, hits, total, score };
  });
  rows.sort((a, b) => b.score - a.score || a.index - b.index);
  for (const [i, row] of rows.entries()) {
    row.rank = i && row.score === rows[i - 1].score ? rows[i - 1].rank : i + 1;
  }
  return rows;
}
