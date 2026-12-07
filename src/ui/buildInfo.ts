// Build version on the start screen (user 07.12.: "Build-Version mit Datum und Uhrzeit, damit ich weiß, ob ich die
// aktuelle Version sehe"). Time and commit are put in by vite.config.ts when building; shown in the player's local time.
declare const __BUILD_TIME__: string;
declare const __BUILD_COMMIT__: string;

export function buildLabel(iso: string, commit: string, timeZone?: string): string {
  const when = new Date(iso).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone });
  return commit ? `Build ${commit} · ${when}` : `Build ${when}`;
}

export function showBuild(el: HTMLElement): void {
  el.textContent = buildLabel(__BUILD_TIME__, __BUILD_COMMIT__);
}
