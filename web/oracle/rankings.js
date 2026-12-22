import { createRankings, rankSeals } from '../../rankings.js';

const number = (n) => n.toLocaleString('de-DE');
const date = (value) => value.split('-').reverse().join('.');
const percent = (n, count) => ((100 * n) / count).toFixed(2).replace('.', ',') + ' %';
const icon = (item) =>
  `<svg viewBox="0 0 700 700" aria-hidden="true"><path d="${item.normal}" fill="none" stroke="currentColor"
    stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const normalize = (value) => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');

export function setupRanking($, seals, openSeal) {
  const { series, fixed, append } = createRankings(seals, JSON.parse($('rankHistory').textContent));
  const metric = $('rankMetric'),
    days = $('rankDays'),
    query = $('rankQuery');
  const sheet = $('rankSheet'),
    body = $('rankRows');
  let moon = false,
    fixedDays = 'all',
    selected,
    rows,
    archive,
    nextDraw = series.all.count,
    running = false;

  function showSelected() {
    const row = rows.find((r) => seals[r.index].id === selected);
    $('rankCurrent').textContent = seals[row.index].name + ' · Platz ' + row.rank;
    body.querySelector('.selectedSeal')?.classList.remove('selectedSeal');
    body.querySelector(`[data-rank-id="${selected}"]`)?.closest('tr').classList.add('selectedSeal');
  }

  function table(reset = true) {
    const q = normalize(query.value.trim());
    const total = metric.value === 'total';
    const list = rows.filter(({ index }) => {
      const item = seals[index];
      return !q || normalize(item.name).includes(q) || item.id === Number(q);
    });
    const restore = body.contains(document.activeElement) ? document.activeElement.dataset.rankId : null;
    body.innerHTML = list
      .map(({ index, hits, score, rank, total: matches }) => {
        const item = seals[index];
        return `<tr>
        <th scope="row"><button type="button" data-rank-id="${item.id}" aria-label="Platz ${rank}, ${item.name}, Siegel ${item.id} im Orakel öffnen">
          <span class="place">${rank}</span>${icon(item)}<span class="rankName">${item.name}<span>Nr. ${item.id}</span></span>
        </button></th>
        <td class="hitScore">${number(score)}${total ? '' : '<span>' + percent(score, active().count) + '</span>'}</td>
        ${hits
          .slice(3)
          .map((count) => `<td>${number(count)}</td>`)
          .join('')}
        ${total ? '' : '<td>' + number(matches) + '</td>'}
        ${moon ? '' : '<td class="fixedTip">' + fixed[index].join(' · ') + '</td>'}
      </tr>`;
      })
      .join('');
    $('rankEmpty').hidden = !!list.length;
    $('rankCount').textContent = `${list.length} von ${seals.length} Siegeln`;
    showSelected();
    if (reset) sheet.scrollTo(0, 0);
    if (restore) body.querySelector(`[data-rank-id="${restore}"]`)?.focus({ preventScroll: true });
  }
  function active() {
    return moon ? series.moon : series[days.value];
  }

  function render(reset = true) {
    const stats = active();
    const total = metric.value === 'total';
    rows = rankSeals(stats, metric.value);
    const winners = rows.filter((r) => r.rank === 1);
    const best = winners[0];
    const only = winners.length === 1;
    const label = total ? 'Richtige insgesamt' : metric.value + '+ Richtige';
    $('rankOriginal').setAttribute('aria-pressed', String(!moon));
    $('rankMoon').setAttribute('aria-pressed', String(moon));
    $('rankIntro').textContent = total
      ? 'Wie viele Hauptzahlen hätte jedes Siegel über alle Ziehungen hinweg richtig getippt?'
      : `Wie oft hätte jedes Siegel mindestens ${metric.value} Richtige erzielt?`;
    $('rankRotation').hidden = !moon;
    $('rankPlace').textContent = only ? 'Platz 1' : 'Geteilter Platz 1';
    $('rankIcon').innerHTML = winners.length <= 2 ? winners.map((r) => icon(seals[r.index])).join('') : '';
    $('rankNames').textContent = winners.map((r) => seals[r.index].name).join(' · ');
    $('rankTip').innerHTML = moon
      ? 'Wechselnder Tipp nach Mondstand'
      : only
        ? fixed[best.index].map((n) => `<b>${n}</b>`).join('')
        : 'Feste Tipps ohne Drehung';
    $('rankScore').innerHTML = total
      ? `<strong>${number(best.score)}</strong> Richtige insgesamt`
      : `<strong>${number(best.score)}<span> von ${number(stats.count)}</span></strong>
         Mindestens ${metric.value} Richtige · ${percent(best.score, stats.count)}`;
    $('rankScope').textContent =
      `${number(stats.count)} Ziehungen · ${date(stats.first)} – ${date(stats.last)}`;
    $('rankColumn').textContent = total ? 'Gesamt' : label;
    $('rankTotal').hidden = total;
    $('rankFixed').hidden = moon;
    $('rankRareCount').textContent = '(' + stats.highlights.length + ')';
    $('rankRare').innerHTML =
      [...stats.highlights]
        .reverse()
        .map(
          ({ index, date: day, tip, matched }) =>
            `<div><strong>${seals[index].name} · ${matched.length} Richtige</strong>
        <span>${date(day)}</span><div class="matched" aria-label="Tipp">${tip.map((n) => (matched.includes(n) ? `<b>${n}</b>` : `<s>${n}</s>`)).join('')}</div></div>`,
        )
        .join('') || '<p>Kein Tipp mit mindestens fünf Richtigen.</p>';
    table(reset);
  }

  function setMoon(value) {
    moon = value;
    days.disabled = moon;
    days.value = moon ? 'weekly' : fixedDays;
    render();
  }
  $('rankOriginal').onclick = () => setMoon(false);
  $('rankMoon').onclick = () => setMoon(true);
  days.onchange = () => {
    fixedDays = days.value;
    render();
  };
  metric.onchange = () => render();
  query.oninput = () => table();
  body.onclick = (event) => {
    const button = event.target.closest('button[data-rank-id]');
    if (button) openSeal(Number(button.dataset.rankId), moon);
  };
  $('rankCurrent').onclick = () => {
    if (query.value) {
      query.value = '';
      table();
    }
    const button = body.querySelector(`[data-rank-id="${selected}"]`);
    sheet.scrollTop +=
      button.getBoundingClientRect().top -
      sheet.getBoundingClientRect().top -
      sheet.clientHeight / 2 +
      button.offsetHeight / 2;
    button.focus({ preventScroll: true });
  };

  function select(id, rotated) {
    selected = id;
    if (!rows) setMoon(rotated);
    else showSelected();
    $('rankLink').onclick = () => {
      setMoon(rotated);
      $('sealRanking').scrollIntoView();
    };
  }

  // Draws arrive in order, either with the initial archive or from a refresh.
  // Yield between dates when catching up so the rest of the oracle stays interactive.
  function advance() {
    running = true;
    const start = performance.now();
    while (nextDraw < archive.length) {
      append(archive[nextDraw++]);
      if (performance.now() - start > 20) break;
    }
    if (nextDraw < archive.length) {
      $('rankScope').textContent =
        'Rangliste wird aktualisiert · ' + number(series.all.count) + ' von ' + number(archive.length);
      setTimeout(advance, 0);
    } else {
      running = false;
      render(false);
    }
  }
  function update(draws) {
    archive = draws;
    if (!running && nextDraw < draws.length) advance();
  }
  return { select, update };
}
