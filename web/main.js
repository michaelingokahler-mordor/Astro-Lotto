import { setupOracle } from './oracle/view.js';
import { setupAstro } from './astro-view.js';
import {
  parse,
  csv,
  download,
  merge,
  expected,
  stats,
  ballMarkers,
  aboveAverage,
  filterDraws,
} from '../data.js';

const el = (id) => document.getElementById(id);
const hosted = document.documentElement.dataset.hosted === 'yes';
const storageKey = 'lottoRadar.results.v2';
const saveArchive = el('saveArchive');
let draws = parse(el('data').textContent);
const seedSize = draws.length;
try {
  const saved = localStorage.getItem(storageKey);
  saveArchive.disabled = false;
  saveArchive.checked = saved !== null;
  if (saved) draws = merge(draws, parse(saved));
} catch {
  // The included archive works even if storage is disabled or outdated.
  if (saveArchive.disabled) cacheMessage('Dein Browser erlaubt hier keine lokale Speicherung.');
}

function cacheMessage(message) {
  el('cacheStatus').textContent = message;
  el('cacheStatus').hidden = false;
}
function writeArchive() {
  // Keep the last bundled draw as the required overlap when merging a saved update.
  localStorage.setItem(storageKey, csv(draws.slice(seedSize - 1)));
}
saveArchive.addEventListener('change', () => {
  try {
    if (saveArchive.checked) writeArchive();
    else localStorage.removeItem(storageKey);
    cacheMessage(
      saveArchive.checked
        ? 'Die Offline-Speicherung ist eingeschaltet.'
        : 'Der lokale Speicher für Ziehungen wurde gelöscht.',
    );
  } catch {
    saveArchive.checked = !saveArchive.checked;
    cacheMessage(
      'Die Einstellung konnte nicht gespeichert werden. Prüfe die Speicherrechte deines Browsers.',
    );
  }
});
window.addEventListener('storage', (event) => {
  if (event.key === storageKey || event.key === null) {
    saveArchive.checked = event.newValue !== null;
    el('cacheStatus').hidden = true;
  }
});

const df = new Intl.DateTimeFormat('de-DE', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'UTC',
});
const weekday = new Intl.DateTimeFormat('de-DE', { weekday: 'long', timeZone: 'UTC' });
const fmt = (d) => (d ? df.format(new Date(d)) : '–');
const dayName = (d) => weekday.format(new Date(d));
const num = (n) => n.toLocaleString('de-DE');
const colors = [
  '#f1effe',
  '#e7e2ff',
  '#dbd3ff',
  '#ccc0ff',
  '#b8a6ff',
  '#a48bfa',
  '#7c56ed',
  '#6942df',
  '#5025bf',
];
const desc = (a, b) => b.count - a.count || a.n - b.n;
const asc = (a, b) => a.count - b.count || a.n - b.n;
let selected, items, yearDraws;
let tipArchive, updateAstro, oracleView;
let view = 'grid';
let metric = 'gap';
const gapLabels = {
  gap: 'Ziehungen seit dem letzten Treffer',
  avgGap: 'Durchschnittliche Zahl der Ziehungen zwischen zwei Treffern',
  maxGap: 'Längste Serie ohne Treffer in Ziehungen',
};
const formatMean = (value) => (value === null ? '–' : value.toFixed(2).replace('.', ','));
const gapSummary = (item) =>
  gapText(item.gap) +
  '. Durchschnittliche Pause ' +
  formatMean(item.avgGap) +
  ', längste Pause ' +
  item.maxGap +
  ' Ziehungen.';

function formatDelta(value) {
  if (value === null) return '–';
  if (value !== 0 && Math.abs(value) < 0.005) return value > 0 ? '< 0,01' : '−< 0,01';
  return (value > 0 ? '+' : '') + formatMean(value);
}

