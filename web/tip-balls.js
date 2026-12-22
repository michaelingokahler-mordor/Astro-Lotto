export function markerText({ count, gap, frequent }) {
  const pause =
    gap === null
      ? 'Bisher nicht gezogen'
      : gap === 0
        ? 'In der letzten Ziehung dabei'
        : 'Pause von ' + gap + (gap === 1 ? ' Ziehung' : ' Ziehungen');
  return `${pause} · ${count} Treffer${frequent ? ' · Top 5' : ''}`;
}

export function gapIndicator(gap) {
  return `<span class="gapCount" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11a9 9 0 1 1 2.8 7M3 5v6h6M12 7v5l3 2"/></svg>${gap ?? '–'}</span>`;
}
