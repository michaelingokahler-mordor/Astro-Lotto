import { birthday, upcoming, createTip } from '../astro.js';

const el = (id) => document.getElementById(id);
const deg = (value) => value.toFixed(2).replace('.', ',') + '°';
const formatDay = new Intl.DateTimeFormat('de-DE', {
  timeZone: 'Europe/Berlin',
  weekday: 'long',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});
const when = (draw) => formatDay.format(draw.time) + ' · ' + draw.localTime + ' Uhr';
const badgeClass = {
  sign: 'starPick',
  birth: 'ownPick',
  venus: 'planetPick',
  jupiter: 'planetPick',
  saturn: 'planetPick',
};
const description = {
  sign: 'Sternzeichen',
  birth: 'Quersumme',
  venus: 'Venus',
  jupiter: 'Jupiter',
  saturn: 'Saturn',
};
const moved = ({ original, n }) => (original === n ? '' : ' → ' + n);

export function setupAstro(notify) {
  const input = el('birthday');
  const select = el('targetDate');
  const example = birthday('15.05.1985');
  let submitted = null;
  let copyValue = '';
  let timer;

  function display() {
    clearTimeout(timer);
    if (el('astroPanel').hidden) return;
    const schedule = upcoming();
    const previous = select.value;
    select.replaceChildren(...schedule.map((draw) => new Option(when(draw), draw.date)));
    const draw = schedule.find((d) => d.date === previous) ?? schedule[0];
    select.value = draw.date;
    const person = submitted ?? example;
    const { balls, sky } = createTip(person, draw);
    const sorted = [...balls].sort((a, b) => a.n - b.n);
    copyValue = sorted.map((b) => b.n).join(' · ');
    el('copyText').hidden = true;
    el('copyText').value = '';
    el('tipTitle').textContent = submitted ? 'Deine Glückszahlen' : 'Beispiel für den 15.05.1985';
    el('tipDate').textContent = when(draw);
    el('tipBalls').innerHTML = sorted
      .map(
        ({ n, source }) =>
          `<span class="luckyBall ${badgeClass[source]}" title="${description[source]}" aria-label="${n}, ${description[source]}">${n}</span>`,
      )
      .join('');
    const [first, second, sum, ...planets] = balls;
    const signNumbers = [first.n, second.n];
    el('signName').textContent = 'Sternzeichen ' + person.sign;
    el('signStory').innerHTML =
      'Aus der Reihe ' +
      person.options.map((n) => (signNumbers.includes(n) ? `<strong>${n}</strong>` : n)).join(' · ');
    el('signBalls').innerHTML = signNumbers.map((n) => `<span class="mini">${n}</span>`).join('');
    el('sumStory').textContent = 'Die Ziffern des Geburtsdatums ergeben ' + person.sum + moved(sum) + '.';
    el('sumBalls').innerHTML = `<span class="mini">${sum.n}</span>`;
    el('planetBalls').innerHTML = planets
      .map(
        (planet) =>
          `<div><dt>Mond → ${description[planet.source]}</dt>
      <dd>${deg(planet.angle)}</dd>
      <dd class="planetNumber">${planet.n === planet.original ? '' : `${planet.original} →`} <span class="mini">${planet.n}</span></dd></div>`,
      )
      .join('');
    el('astroSource').href = 'https://www.zodiacsign.com/zodiac-signs/' + person.slug + '/';
    el('signRule').textContent =
      `Schritt ${person.day} ergibt die ${first.n}, Schritt ${person.day + 1} die ${second.n}.`;
    el('sumRule').textContent =
      sum.n === sum.original ? '' : 'Aus ' + sum.original + ' wird die nächste freie Zahl ' + sum.n + '.';
    el('skyRule').textContent =
      [
        'Mond ' + deg(sky.moon),
        ...planets.map(({ source }) => description[source] + ' ' + deg(sky[source])),
      ].join(' · ') + '.';
    el('sectorRule').textContent = planets
      .map(
        (planet) =>
          description[planet.source] + ' liegt in Abschnitt ' + planet.original + moved(planet) + '.',
      )
      .join(' ');
    timer = setTimeout(display, Math.max(1000, schedule[0].time.getTime() - Date.now() + 100));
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
    submitted = person;
    el('clearBirth').hidden = false;
    display();
    if (window.innerWidth <= 760) el('tipTitle').scrollIntoView({ block: 'start' });
  });
  input.addEventListener('input', () => {
    input.removeAttribute('aria-invalid');
    el('birthError').hidden = true;
    el('clearBirth').hidden = !input.value;
    if (submitted) {
      submitted = null;
      display();
    }
  });
  select.addEventListener('change', display);
  function resetBirth() {
    input.value = '';
    input.dispatchEvent(new Event('input'));
    el('astroExplanation').open = false;
  }
  // Also clear the form when a page is retained in the browser's back/forward cache.
  window.addEventListener('pagehide', resetBirth);
  el('clearBirth').onclick = () => {
    resetBirth();
    input.focus();
  };
  el('copyTip').onclick = async () => {
    try {
      await navigator.clipboard.writeText(copyValue);
      notify('Sechs Zahlen kopiert');
    } catch {
      const field = el('copyText');
      field.hidden = false;
      field.value = copyValue;
      field.select();
    }
  };
  window.addEventListener('pageshow', display);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) display();
  });
  return display;
}