function renderComparison(scope) {
  const ranked = aboveAverage(items);
  el('gapHint').textContent = scope + ' · Aktuelle Pause minus Ø Pause, in Ziehungen.';
  if (!ranked.length) {
    el('comparison').textContent = 'Derzeit liegt keine Zahl über ihrem Durchschnitt.';
    return;
  }
  const maximum = ranked[0].gapDelta;
  el('comparison').innerHTML = `
    <h3>${ranked.length} ${ranked.length === 1 ? 'Zahl' : 'Zahlen'} über dem Durchschnitt</h3>
    <div class="comparisonRow headings"><span>Zahl</span><span>Aktuell</span><span>Ø Pause</span><span>Darüber</span></div>
    ${ranked
      .map(
        ({ n, gap, avgGap, gapDelta }) => `
      <button class="comparisonRow" data-n="${n}" aria-label="Zahl ${n}, aktuell ${gap} Ziehungen, Durchschnitt ${formatMean(avgGap)}, ${formatMean(gapDelta)} Ziehungen darüber">
        <span class="deltaBar"><span class="mini">${n}</span><span class="track"><span style="width:${(100 * gapDelta) / maximum}%"></span></span></span>
        <span>${gap}</span><span>${formatMean(avgGap)}</span><strong>${formatDelta(gapDelta)}</strong>
      </button>`,
      )
      .join('')}`;
}

function gapText(gap) {
  if (gap === null) return 'Bisher nicht gezogen';
  if (!gap) return 'In der letzten Ziehung dabei';
  return gap === 1 ? 'Seit einer Ziehung nicht dabei' : 'Seit ' + num(gap) + ' Ziehungen nicht dabei';
}
function percent(count, total = selected.length) {
  return ((100 * count) / total).toFixed(1).replace('.', ',') + ' %';
}
function balls({ numbers, extra }) {
  const main = numbers.map((n) => '<span class="ball">' + n + '</span>').join('');
  return (
    main +
    (extra === null
      ? ''
      : '<span class="divider"></span><span class="ball extra" aria-label="Superzahl ' +
        extra +
        '">' +
        extra +
        '</span><span class="super">Superzahl</span>')
  );
}

function showDraws() {
  const last = draws.at(-1);
  el('asof').textContent = 'Stand ' + fmt(last.date);
  el('lastdate').dateTime = last.date;
  el('lastdate').textContent = dayName(last.date) + ', ' + fmt(last.date);
  el('latest').innerHTML = balls(last);
  const oldYear = el('year').value;
  const years = [...new Set(draws.map((d) => d.date.slice(0, 4)))].reverse();
  el('year').replaceChildren(...years.map((y) => new Option(y, y)));
  if (oldYear) el('year').value = oldYear;
  render();
  if (!el('archive').hidden) renderArchive();
  // Both tips compare all 49 numbers across the entire archive, even with dashboard filters active.
  const totals = selected.length === draws.length ? items : stats(draws);
  tipArchive = {
    draws,
    totals,
    markers: ballMarkers(totals),
    scope: `Die Markierungen beziehen sich auf alle ${num(draws.length)} Ziehungen bis zum ${fmt(last.date)}.`,
  };
  updateAstro?.(tipArchive);
  oracleView?.updateMarkers(tipArchive);
}

function renderArchive() {
  yearDraws = draws.filter((row) => row.date.startsWith(el('year').value)).reverse();
  el('archiveCount').textContent = num(yearDraws.length) + ' Ziehungen im Jahr ' + el('year').value;
  el('history').innerHTML = yearDraws
    .map(
      (row) =>
        '<div class="historyRow"><div><b>' +
        dayName(row.date) +
        '</b> ' +
        fmt(row.date) +
        '</div><div class="balls">' +
        balls(row) +
        '</div></div>',
    )
    .join('');
}

