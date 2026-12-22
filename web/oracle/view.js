import { inflateSync, strFromU8 } from 'fflate';
import { upcoming } from '../../astro.js';
import { moonAngle } from '../../rankings.js';
import { setupRanking } from './rankings.js';
import { oracle, fit } from '../../oracle.js';
import { markerText, gapIndicator } from '../tip-balls.js';

const path = (lines) => lines.map((l) => 'M' + l.join(' ')).join('');
const names = { glasya: 'Glasya-Labolas', asmodeo: 'Asmodäus', camio: 'Caim', ronove: 'Ronové' };
const number = (id) => String(id).padStart(2, '0');
const fmt = (n, d = 2) => n.toFixed(d).replace('.', ',');
const displayName = (item) => number(item.id) + ' · ' + item.name;
const drawingDate = new Intl.DateTimeFormat('de-DE', {
  timeZone: 'Europe/Berlin',
  weekday: 'short',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});
// Pick a corner with enough clearance for the label, keeping the top left
// default where possible. These offsets are visual only and never affect rank.
function labelPosition(c, shape) {
  const radius = c.rank <= 6 ? 27 : 21;
  const x = 100 * (c.index % 7),
    y = 100 * Math.floor(c.index / 7);
  let best = -1,
    corner = 0;
  for (let k = 0; k < 4; k++) {
    const cx = x + (k % 2 ? 76 : 24),
      cy = y + (k > 1 ? 76 : 24);
    let room = Infinity;
    for (const line of shape)
      for (let i = 1; i < line.length; i++) {
        const [x0, y0] = line[i - 1];
        const dx = line[i][0] - x0,
          dy = line[i][1] - y0;
        const t = Math.max(0, Math.min(1, ((cx - x0) * dx + (cy - y0) * dy) / (dx * dx + dy * dy || 1)));
        room = Math.min(room, (cx - x0 - t * dx) ** 2 + (cy - y0 - t * dy) ** 2);
      }
    if (room > best) {
      best = room;
      corner = k;
    }
    if (room >= radius * radius) break;
  }
  return (corner % 2 ? ' east' : '') + (corner > 1 ? ' south' : '');
}

