import { birthday, createTip } from '../astro.js';
import { markerText, gapIndicator } from './tip-balls.js';

const el = (id) => document.getElementById(id);
const deg = (value) => value.toFixed(2).replace('.', ',') + '°';
const names = {
  mercury: 'Merkur',
  venus: 'Venus',
  mars: 'Mars',
  jupiter: 'Jupiter',
  saturn: 'Saturn',
  uranus: 'Uranus',
};

function setupRow(container, copy, field, title, notify, details) {
  container.onclick = (event) => {
    const button = event.target.closest('button[data-ball]');
    if (button) details(Number(button.dataset.ball));
  };
  let value;
  copy.onclick = async () => {
    const text = value;
    try {
      await navigator.clipboard.writeText(text);
      notify(title + ' kopiert');
    } catch {
      if (value !== text) return;
      field.hidden = false;
      field.value = text;
      field.select();
    }
  };
  return (balls, sign, markers) => {
    const sorted = [...balls].sort((a, b) => a.n - b.n);
    value = sorted.map(({ n }) => n).join(' · ');
    field.hidden = true;
    field.value = '';
    container.innerHTML = sorted
      .map(({ n, source }) => {
        const isSign = source === 'sign';
        const label = isSign ? sign : names[source];
        const marker = markers.get(n);
        const { depth, frequent, gap } = marker;
        const detail = `Zahl ${n} · ${label} · ${markerText(marker)}`;
        return `<button type="button" class="astroNumber${frequent ? ' frequent' : ''}" data-ball="${n}"
          style="--depth:${depth.toFixed(5)}" title="${detail}" aria-label="${detail}" aria-haspopup="dialog">
          <span class="luckyBall">${n}</span>
          ${isSign ? '' : `<span class="numberOrigin">${label}</span>`}
          ${gapIndicator(gap)}
        </button>`;
      })
      .join('');
  };
}

function adjustments(title, row) {
  const changes = row
    .filter((b) => b.original !== b.n)
    .map((b) => names[b.source] + ' ' + b.original + ' → ' + b.n);
  return changes.length ? `<p><strong>${title}</strong> · ${changes.join(' · ')}</p>` : '';
}

export function setupAstro(notify, showNumber, initialArchive) {
  let archive, current;
  const details = (n) => showNumber(n, archive.totals);
  const input = el('birthday');
  const example = birthday('15.05.1985');
  const showSign = setupRow(
    el('tipBalls'),
    el('copyTip'),
    el('copyText'),
    'Sternzeichenreihe',
    notify,
    details,
  );
  const showPlanets = setupRow(
    el('planetBalls'),
    el('copyPlanets'),
    el('planetCopyText'),
    'Planetenreihe',
    notify,
    details,
  );
  let personal = false;

  function renderRows() {
    showSign(current.signRow, current.sign, archive.markers);
    showPlanets(current.planetRow, current.sign, archive.markers);
  }

  function update(next) {
    archive = next;
    el('archiveScope').textContent =
      archive.scope +
      ' Die Filter der Statistik gelten hier nicht. Neue Ziehungen ändern nur die Markierungen.';
    if (current) renderRows();
  }
  function display(person = example) {
    personal = person !== example;
    const { signRow, planetRow, sky } = createTip(person);
    el('tipTitle').textContent = personal ? 'Deine Glückszahlen' : 'Beispiel für den 15.05.1985';
    current = { signRow, planetRow, sign: person.sign };
    renderRows();
    el('signName').textContent = person.sign;
    el('astroSource').href = 'https://www.zodiacsign.com/zodiac-signs/' + person.slug + '/';
    el('signRule').textContent =
      `Für ${person.sign} sind dort die Zahlen ${person.profile.join(', ')} angegeben.`;
    el('signSupplement').hidden = !person.additions.length;
    const extras = new Intl.ListFormat('de-DE').format(person.additions.map(String));
    el('extraNumbers').textContent =
      person.additions.length === 1
        ? `Für ${person.sign} kommt die ${extras} hinzu.`
        : `Für ${person.sign} kommen die Zahlen ${extras} hinzu.`;
    el('moonReference').textContent = 'Ekliptikale Länge des Mondes um 12 Uhr UTC · ' + deg(sky.moon);
    el('skyPositions').innerHTML = planetRow
      .map(
        ({ source, angle, original }) =>
          `<tr><th scope="row">${names[source]}</th><td>${deg(angle)}</td><td>${original}</td></tr>`,
      )
      .join('');
    el('adjustments').innerHTML = adjustments('Planetenreihe', planetRow);
  }

  el('birthForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const person = birthday(input.value);
    if (!person) {
      el('birthError').hidden = false;
      input.setAttribute('aria-invalid', 'true');
      input.focus();
      return;
    }
    el('clearBirth').hidden = false;
    display(person);
    if (window.innerWidth <= 760) el('tipTitle').scrollIntoView({ block: 'start' });
  });
  input.addEventListener('input', () => {
    input.removeAttribute('aria-invalid');
    el('birthError').hidden = true;
    el('clearBirth').hidden = !input.value;
    if (personal) display();
  });
  function resetBirth() {
    input.value = '';
    input.dispatchEvent(new Event('input'));
    el('astroExplanation').open = false;
  }
  window.addEventListener('pagehide', resetBirth);
  el('clearBirth').onclick = () => {
    resetBirth();
    input.focus();
  };
  update(initialArchive);
  display();
  return update;
}
