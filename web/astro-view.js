import { birthday, createTip } from '../astro.js';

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

function setupRow(container, copy, field, title, notify) {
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
  return (balls, sign) => {
    const sorted = [...balls].sort((a, b) => a.n - b.n);
    value = sorted.map(({ n }) => n).join(' · ');
    field.hidden = true;
    field.value = '';
    container.innerHTML = sorted
      .map(({ n, source }) => {
        const isSign = source === 'sign';
        const label = isSign ? sign : names[source];
        return `<span class="astroNumber ${isSign ? 'starPick' : 'planetPick'}${isSign && sign.length > 6 ? ' longSign' : ''}" title="${label}" aria-label="${n}, ${label}" role="img">
        <span class="luckyBall">${n}</span>
        <span class="numberOrigin">${label}</span>
        ${isSign && sign.length > 6 ? '<span class="shortOrigin">Zeichen</span>' : ''}
      </span>`;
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

export function setupAstro(notify) {
  const input = el('birthday');
  const example = birthday('15.05.1985');
  const showSign = setupRow(el('tipBalls'), el('copyTip'), el('copyText'), 'Sternzeichenreihe', notify);
  const showPlanets = setupRow(
    el('planetBalls'),
    el('copyPlanets'),
    el('planetCopyText'),
    'Planetenreihe',
    notify,
  );
  let personal = false;

  function display(person = example) {
    personal = person !== example;
    const { signRow, planetRow, sky } = createTip(person);
    el('tipTitle').textContent = personal ? 'Deine Glückszahlen' : 'Beispiel für den 15.05.1985';
    showSign(signRow, person.sign);
    showPlanets(planetRow, person.sign);
    const [first, second] = signRow;
    const series = person.options
      .map((n) => (n === first.n || n === second.n ? `<strong>${n}</strong>` : n))
      .join(' · ');
    el('signStory').innerHTML = `Zahlen für ${person.sign} &nbsp; <span class="series">${series}</span>`;
    el('astroSource').href = 'https://www.zodiacsign.com/zodiac-signs/' + person.slug + '/';
    el('signRule').textContent =
      `Schritt ${person.day} ergibt die ${first.n}, Schritt ${person.day + 1} die ${second.n}.`;
    el('moonReference').textContent = 'Ekliptikale Länge des Mondes um 12 Uhr UTC · ' + deg(sky.moon);
    el('skyPositions').innerHTML = planetRow
      .map(
        ({ source, angle, original }) =>
          `<tr><th scope="row">${names[source]}</th><td>${deg(angle)}</td><td>${original}</td></tr>`,
      )
      .join('');
    el('adjustments').innerHTML =
      adjustments('Sternzeichenreihe', signRow) + adjustments('Planetenreihe', planetRow);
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
  display();
}