function render() {
  selected = filterDraws(draws, el('span').value, el('day').value);
  const weekdayHistory = el('span').value === 'all' ? selected : filterDraws(draws, 'all', el('day').value);
  items = stats(selected, weekdayHistory);
  el('summary').textContent =
    num(selected.length) + ' Ziehungen · ' + fmt(selected[0].date) + ' – ' + fmt(selected.at(-1).date);
  const highest = [...items].sort(desc);
  const lowest = [...items].sort(asc);
  const max = highest[0].count,
    min = lowest[0].count;
  const average = (selected.length * 6) / 49;
  function color(count) {
    // Separate halves keep the average in the middle even for skewed samples.
    const delta = count - average;
    const scaled = delta === 0 ? 0 : delta / (delta < 0 ? average - min : max - average);
    return Math.max(0, Math.min(colors.length - 1, Math.round(((scaled + 1) * (colors.length - 1)) / 2)));
  }
  const gaps = view === 'gap';
  const compare = gaps && metric === 'gapDelta';
  el('comparison').hidden = !compare;
  el('grid').hidden = el('legend').hidden = compare || view === 'table';
  for (const option of el('gapControls').children)
    option.setAttribute('aria-pressed', option.dataset.metric === metric);

  const values = items.map((item) => item[metric]).filter((v) => v !== null);
  const minGap = Math.min(...values);
  const range = Math.max(...values) - minGap || 1;
  const scope =
    el('day').value === 'all'
      ? 'Gesamtes Archiv'
      : el('day').value === '3'
        ? 'Alle Mittwochsziehungen'
        : 'Alle Samstagsziehungen';
  el('gapHint').textContent =
    view === 'table'
      ? scope + ' · Pausen in Ziehungen (aktuell, Durchschnitt und Rekord).'
      : scope + ' · ' + gapLabels[metric] + '.';
  if (compare) renderComparison(scope);
  if (!el('grid').hidden) {
    el('grid').setAttribute('aria-label', gaps ? gapLabels[metric] : 'Häufigkeit der 49 Lottozahlen');
    el('grid').innerHTML = items
      .map((item) => {
        const { n, count } = item;
        const gapValue = item[metric];
        const tone = gaps
          ? gapValue === null
            ? 0
            : Math.round(((gapValue - minGap) / range) * (colors.length - 1))
          : color(count);
        const value = gaps
          ? metric === 'avgGap'
            ? formatMean(gapValue)
            : (gapValue ?? '–')
          : num(count) + '×';
        const label = 'Zahl ' + n + ', ' + count + ' Mal gezogen. ' + gapSummary(item);
        return `<button data-n="${n}" class="cell${tone >= 6 ? ' dark' : ''}" style="background:${colors[tone]}" aria-label="${label}" title="${label}"><b>${n}</b><span>${value}</span></button>`;
      })
      .join('');
  }
  function ranking(rows) {
    return rows
      .slice(0, 5)
      .map(
        ({ n, count }) =>
          '<button class="rank" data-n="' +
          n +
          '" aria-label="Zahl ' +
          n +
          ', ' +
          count +
          ' Mal gezogen, ' +
          percent(count) +
          '">' +
          '<span class="mini">' +
          n +
          '</span><span class="track"><span style="width:' +
          (100 * count) / max +
          '%"></span></span>' +
          '<strong>' +
          num(count) +
          '×</strong><span class="percent">' +
          percent(count) +
          '</span></button>',
      )
      .join('');
  }
  el('high').innerHTML = ranking(highest);
  el('low').innerHTML = ranking(lowest);
  if (!el('list').hidden) renderList();
}

function renderList() {
  const rows = [...items];
  const order = el('order').value;
  if (Object.hasOwn(gapLabels, order)) rows.sort((a, b) => (b[order] ?? -1) - (a[order] ?? -1) || a.n - b.n);
  else if (order !== 'num') rows.sort(order === 'asc' ? asc : desc);
  el('list').innerHTML =
    '<div class="listRow headings"><span>Zahl</span><span>Gezogen</span><span class="share">Anteil</span><span>Zuletzt</span><span>Aktuell</span><span title="Durchschnittliche Pause">Ø Pause</span><span title="Längste Pause">Rekord</span></div>' +
    rows
      .map((item) => {
        const { n, count, last, gap, avgGap, maxGap } = item;
        return `<button data-n="${n}" class="listRow" aria-label="Zahl ${n}, ${count} Mal gezogen, ${percent(count)}, zuletzt ${fmt(last)}. ${gapSummary(item)}">
        <span class="mini">${n}</span><b>${num(count)}×<small>${percent(count)}</small></b><span class="share">${percent(count)}</span><span>${fmt(last)}</span><strong class="gapValue">${gap ?? '–'}</strong>
        <span class="meanValue">${formatMean(avgGap)}</span><span class="maxValue">${maxGap}</span>
      </button>`;
      })
      .join('');
}

