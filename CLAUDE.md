# One More Stone — feste Arbeitsregeln

Browser-Spiel (three.js WebGPU/TSL, Vite + TypeScript, Trystero-Koop). Live: https://blacky666.github.io/OneMoreStoneWeb/
Repo: `blacky666/OneMoreStoneWeb`. Der Unreal-Prototyp ist archiviert (`archiv/unreal/`).

1. **Keine erfundenen Zahlen.** Werte nur aus Vorgaben des Nutzers oder aus Messungen. Alles andere ist ein
   markierter `TESTWERT` (Spielwerte in `src/config.ts`).
2. **Nichts als erledigt melden, was nicht geprüft ist.** Optik immer mit eigenen Spielbildern prüfen (Playwright,
   Hooks `window.__oms`), nicht nur mit Tests.
3. **Grafik = folio-2025 von Bruno Simon 1:1** (MIT, `src/folio/`, `public/folio/`). Abweichungen nur auf Wunsch des
   Nutzers; Vorbild selbst ansehen und vergleichen.
4. **Vorgaben und Daten:** `docs/VORGABEN.md` (alles aus dem Unreal-Prototyp). Erkenntnisse, Nutzer-Regeln und Fehler
   mit Ursache in `docs/HANDBUCH.md` (Lektionen-Tabelle).
5. Befehle für den Nutzer nur als kurzer Skriptaufruf.
6. Kommunikation Deutsch, knapp; Code-Kommentare und Commits Englisch.
7. Spec/Plan: `.superpowers/specs/`, `.superpowers/plans/` (nicht versioniert).
8. Deploy: `git push` auf `main` → GitHub Actions → Pages. Einen fehlgeschlagenen Pages-Lauf nie neu starten,
   sondern neu pushen.

## Häufige Befehle

| Zweck | Befehl |
|---|---|
| Entwicklungsserver | `npm run dev` |
| Typprüfung | `npx tsc --noEmit` |
| Tests | `npm test` |
| Produktions-Build | `npm run build` |
| Modelle (Figur, Hacke, Stein, Fels) | `H:/Entwicklung/Software/Blender/blender.exe --background --factory-startup --python tools/blender/build_models.py` |
| Blatt-Textur | `python tools/textures/leaf_sdf.py` |
