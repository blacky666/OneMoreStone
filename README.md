# One More Stone

Mittelalterliches Bauspiel im Browser: Stein für Stein von der Schmiede bis zur Burg, allein oder zu zweit.
three.js (WebGPU), Vite, TypeScript. Vorgaben und Daten: `docs/VORGABEN.md`. Der frühere Unreal-Prototyp liegt in
`archiv/unreal/`.

> Online: https://blacky666.github.io/OneMoreStoneWeb/

## Was drin ist

- Die Schmiede (`public/smithy.json`, erzeugt von `archiv/unreal/projekt/Tools/Blender/build_smithy.py`).
- Kamera schräg von oben wie in folio-2025. WASD/Pfeile laufen, Mausrad zoomt, mittlere Maustaste ziehen dreht die Ansicht.
- Am Fels klicken: abbauen (8 Schläge mit der Holzhacke, beidhändiger Schwung, jeder Schlag mit Splittern und Funken),
  fertige Steine landen auf dem Haufen neben dem Fels, E hebt sie auf (Start: 3, zwei Stapel).
- Setzen: mit der Maus auf eine Lücke zeigen und halten, der Stein fliegt an seinen Platz, Funken. Gold, Fortschritt,
  Meisterrollen-Abstände wie im Unreal-Prototyp.
- Bauhütte (E): Werkzeuge und Verbesserungen für Gold (Hacke Holz → Feuerstein → Eisen → Stahl, Tragkraft, Lauftempo,
  Setz-Tempo; Geselle, Schubkarren und Gerüst folgen), Skillbaum mit drei Zweigen für Meisterrollen. Jeder Eintrag zeigt
  vorher → nachher. Meisterrollen gibt es für jeden Bauabschnitt.
- Spielstand: ein Platz im Browser, speichert alle 60 s und beim Verlassen der Seite (Gastgeber).
- Ladebildschirm mit Fortschrittsbalken; Startbildschirm mit allen Tasten.
- Leitern erscheinen, sobald die Mauer Augenhöhe erreicht; zur Leiter laufen klettert.
- Kleine Laternen: E nimmt sie auf, E stellt sie woanders ab. Nachts leuchten sie ihre Umgebung aus.
- Koop ohne eigenen Server (wie cozyGame): WebRTC über [Trystero](https://github.com/dmotz/trystero), der Browser des
  Gastgebers entscheidet. Raumcode und Einladungslink im Mehrspieler-Fenster (Symbol oben rechts, Zahl = Spieler im Raum). Jeder Mitspieler hat eine eigene Kittelfarbe.
- Tageszyklus wie bei folio-2025 (4 Minuten, an die Uhrzeit gekoppelt); `?day=0.05` hält eine Tageszeit fest.

## Grafik: folio-2025 von Bruno Simon

Vorbild live: https://bruno-simon.com/?utm_source=creativedevjobs.com&utm_medium=referral&utm_campaign=best-threejs-portfolio-examples-2025

Optik und Rendering sind aus [Bruno Simons folio-2025](https://github.com/brunosimon/folio-2025) übernommen
(MIT-Lizenz, Copyright (c) 2025 Bruno Simon), mit seinen Werten:

- Code (portiert nach TypeScript, `src/folio/`): MeshDefaultMaterial, Lighting, DayCycles, Fog, Wind, Noises, Terrain,
  View (Kamera), Rendering (Bloom, cheapDOF), Floor, Grass, Foliage, Trees, Bushes, Leaves, WindLines, Flowers.
- Dateien (`public/folio/`): palette.png, floor/slabs.png, Baum-Modelle (Eiche, Kirsche,
  Birke), Laternen, Bänke, Zäune, Draco-Decoder.

Bewusste Abweichungen auf Wunsch: Blätter als Blattform statt Rauten (`public/folio/foliage/leafSDF.png` aus
`tools/textures/leaf_sdf.py`, sein Original `foliageSDF.png` liegt daneben), Laub am Boden mit Stiel, Gras biegt sich
von den Spielern weg, Nebel weicht beim Rauszoomen zurück, mittlere Maustaste dreht die Ansicht, Laternen geben nachts
Licht.

Eigen für One More Stone: die Karte (`src/folio/terrainMap.ts`, gemalt im Format seiner terrain.png), Figur, Hacke,
Baustein und Fels (`tools/blender/build_models.py`, eingefärbt über seine Palette), das Spiel selbst.

## Entwickeln

```bash
npm install
npm run dev      # http://localhost:5173/
npm test
npm run build
# Modelle neu bauen:
blender --background --factory-startup --python tools/blender/build_models.py
```

Alle Spielzahlen außer der Tragkraft 3 sind Testwerte aus dem Unreal-Prototyp (`src/config.ts`, `docs/VORGABEN.md`).

## Musik

Titelmusik (`public/audio/title.mp3`) und die 15 Stücke der Hintergrundmusik (`public/audio/bgm/`): Music generated with YuE2 (HKUST / M-A-P), CC BY-NC 4.0. Die Lizenz erlaubt
keine kommerzielle Nutzung; das Spiel bleibt frei, ohne Werbung und ohne Bezahl-Extras. Alle Namensnennungen stehen
im Spiel unter „Credits“ (Startbildschirm unten rechts).

## Lizenz der übernommenen Teile

MIT License – Copyright (c) 2025 Bruno Simon. Permission is hereby granted, free of charge, to any person obtaining a
copy of this software and associated documentation files (the "Software"), to deal in the Software without
restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense,
and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the
following conditions: The above copyright notice and this permission notice shall be included in all copies or
substantial portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE
OR OTHER DEALINGS IN THE SOFTWARE.