function switchView(next) {
  view = next;
  const list = view === 'table',
    gaps = view === 'gap';
  for (const name of ['grid', 'gap', 'table']) el(name + 'Btn').setAttribute('aria-pressed', view === name);
  el('list').hidden = el('order').hidden = !list;
  el('gapControls').hidden = !gaps;
  el('gapHint').hidden = view === 'grid';
  el('scaleStart').textContent = gaps ? 'Kurz' : 'Selten';
  el('scaleEnd').textContent = gaps ? 'Lang' : 'Häufig';
  render();
}
const appTitle = document.title;
function legalPage() {
  return location.hash === '#impressum' || location.hash === '#datenschutz';
}
function route() {
  if (el('dialog').open) el('dialog').close();
  const legal = legalPage();
  const heading = legal ? el(location.hash.slice(1)).querySelector('h1') : null;
  const ranking = location.hash === '#siegelorakel/rangliste';
  const oracle = ranking || location.hash === '#siegelorakel';
  const pageName = heading?.textContent ?? (ranking ? 'Rangliste der Siegel' : oracle ? 'Siegelorakel' : '');
  document.title = pageName ? pageName + ' – Sabnocks LottoRadar' : appTitle;
  document.body.classList.toggle('oracleOpen', oracle);
  document.querySelector('meta[name="theme-color"]').content = oracle ? '#15121e' : '#5834d9';
  for (const a of document.querySelectorAll('.legalLinks a')) {
    if (a.hash === location.hash) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  if (heading) heading.focus({ preventScroll: true });
  const archive = location.hash === '#ziehungen';
  const astro = location.hash === '#astro';
  el('archive').hidden = !archive;
  el('astroPanel').hidden = !astro;
  el('oraclePanel').hidden = !oracle;
  if (oracle) oracleView ??= setupOracle(el('oraclePanel'), showTipNumber, tipArchive);
  oracleView?.display();
  el('latestHero').hidden = astro || oracle;
  el('statistics').hidden = archive || astro || oracle;
  document.querySelectorAll('nav a').forEach((a) => {
    if (!legal && a.hash === (oracle ? '#siegelorakel' : archive || astro ? location.hash : '#statistik'))
      a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  if (astro && !updateAstro) {
    updateAstro = setupAstro(notify, showTipNumber, tipArchive);
  }
  if (archive) renderArchive();
  else if (location.hash === '#vergleich') {
    metric = 'gapDelta';
    switchView('gap');
  } else if (location.hash === '#pausen') {
    if (metric === 'gapDelta') metric = 'gap';
    switchView('gap');
  } else if (location.hash === '#liste' && view !== 'table') switchView('table');
  if (ranking) {
    el('rankTitle').focus({ preventScroll: true });
    el('sealRanking').scrollIntoView();
  } else window.scrollTo(0, 0);
  if (!legal) check();
}
function modal(markup) {
  el('detail').innerHTML = markup;
  el('dialog').showModal();
  el('dialog').scrollTop = 0;
}
function explain() {
  modal(`<h2 id="modalHeading">So wird gezählt</h2>
    <p>Wir zählen die sechs Hauptzahlen jeder regulären Ziehung im ausgewählten Zeitraum. Superzahl und Zusatzzahl bleiben außen vor.</p>
    <p>Der Prozentwert zeigt den Anteil der Ziehungen, in denen eine Zahl vorkam. Die Farbskala reicht vom niedrigsten bis zum höchsten Wert im Zeitraum. Die Balken vergleichen jede Zahl mit der häufigsten.</p>
    <p>Die Ziehungspause zählt, wie viele Ziehungen seit dem letzten Treffer vergangen sind. Bei 0 war die Zahl zuletzt dabei. Wir berücksichtigen den gewählten Wochentag und suchen bei Bedarf auch vor dem gewählten Zeitraum. Je dunkler das Feld in der Pausenansicht, desto länger die Pause.</p>
    <p>Der Durchschnitt umfasst alle abgeschlossenen Pausen zwischen zwei Treffern. Bei zwei Treffern in Folge zählt die Pause als 0. Für den Rekord zählen auch die Ziehungen vor dem ersten Treffer und die laufende Pause. Alle Pausen beziehen sich auf das gesamte Archiv für den gewählten Ziehungstag.</p>
    <p>„Über Ø“ zeigt nur Zahlen, deren aktuelle Pause länger ist als ihr eigener Durchschnitt. Die Liste ist nach der Differenz in Ziehungen sortiert. Eine längere Pause erhöht die Chance bei der nächsten Ziehung nicht.</p>
    <p>Die Häufigkeitsranglisten zeigen jeweils fünf Zahlen. Bei Gleichstand steht die kleinere Zahl zuerst.</p>
    <p>Grundlage ist das <a href="https://www.westlotto.de/service/downloads/downloads.html" target="_blank" rel="noopener noreferrer">Archiv von WestLotto</a> seit Oktober 1955. „Alle Ziehungstage“ umfasst auch frühere Sonntagsziehungen. Die gemeinsame Mittwochsziehung zählt seit Dezember 2000.</p>
    <p>Die Auswertung prüft mittwochs und samstags ab 21 Uhr auf neue Daten und holt verpasste Aktualisierungen beim Öffnen nach.</p>`);
}
// Both tip views always use the complete archive, regardless of the statistics filters.
function showTipNumber(n) {
  showNumber(n, tipArchive.totals);
}
function showNumber(n, archiveStats) {
  const table = archiveStats ?? items;
  const rows = archiveStats ? draws : selected;
  const summary = archiveStats
    ? num(rows.length) + ' Ziehungen · ' + fmt(rows[0].date) + ' – ' + fmt(rows.at(-1).date)
    : el('summary').textContent;
  const day = archiveStats ? 'Alle Ziehungstage' : el('day').selectedOptions[0].text;
  const { count, last, gap, avgGap, maxGap, maxStart, maxEnd, gapDelta } = table[n - 1];
  const rank = table.filter((item) => item.count > count).length + 1;
  const recent = rows
    .filter((row) => row.numbers.includes(n))
    .slice(-4)
    .reverse();
  modal(`<h2 id="modalHeading">Lottozahl ${n}</h2>
    <p>${summary}</p>
    <div class="metrics"><div><b>${num(count)}×</b>Gezogen</div><div><b>${percent(count, rows.length)}</b>Anteil</div><div><b>${rank}.</b>Rang</div></div>
    <div class="gapDetail"><b>${gap ?? '–'}</b><span>${gapText(gap)}${!count && last ? '<small>Letzter Treffer am ' + fmt(last) + ' vor dem gewählten Zeitraum</small>' : ''}</span></div>
    <div class="gapHistory">
      <h3>Pausen in Ziehungen</h3>
      <div class="recent"><span>Durchschnitt</span><b>${formatMean(avgGap)}</b></div>
      <div class="recent"><span>Abweichung vom Ø</span><b>${formatDelta(gapDelta)}</b></div>
      <div class="recent"><span>Längste Pause</span><b>${maxGap}</b></div>
      ${maxStart ? `<small>Ohne Treffer vom ${fmt(maxStart)} bis ${fmt(maxEnd)}${gap === maxGap ? ' (laufend)' : ''}</small>` : ''}
      <small>Gesamtes Archiv · ${day}</small>
    </div>
    ${count ? '<h3>Zuletzt gezogen</h3>' + recent.map((row) => '<div class="recent"><span>' + dayName(row.date) + '</span><b>' + fmt(row.date) + '</b></div>').join('') : '<p>Diese Zahl wurde im ausgewählten Zeitraum nicht gezogen.</p>'}
    <p>Im Durchschnitt kam jede Zahl hier ${((rows.length * 6) / 49).toFixed(1).replace('.', ',')}-mal vor.</p>`);
}

function saveCSV(name, rows) {
  const blob = new Blob(['\ufeff' + rows.map((row) => row.join(';')).join('\r\n')], {
    type: 'text/csv;charset=utf-8',
  });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name + '.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 3000);
}
el('export').onclick = () => {
  const start = selected[0].date,
    end = selected.at(-1).date;
  const day = el('day').selectedOptions[0].text;
  const prefix = view === 'gap' && metric === 'gapDelta' ? 'Lotto-Pausenvergleich_' : 'Lotto-Statistik_';
  saveCSV(prefix + start + '_' + end + '_' + day, [
    [
      'Zahl',
      'Gezogen',
      'Anteil',
      'Zuletzt gezogen',
      'Anzahl Ziehungen',
      'Von',
      'Bis',
      'Ziehungstag',
      'Ziehungen seit letztem Treffer',
      'Durchschnittliche Pause (Ziehungen)',
      'Längste Pause (Ziehungen)',
      'Rekord von',
      'Rekord bis',
      'Aktuelle Pause minus Durchschnitt (Ziehungen)',
    ],
    ...(view === 'gap' && metric === 'gapDelta' ? aboveAverage(items) : items).map(
      ({ n, count, last, gap, avgGap, maxGap, maxStart, maxEnd, gapDelta }) => [
        n,
        count,
        percent(count),
        fmt(last),
        selected.length,
        fmt(start),
        fmt(end),
        day,
        gap,
        formatMean(avgGap),
        maxGap,
        fmt(maxStart),
        fmt(maxEnd),
        formatMean(gapDelta),
      ],
    ),
  ]);
};
el('downloadYear').onclick = () =>
  saveCSV('Lotto-Ziehungen_' + el('year').value, [
    ['Datum', 'Zahl 1', 'Zahl 2', 'Zahl 3', 'Zahl 4', 'Zahl 5', 'Zahl 6', 'Superzahl'],
    ...yearDraws.map((d) => [fmt(d.date), ...d.numbers, d.extra]),
  ]);

let busy = false,
  lastCheck = 0,
  toastTimer;
function notify(text) {
  clearTimeout(toastTimer);
  el('toast').textContent = text;
  el('toast').hidden = false;
  toastTimer = setTimeout(() => (el('toast').hidden = true), 3500);
}
async function check(manual = false) {
  if (busy || (!manual && legalPage())) return;
  if (!manual && (draws.at(-1).date >= expected() || Date.now() - lastCheck < 3600000)) return;
  busy = true;
  lastCheck = Date.now();
  el('refresh').disabled = true;
  const previous = draws.length;
  try {
    let fresh;
    if (hosted) {
      // A local preview or a restricted web host may lack Internet access.
      // In that case the browser can still read WestLotto's public CORS feed.
      try {
        const res = await fetch('/draws.csv', {
          method: manual ? 'POST' : 'GET',
          cache: 'no-store',
          signal: AbortSignal.timeout(9000),
        });
        if (res.ok && !res.headers.get('X-Update-Failed')) {
          fresh = merge(draws, parse(await res.text()));
        }
      } catch {
        /* Use the direct feed below. */
      }
    }
    draws = fresh ?? (await download(draws));
    if (saveArchive.checked && draws.length > seedSize) {
      try {
        if (localStorage.getItem(storageKey) !== null) writeArchive();
      } catch {
        /* optional cache */
      }
    }
    const waiting = draws.at(-1).date < expected();
    el('warning').hidden = !waiting;
    if (waiting)
      el('warning').textContent =
        'WestLotto hat noch keine neueren Ergebnisse geliefert. Stand ' + fmt(draws.at(-1).date) + '.';
    if (draws.length > previous) {
      showDraws();
      notify('Daten aktualisiert · ' + fmt(draws.at(-1).date));
    } else if (manual && !waiting) notify('Die Daten sind aktuell.');
  } catch {
    el('warning').hidden = false;
    el('warning').textContent =
      'Aktualisierung fehlgeschlagen. Die gespeicherten Ziehungen bis ' +
      fmt(draws.at(-1).date) +
      ' bleiben verfügbar.';
  } finally {
    busy = false;
    el('refresh').disabled = false;
  }
}
el('scale').innerHTML = colors
  .filter((_, i) => !(i % 2))
  .map((c) => '<span style="background:' + c + '"></span>')
  .join('');
el('info').onclick = explain;
el('close').onclick = () => el('dialog').close();
el('dialog').onclick = (event) => {
  if (event.target === el('dialog')) {
    const { x, y, width, height } = el('dialog').getBoundingClientRect();
    if (event.clientX < x || event.clientX > x + width || event.clientY < y || event.clientY > y + height)
      el('dialog').close();
  }
};
el('statistics').addEventListener('click', (event) => {
  const btn = event.target.closest('[data-n]');
  if (btn) showNumber(Number(btn.dataset.n));
});
el('day').onchange = el('span').onchange = render;
el('order').onchange = renderList;
el('gapControls').onclick = (event) => {
  const button = event.target.closest('button[data-metric]');
  if (!button) return;
  metric = button.dataset.metric;
  history.replaceState(null, '', metric === 'gapDelta' ? '#vergleich' : '#pausen');
  render();
};
el('year').onchange = renderArchive;
for (const name of ['grid', 'gap', 'table']) {
  el(name + 'Btn').onclick = () => {
    switchView(name);
    history.replaceState(
      null,
      '',
      { grid: '#statistik', gap: metric === 'gapDelta' ? '#vergleich' : '#pausen', table: '#liste' }[name],
    );
  };
}
el('refresh').onclick = () => check(true);
window.addEventListener('hashchange', route);
showDraws();
route();
setInterval(() => check(), 15 * 60000);
window.addEventListener('online', () => {
  lastCheck = 0;
  check();
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    oracleView?.display();
    check();
  }
});