// Unpack the whole gallery locally on first use. Switching seals makes no network requests.
export function setupOracle(panel, showTipNumber, initialArchive) {
  const $ = (id) => panel.querySelector('#' + id);
  const data = JSON.parse(
    strFromU8(inflateSync(Uint8Array.from(atob($('sealData').textContent), (ch) => ch.charCodeAt(0)))),
  );
  let rotations = [],
    timer;
  $('sealStars').innerHTML = Array.from(
    { length: 290 },
    (_, i) =>
      '<circle cx="' +
      ((i * 57.665) % 100) +
      '%" cy="' +
      ((i * i * 18.659) % 100) +
      '%" fill="#ead1ad" opacity="' +
      (0.12 + (i % 7) * 0.05) +
      '" r="' +
      (i % 9 === 1 ? 1.1 : 0.65) +
      '"/>',
  ).join('');
  $('ticks').innerHTML = Array.from(
    { length: 180 },
    (_, i) =>
      '<path d="M300 22v' +
      (i % 5 ? 7 : 22) +
      '" transform="rotate(' +
      2 * i +
      ' 300 300)" opacity="' +
      (i % 5 ? 0.4 : 0.9) +
      '"/>',
  ).join('');
  $('compass').innerHTML = Array.from(
    { length: 8 },
    (_, i) => '<use href="#needle" transform="rotate(' + 45 * i + ' 300 300)"/>',
  ).join('');
  for (const item of data) {
    item.name = names[item.key] || item.key[0].toUpperCase() + item.key.slice(1);
    item.normal = path(fit(item.lines));
    $('spirit').add(new Option(displayName(item), item.id));
  }

  let archive = initialArchive,
    result,
    view = 'over',
    current,
    focusN = 0,
    copyTimer;
  const ranking = setupRanking($, data, (id, moon) => {
    $('angle').selectedIndex = moon ? Math.max(1, $('angle').selectedIndex) : 0;
    pick(id);
    changeView('over');
    if (location.hash !== '#siegelorakel') location.hash = '#siegelorakel';
    $('spirit').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  });
  const position = (cell) => (cell.value ? `Platz ${cell.rank} im Siegel` : 'Keine Siegelspur');
  const fieldText = (cell) => `Zahl ${cell.number}, ${position(cell)}${cell.rank <= 6 ? ', im Tipp' : ''}`;

  function showValue(n) {
    focusN = n;
    panel.querySelectorAll('[data-n]').forEach((node) => {
      const active = Number(node.dataset.n) === n;
      node.classList.toggle('active', active);
      if (node.classList.contains('sealCell')) node.setAttribute('aria-pressed', String(active));
    });
    const cell = result.cells.find((c) => c.number === n);
    if (view === 'line') {
      const rotation = $('angle').selectedIndex;
      const orientation = rotation
        ? fmt(rotations[rotation].angle, 3) + '° im Uhrzeigersinn'
        : 'Vereinfachtes Siegel';
      $('caption').innerHTML = `<b>${current.name}</b> · ${orientation}`;
    } else if (cell) {
      $('caption').innerHTML =
        `<b>Zahl ${cell.number}</b> · ${position(cell)}${cell.rank <= 6 ? ' · Im Tipp' : ''}`;
    } else {
      $('caption').textContent =
        view === 'over'
          ? 'Wähle ein Feld, um seinen Platz im Siegel zu sehen.'
          : 'Unter jeder Zahl steht ihr Platz im Siegel. Die ersten sechs sind gold markiert.';
    }
  }
  function changeView(state) {
    view = state;
    $('board').dataset.view = state;
    for (const btn of panel.querySelectorAll('[data-state]'))
      btn.setAttribute('aria-pressed', String(btn.dataset.state === state));
    showValue(state === 'line' ? 0 : focusN);
  }
  function pick(id) {
    const item = data[id - 1];
    current = item;
    $('spirit').value = id;
    for (const key of ['stamp', 'large']) $(key).setAttribute('d', item.stamp);
    $('comptitle').textContent = displayName(item);
    $('simple').setAttribute('d', item.normal);
    draw();
  }
  function draw() {
    const item = current;
    const a = $('angle').selectedIndex;
    const { angle } = rotations[a];
    result = oracle(item.lines, angle);
    $('skytext').textContent = a
      ? 'Der Mond dreht das Siegel um ' + fmt(angle, 3) + '° im Uhrzeigersinn.'
      : 'Mit dem Mond wechselt der Tipp je nach Ziehung.';
    $('board').innerHTML =
      result.cells
        .map(
          (c) =>
            '<button class="sealCell' +
            (c.rank <= 6 ? ' chosen' : '') +
            (c.value === 0 ? ' empty' : '') +
            labelPosition(c, result.shape) +
            '" data-n="' +
            c.number +
            '" aria-label="' +
            fieldText(c) +
            '"><span>' +
            c.number +
            '</span><b>' +
            (c.value ? '#' + c.rank : '–') +
            '</b></button>',
        )
        .join('') +
      '<svg class="trace" viewBox="0 0 700 700" aria-hidden="true"><path d="' +
      path(result.shape) +
      '"/></svg>';
    $('whose').textContent = 'Tipp von ' + item.name;
    $('balls').innerHTML = result.tip
      .map(
        (n) =>
          `<button type="button" class="sealBall" data-n="${n}" aria-haspopup="dialog"><span class="luckyBall">${n}</span></button>`,
      )
      .join('');
    ranking.select(item.id, a > 0);
    updateMarkers(archive);
    $('manual').hidden = true;
    $('copytxt').textContent = 'Kopieren';
    showValue(0);
  }
  // Keep the selected cell, keyboard focus and the seal's geometry intact on archive updates.
  function updateMarkers(next) {
    archive = next;
    ranking.update(next.draws);
    $('sealScope').textContent = archive.scope;
    for (const button of $('balls').children) {
      const n = Number(button.dataset.n);
      const marker = archive.markers.get(n);
      const detail = `Zahl ${n} · ${current.name} · ${markerText(marker)}`;
      button.title = detail;
      button.setAttribute('aria-label', detail);
      button.classList.toggle('frequent', marker.frequent);
      button.style.setProperty('--depth', marker.depth.toFixed(5));
      button.querySelector('.gapCount')?.remove();
      button.insertAdjacentHTML('beforeend', gapIndicator(marker.gap));
    }
  }
  $('spirit').onchange = () => pick(+$('spirit').value);
  $('prev').onclick = () => pick(((current.id + data.length - 2) % data.length) + 1);
  $('next').onclick = () => pick((current.id % data.length) + 1);
  $('angle').onchange = draw;
  for (const btn of panel.querySelectorAll('[data-state]')) btn.onclick = () => changeView(btn.dataset.state);
  $('board').onclick = (event) => {
    const field = event.target.closest('button[data-n]');
    if (!field) return;
    const n = Number(field.dataset.n);
    showValue(focusN === n ? 0 : n);
  };
  $('balls').onclick = (event) => {
    const button = event.target.closest('button[data-n]');
    if (!button) return;
    const n = Number(button.dataset.n);
    if (view !== 'line') showValue(n);
    showTipNumber(n);
  };
  $('original').onclick = () => $('compare').showModal();
  for (const btn of panel.querySelectorAll('.close')) btn.onclick = () => btn.closest('dialog').close();
  $('all').onclick = () => {
    if (!$('tiles').children.length) {
      $('tiles').innerHTML = data
        .map(
          (item) =>
            '<button data-id="' +
            item.id +
            '"><small>' +
            number(item.id) +
            '</small><svg aria-hidden="true" viewBox="0 0 700 700"><path d="' +
            item.normal +
            '" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
            item.name +
            '</button>',
        )
        .join('');
    }
    for (const tile of $('tiles').children)
      tile.setAttribute('aria-pressed', String(+tile.dataset.id === current.id));
    $('gallery').showModal();
    const tile = $('tiles').children[current.id - 1];
    $('gallery').scrollTop = tile.offsetTop - ($('gallery').clientHeight - tile.offsetHeight) / 2;
    tile.focus({ preventScroll: true });
  };
  $('tiles').onclick = (e) => {
    const btn = e.target.closest('button[data-id]');
    if (btn) {
      pick(+btn.dataset.id);
      $('gallery').close();
      changeView('over');
    }
  };
  $('copy').onclick = async () => {
    clearTimeout(copyTimer);
    const old = result,
      text = result.tip.join(' ');
    try {
      await navigator.clipboard.writeText(text);
      if (result === old) $('copytxt').textContent = 'Kopiert';
    } catch {
      if (result !== old) return;
      $('manual').value = text;
      $('manual').hidden = false;
      $('manual').select();
      let ok = false;
      try {
        ok = document.execCommand('copy');
      } catch {}
      $('manual').hidden = ok;
      $('copytxt').textContent = ok ? 'Kopiert' : 'Markiert';
    }
    copyTimer = setTimeout(() => ($('copytxt').textContent = 'Kopieren'), 2500);
  };

  function display() {
    clearTimeout(timer);
    if (panel.hidden) {
      for (const dialog of panel.querySelectorAll('dialog[open]')) dialog.close();
      return;
    }
    const schedule = upcoming();
    const previous = $('angle').value;
    if (schedule[0].date !== rotations[1]?.date) {
      rotations = [
        { date: 'original', label: 'Original · ohne Drehung', angle: 0 },
        ...schedule.map((d) => ({
          date: d.date,
          label: 'Mond · ' + drawingDate.format(d.time) + ' · ' + d.localTime + ' Uhr',
          angle: moonAngle(d.time),
        })),
      ];
      $('angle').replaceChildren(...rotations.map((v) => new Option(v.label, v.date)));
      $('angle').value = rotations.some((v) => v.date === previous)
        ? previous
        : previous
          ? schedule[0].date
          : 'original';
      if (!current) {
        pick(43);
        changeView('over');
      } else if (previous !== $('angle').value) draw();
    }
    timer = setTimeout(display, Math.max(1000, schedule[0].time.getTime() - Date.now() + 100));
  }
  return { display, updateMarkers };
}
