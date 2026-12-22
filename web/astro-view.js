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
  gap: 'pausePick',
  fallback: 'pausePick',
};
const description = {
  sign: 'Sternzeichen',
  birth: 'Quersumme',
  venus: 'Venus',
  jupiter: 'Jupiter',
  gap: 'Ziehungspause',
  fallback: 'Ziehungspause',
};
const moved = ({ original, n }) => (original === n ? '' : ' → ' + n);

export function setupAstro(getArchive, notify) {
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
    const { balls, sky, asOf } = createTip(person, draw, getArchive());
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
    el('tipNote').textContent =
      'Ziehungspausen bis ' +
      asOf.split('-').reverse().join('.') +
      (draw === schedule[1]
        ? ' · Der Tipp kann sich nach der nächsten Ziehung ändern.'
        : ' · Alle Ziehungstage');
    const [sign, sum, venus, jupiter, ...gaps] = balls;
    el('signName').textContent = 'Sternzeichen ' + person.sign;
    el('signStory').textContent = 'Aus der Reihe ' + person.options.join(' · ');
    el('sumStory').textContent = 'Die Ziffern des Geburtsdatums ergeben ' + person.sum + moved(sum) + '.';
    el('planetStory').textContent =
      'Vom Mond zur Venus ' + deg(venus.angle) + ' · zum Jupiter ' + deg(jupiter.angle);
    el('pauseStory').innerHTML = gaps
      .map((b) =>
        b.source === 'gap'
          ? 'Zahl ' +
            b.n +
            ' liegt ' +
            b.delta.toFixed(2).replace('.', ',') +
            ' Ziehungen über ihrem Schnitt.'
          : 'Zahl ' + b.n + ' hat eine der längsten aktuellen Pausen.',
      )
      .join('<br>');
    for (const [name, group] of [
      ['sign', [sign]],
      ['sum', [sum]],
      ['planet', [venus, jupiter]],
      ['pause', gaps],
    ]) {
      el(name + 'Balls').innerHTML = group.map((b) => '<span class="mini">' + b.n + '</span>').join('');
    }
    el('astroSource').href = 'https://www.zodiacsign.com/zodiac-signs/' + person.slug + '/';
    el('sumRule').textContent =
      sum.n === sum.original ? '' : 'Aus ' + sum.original + ' wird die nächste freie Zahl ' + sum.n + '.';
    el('skyRule').textContent =
      'Mond ' + deg(sky.moon) + ' · Venus ' + deg(sky.venus) + ' · Jupiter ' + deg(sky.jupiter) + '.';
    el('sectorRule').textContent =
      'Venus liegt in Abschnitt ' +
      venus.original +
      moved(venus) +
      ', Jupiter in Abschnitt ' +
      jupiter.original +
      moved(jupiter) +
      '.';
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
