# One More Stone – Web-Versuch

Wegwerf-Versuch: One More Stone im Browser mit three.js statt Unreal, zum Vergleichen von Spielgefühl und Optik.

> Online: https://blacky666.github.io/OneMoreStoneWeb/

## Was drin ist

- Die Schmiede aus dem Unreal-Projekt (`public/smithy.json`, erzeugt von `OneMoreStone/Tools/Blender/build_smithy.py`).
- Ich-Perspektive: am Fels abbauen (8 Schläge), Steine fliegen in die Hände (max. 3, zwei Stapel), volle Hände → Haufen am Fels (E nimmt).
- Setzen: Taste an einer Lücke halten, der Stein fliegt an seinen Platz, Funken. Gold, Fortschritt, Meisterrollen-Abstände wie im Unreal-Prototyp.
- Leitern erscheinen, sobald die Mauer Augenhöhe erreicht.
- Koop ohne eigenen Server (wie cozyGame): WebRTC über [Trystero](https://github.com/dmotz/trystero), der Browser des Gastgebers entscheidet. Raumcode bzw. Einladungslink oben rechts.

## Grafikstil

Nach [Bruno Simons folio-2025](https://github.com/brunosimon/folio-2025) (MIT): eingefärbte statt schwarzer Schatten,
Licht vom Boden auf Unterseiten, Nebel in einen Farbverlauf-Himmel, Gras aus Halmen im Wind, Baumkronen aus vielen
Blattflächen, leichtes Bloom. Eigene Umsetzung in `src/style/look.ts` und `src/world/nature.ts`, keine fremden
Modelle oder Texturen.

## Entwickeln

```bash
npm install
npm run dev      # http://localhost:5173/
npm test
npm run build
```

Alle Zahlen sind Testwerte aus dem Unreal-Prototyp (`src/config.ts`).
