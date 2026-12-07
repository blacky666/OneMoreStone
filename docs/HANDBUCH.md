# Handbuch Web-Version

Lebendes Handbuch: Erkenntnisse, Messwerte und Fallen der Web-Version. Nur gemessene Zahlen. Die Lektionen aus dem
Unreal-Prototyp stehen in `archiv/unreal/projekt/docs/HANDBUCH-PROTOTYP.md`, die weiter gültigen in
`docs/VORGABEN.md` Abschnitt 8.

## Aufbau

- `src/folio/`: Port von Bruno Simons folio-2025 (MIT) mit seinen Werten: Material, Licht, Tageszyklus (240 s, an
  die Uhrzeit gekoppelt, `?day=` hält ihn fest), Nebel, Wind, Boden, Gras, Laub, Bäume, Büsche, Windlinien, Kamera,
  Bloom/Unschärfe. `terrainMap.ts` malt unsere Karte in seinem Format (R = Platten, G = Gras, B = Tiefe).
- Eigene Abweichungen von folio-2025 (Nutzer 04.12.): mittlere Maustaste dreht die Ansicht, Blattform statt Rauten
  (`public/folio/foliage/leafSDF.png` aus `tools/textures/leaf_sdf.py`, Laub am Boden als Blatt mit Stiel), Gras
  biegt sich von bis zu 4 Spielern weg (Radius und Stärke TESTWERT), Nebel weicht beim Rauszoomen zurück
  (`Fog.zoomCompensation`), Laternen tragbar mit Lichtkreisen in der Nacht (`lanternLights` in
  `src/folio/material.ts`, bis 16, Radius/Farbe/Stärke TESTWERT), Splitter und Funken beim Hackenschlag
  (`Effects.hit`, ausgelöst bei `Player.onImpact`). Sonne dreht mit der Kamera mit (Nutzer 05.12.): Licht steht von jeder
  Blickrichtung so zur Kamera wie bei ihm, sonst sieht man bei gedrehter Kamera nur Schattenseiten ohne Details.
- Vorbild live: https://bruno-simon.com/ (Link mit Quelle im README).
- `tools/blender/build_models.py`: Figur, Hacke, Stein, Fels; eingefärbt nur über seine Palette (UV auf die
  Zellmitte, u = (4i + 2) / 128).
- Prüfen mit Playwright über `window.__oms`: `teleport`, `freeze`, `fill`, `give`, `aimAtGap`, `hold`, `zoom`,
  `closeup`, `swing`, `strike(t)` (Schwung an Stelle t festhalten), `ladders`, `feet`, `pilePos`, `grassPush`, `lanterns`,
  `propSize`, `team(json?)`, `shop(open, tab?)`, `workshop`, `save`, `music`, `musicEnd(sek)` (ans Stückende springen), `turn(rad)` (Kamera drehen), `ground(x, z)` (Wassertiefe und Brückenhöhe), `nature` (Busch- und Blumenplätze), `cheat(befehl, wert)`, `speed`, `state`.
- `src/audio/music.ts`: Titelmusik (`public/audio/title.mp3`, vom Nutzer, 163 s, 320 kbit/s) läuft im Loop auf dem
  Startbildschirm und blendet beim Spielstart in 3 s aus (TESTWERT). Browser sperren Ton bis zur ersten Taste oder
  zum ersten Klick. Deshalb kommt zuerst ein Startbild (`public/splash.jpg`, Spielbild per Playwright, `closeup`
  20/14/24 → 0/2/0, `?day=0.05`): sein Klick startet die Musik, das Spiel lädt dahinter weiter. Stummschalten unten rechts, gemerkt in localStorage.
  Im Spiel: 30 Hintergrundstücke vom Nutzer (16–30 seit 07.12.) (`public/audio/bgm/`, aus `I:/AI/ComfyUI/output/audio/YuE2/bgm/`, mit ffmpeg
  auf 192 kbit/s, zusammen 109 MB; Liste und Namen in `src/audio/playlist.ts`), der Reihe nach, am Ende wieder von vorn.
  Leiste neben dem Mute-Knopf „1 / 30 – Name ‹ ›“; zuletzt gespieltes Stück gemerkt (localStorage).
- `src/game/progress.ts`: gemeinsame Kasse, Upgrades, Skills (Port von FOMSTeamProgress, Tabellen aus DA_Tuning).
  `src/ui/shop.ts`: Bauhütten-Fenster. `src/game/save.ts`: Spielstand in localStorage (Gastgeber).
- Spieler drücken Gras, Büsche und Blumen beiseite (`pushers`/`pushAway` in `src/folio/nature.ts`, eine gemeinsame
  Positionsliste, Radien und Stärken TESTWERT). Büsche: die Blattkugel weicht aus, die Figur steht sichtbar darin.
- Wegweiser am Bildschirmrand (`src/ui/markers.ts`): Berg = Steinbruch, Haus = Baustelle, $ = Bauhütte, nur wenn der
  Ort nicht im Bild ist.
- Test-Menü (`src/game/cheats.ts`, `src/ui/cheatMenu.ts`): nur mit `?cheat=<Code>` (Code lokal in `work-files/CHEATS.md`, im Repo nur der SHA-256-Hash); Gast schickt Befehle an den
  Gastgeber, nur Hände füllen, Tempo und Hinbringen wirken lokal. FPS-Zähler unten links.
- Vor dem Klick auf „Klicken zum Spielen“ kein Laufen, Abbauen, E oder F1 (`started` in `src/main.ts`).
- Blickrichtung mit der Maus (Nutzer 05.12., Test): WASD laufen relativ zur Kamera. Mit gehaltener linker Maustaste
  dreht sich die Figur zur Bodenstelle unter dem Zeiger (läuft nicht), WASD dann relativ dazu (W dorthin, S zurück,
  A/D seitwärts; `aimAxes`, `Player.aim`). Zeiger näher als 0,6 m (TESTWERT): Richtung bleibt.
- Kulisse aus seinem Bausatz (`src/folio/poleLights.ts`, `sceneryPlacements` in `terrainMap.ts`): 3 Laternenmasten
  (Glas nur nachts wie sein 'night'-Intervall 0,25–0,7, je 5 Glühwürmchen, 5 s Einblenden) und seine Brücke aus
  `scenery.glb` dort, wo der Fluss den Weg zum Steinbruch kreuzt (`src/folio/bridge.ts`: Gehfläche = Oberkante seines
  Deck-Quaders, Geländer = Kreisreihen). Seine Basaltfelsen sind wieder raus (Rückseiten fehlen, s. W13).
- Wasser (Port von Water.js/WaterSurface.js, `src/folio/water.ts`, Daten `src/folio/waterBodies.ts`): 5 Teiche
  `MAP.ponds` und ein Fluss `MAP.river` (Plätze und Größen TESTWERT) als Tiefe im Kanal B der Karte. Statt seiner einen
  mitwandernden Ebene je Teich/Flussabschnitt eine Fläche, damit Bilder ohne Wasser die Kopie+Unschärfe sparen; Boden sinkt bis −1,5 m, Oberfläche −0,3 m mit Kräuselwellen und Uferlinie, weiße Linie
  im Material (`hasWater`). Die Figur folgt dem Ufer hinab und bleibt 5 cm über dem Wasser stehen (`src/game/shore.ts`).
- Maus-Zielen (05.12.): nach dem Loslassen der Taste bleibt die gezeigte Richtung, solange eine Bewegungstaste gehalten
  wird (`AimMemory`); erst ohne Taste gilt wieder die Kamera.
- Strafe-Steuerung (05.12., Test, Standard; alte Steuerung = Git-Tag `steuerung-v1` bzw. `?steuerung=alt`):
  `src/game/strafe.ts`, Zahlen in `STRAFE`. Die Maus wird schon beim Klick auf „Hier klicken zum Starten“ gefangen
  (Pointer Lock); ihre Bewegung dreht folios feste Kamera (mit Scroll-Zoom) und die Figur (0,0028 rad/px). Die Figur
  schaut immer in Kamerarichtung, W läuft vom Bildschirm weg, A/D seitwärts, S rückwärts, ohne Drehen (vor 5,2 m/s,
  seitwärts 85 %, rückwärts 65 %, diagonal begrenzt; Lauftempo-Upgrades als Faktor). Esc gibt die Maus frei, Klick ins
  Spiel fängt sie wieder, Fenster geben sie frei. Mittlere Maustaste dreht NUR die Kamera um die Figur (Nutzer 05.12.),
  die stehende Figur behält ihre Richtung (`player.lookYaw`); sobald man wieder läuft, übernimmt sie die Kamerarichtung
  (W = im Bild nach oben, Nutzer 05.12.: sonst ist die Steuerung verdreht). Steinsetzen zielt gefangen auf einen Punkt 1,2 m vor der Brust (TESTWERT).
  Verworfen: Drehen per Mausbewegung ohne Fang (Zeiger stößt an den Rand), Figur schaut zum freien Zeiger.
  Nutzer 05.12.: Schulterkamera verworfen (Hintergrund unvollständig), Pointer Lock + Mitte-Symbol verworfen (verwirrend).
  Fehler dabei: die Figur ließ sich danach mit der Maus gar nicht mehr drehen – vor jedem Umbau prüfen, was jede
  Eingabe danach noch bewirkt.
- Steinbrecher-Geselle (`src/game/helper.ts`, in `src/main.ts` `updateHelper`): erscheint nach dem Kauf, Platz und
  Schlagtakt TESTWERT. Läuft in jedem Browser mit dem gemeinsamen Upgrade-Stand; der Steinhaufen selbst wird im Koop
  bisher nur beim Beitreten abgeglichen (offen).
- Alt halten (Nutzer 05.12.): gibt die gefangene Maus frei, um Mehrspieler-Symbol, Cheats und Musikleiste zu bedienen;
  loslassen fängt sie wieder (außer ein Fenster ist offen), ohne Pausemenü. Bei Alt+Tab bleibt sie frei, ein Klick
  fängt sie wieder. Dass Chrome nach dem Loslassen ohne Klick wieder fangen darf, gilt nur, weil das Spiel selbst
  freigegeben hat (exitPointerLock) – im Testbrowser simuliert, nicht mit echtem Fang geprüft.
- Geräusche, erster Test (Nutzer 06.12.): die elf Geräusche aus `work-files/SOUNDS.md` („Für einen ersten Test
  reicht“), erzeugt in ComfyUI (höchstens 30 s pro Datei). `python tools/audio/convert_sfx.py <SFX-Ordner>` macht
  daraus `public/audio/sfx/*.mp3`: Varianten auf gleiche Lautstärke (lauteste 50 ms auf −18 dBFS, Spitze ≤ −1 dBFS),
  Schleifen ohne Stille vorne und mit 1,5 s Überblendung an der Naht. `src/audio/sfx.ts`: Web Audio, zufällige
  Variante (nie zweimal dieselbe), Tonhöhe ±6 %, Mischpegel je Geräusch, Schritte grün/Erde nach der Bodenbemalung,
  Haufen und Bauplatz leiser mit Abstand (3–25 m), Blätter nach dem nächsten Baum und folios Windstärke; im
  Startbildschirm und Pausemenü still (Nutzer 06.12.: dort nur die Musik). Wind ganz entfernt, Blätterrauschen 40 % des
  ersten Tests (Nutzer 06.12.: „wind kann weg bleiben, das Blätterrauschen reicht“, erst 50 %, dann noch 20 % leiser).
  Nutzer 06.12.: Hacke passt; Felsbruch und Stein auf den Haufen leiser (halbiert), Schritte 20 % leiser. „Ton aus“ schaltet alles stumm, eigener Regler „Geräusche“. Alle Pegel TESTWERT.
- Titelbild `public/splash.jpg` = `startscreen_title03_2560_dn35_00001_.png` (Nutzer 05.12.), zugleich die künftige
  Stilvorgabe für die Gebäude (Blockstein, Holzfachwerk, Schindeldach; noch nicht umgesetzt).
- Zoom-Neigung (`View.zoomTilt` in `src/folio/core.ts`, unsere Ergänzung zu folio): voll herausgezoomt bleibt folios
  Winkel (gemessen 34,2° über der Figur), voll hineingezoomt 10° flacher (24,2°, Nutzer 05.12.: „lass uns mal 10 grad
  weniger“ – Probewert), dazwischen linear über `zoom.smoothedRatio`. Hineingezoomt zielt die Kamera bis zu 4 m vor die
  Figur (`View.zoomAhead`, TESTWERT), damit sie in der unteren Bildhälfte sitzt (Nutzer 05.12.: war zu weit oben).
  Gemessen voll hineingezoomt (Anteil der Bildhöhe von oben): ohne Vorausblick Kopf 0,23 / Füße 0,50, mit 4 m 0,48 / 0,83.
  Im Titelbild ist der Vorausblick aus (Figur mittig).
- Menü (`src/ui/menu.ts`, Einstellungen `src/game/settings.ts`, Vorbild Unreal-OMS SOMSMainMenu/SOMSPauseMenu/
  SOMSSettingsPanel): Hauptmenü als Spalte links über der laufenden Szene (Spielen/Weiterspielen, Neues Spiel – nur mit
  Spielstand –, Spiel hosten, Beitreten per Code oder Link, Einstellungen, Credits; kein „Beenden“, ein Browser-Tab lässt
  sich nicht schließen). Esc (Mausfang endet) öffnet die Pause über einem 0,62-Schleier, HUD aus (U12/U15); allein steht
  das Spiel still, im Koop läuft es weiter. Einstellungen: Renderauflösung, FPS-Anzeige, Lautstärke Gesamt/Musik,
  Mausempfindlichkeit; wirken sofort, gespeichert in localStorage. Tastenliste rechts im Hauptmenü (Nutzer 05.12.:
  muss dort bleiben) und unter Einstellungen → Steuerung.
- Musik (Nutzer 05.12.): Startmenü = Titelsong; im Spiel die 30 Stücke; Menü im Spiel (Pause/Hauptmenü) = Stück blendet
  aus (1 s, TESTWERT) und pausiert, die Menü-Schleife `public/audio/menu.mp3` läuft leise (40 % der Musiklautstärke,
  TESTWERT); bei „Weiter“ blendet das Stück an derselben Stelle in 2,5 s wieder ein und die Schleife aus (TESTWERT,
  Nutzer 05.12.: sofortiger Einsatz war zu hart). Die Schleife läuft über Web Audio mit
  Schleifenpunkten (das mp3 hat 0,023021 s Encoder-Vorlauf, Musik 64,000 s) – `<audio loop>` ließe eine Lücke. Der
  AudioContext wird schon beim Splash-Klick geöffnet, weil die Pause per Esc ohne Klick aufgeht.
- Titelbild (Nutzer 05.12., Stelle 2 aus drei Vorschlägen): im Menü steht die Figur in der Wiese beim Laternenpfahl am
  Teich (`TITLE_SPOT` in `src/main.ts`), mitten im Bild, Kamera von vorne, Zoom 0,75 (`TITLE_ZOOM`, TESTWERT, „ein wenig
  rauszoomen“); Schmiede und Blaupause sind nicht im Bild. Im Wechsel mit je 5 s Pause winkt sie mit der freien linken
  Hand oder hüpft zweimal hintereinander (`src/game/greet.ts`, Zeiten TESTWERT). „Spielen“ stellt Platz,
  Blickrichtung, Kamera und Zoom wieder her.
- Hackenschwung: die freie linke Hand schwingt 20 % mit (`FREE_ARM`, Nutzer 05.12.).
- Bauhütte: `tools/blender/build_models.py` → `public/models/workshop.glb`, Platz aus der Unreal-Karte (`MAP.workshop`).

## Messwerte

| Datum | Was | Wert | Quelle |
|---|---|---|---|
| 2026-12-04 | Dauerabbau 30 s Maus gehalten (Holzhacke, 8 Schläge) | 6 Steine auf dem Haufen | Playwright `__oms.state()` |
| 2026-12-05 | Größen neben der 1,8-m-Figur: Laterne vorher 1,23 m hoch, Bank 2,43 m lang / 1,56 m hoch; nachher 0,89 m bzw. 1,80 m / 1,16 m | Faktor 0,72 / 0,74 (TESTWERT nach echten Maßen: Laterne West Elm XL 89 cm, Bank Kompan 180 cm) | `__oms.propSize()` |

## Lektionen / Fallen

| Nr | Problem | Ursache | Regel | Wann |
|---|---|---|---|---|
| W22 | Ab der Holzfällerhütte kein Wegweiser zum Wald | Rand-Pfeile kannten nur Felsen, Bauplatz und Bauhütte | Baum-Pfeil zum Wald, sobald es Bäume gibt (`nodeCentre`); Pfeile in derselben Richtung rücken am Rand auseinander (`spreadMarkers`) |
| W23 | Menüs uneinheitlich, dunkler Schleier | Nutzer-Vorgabe 07.12.: Menü-Entwurf P „Pastell“ | Fenster lila Rahmen, Pergament-Flächen, weiße Knöpfe, Hauptaktion mint, Akzente rosa (CSS-Block „menu design P“ in `index.html`); Schrift bleibt Amatic SC/Nunito; Titelbild behält 3D-Szene und Tastenliste; Pause zeigt rechts Abschnitte, Meisterrollen und Spielzeit (`ui/pauseInfo.ts`) |
| W24 | Untertitel „Stein für Stein zur Burg“ über dem Titel | aus Entwurf P mitkopiert, ohne Nachfrage – ist nicht unser Titel | entfernt; aus Entwürfen nur Look und Aufbau übernehmen, keine Texte/Namen ohne Rückfrage |
| W25 | Neuer Tag (20 min) hätte die Laternen mitten am Tag leuchten lassen | Lichtkreis-Faktor und Sonne rechneten fest mit folios 4-min-Keyframes (0,15–0,3 / 0,65–0,85) | Zeiten aus `DAY` (config): `nightFactor`, `isNight`, `sunProgress` (unsere Phasen auf seine Sonnenstellungen abgebildet); Wind behält seine 4 min |
| W26 | Lichtkreis am Bauplatz „fehlte“ im Prüfbild | Messfehler: der folio-Boden wird nur um die Figur gezeichnet, die Kamera stand weit weg | für Bodenbilder die Figur hinstellen (`teleport`), nicht nur die Kamera (`closeup`) |
| W27 | Zweites Laden desselben Modells lieferte Höhe ∞ | `place()` baut das Vorbild beim ersten Mal um, beim zweiten Mal bleibt die Größenmessung leer | weitere Exemplare aus einem schon platzierten Objekt klonen |
| W28 | Feuerwerk im Prüfbild weiß statt in den Zunftfarben, danach zu blass | Leuchtfaktor 6 übersteuert die Pastellfarben im Bloom, 1,6 war zu schwach | Faktor 3 (TESTWERT), Farben im Spielbild geprüft |
| W29 | Klick auf die Tafel „Skillbaum“ öffnete „Werkzeuge und Werte“ | Klick nahm die Tafel unter der Maus aus dem letzten Bild | Tafel an der Klickstelle selbst bestimmen |
| W30 | Innenansicht der Bauhütte violett, bunte Striche an der Rückwand | folio-Schatten des Dachs auf den Tafeln; Lücken zwischen den Brettern zeigten Himmel und Boden | Tafeln ohne Schatten, Bretter überlappen (Blender) |
| W31 | Nach Bauhütte/Einstellungen gehorchte die Figur nicht, bis man einmal klickte | Maus wurde nur per Klick ins Bild wieder gefangen; Esc zählt im Browser nicht als Eingabe | erste Taste oder Klick im laufenden Spiel fängt die Maus (`recapture`) |
| W32 | „Reihe geschlossen“ ging unter, wenn derselbe Stein den Abschnitt abschloss | zweite Meldung überschrieb die erste im selben Augenblick | gleichzeitige Meldungen werden aneinandergehängt |
| W33 | Beim Holzsetzen flog ein Stein zum Gebäude | Flugstück beim Setzen war fest die Steinform | Flugform nach Material (`flightShape`: Stein, Stamm, Brett) |
| W34 | Abbauplätze auf dem Pflaster, Bäume als Allee | Plätze wurden ohne Blick auf den Boden gesetzt; Bäume aus einem festen 4×2-Raster | Gras wird unter die Plätze gemalt (`sitePatches`, Bodenkarte `grassUnder`, Wasser bleibt); Bäume als kleiner Wald (`grove`, je Gebäude gleich) |
| W35 | Setzplatz nur durch Raten zu treffen, hohe Reihen fast unmöglich | Zielpunkt fest 1,2 m vor der Brust auf Brusthöhe; Maus hoch/runter ungenutzt; dazu 0,8 m Toleranz neben dem Strahl | Maus hoch/runter neigt den Kopf, der Ring zeigt das Ziel, gelb nur, wenn der Strahl das Bauteil wirklich trifft (`rayHitsBlock`) |
| W36 | Ring blieb beim Hochzielen ab ca. 40° stehen | ein vor der Brust hochgekippter Punkt kommt näher und wandert unter der steilen folio-Kamera im Bild kaum | Ring wandert gleichmäßig im Bild (`aimCursor`), der Kopf neigt sich passend |
| W37 | Freie Plätze wurden nicht gelb, Setzen ging kaum | nur ein Strahl durch die Ringmitte zählte (Bodensteine sind von oben winzig: 3 von 325 Ringpositionen trafen); Reichweite bis zur Mitte des Bauteils (3-m-Balken außer Reichweite); Live-Test fehlte vor dem Push | ganze Ringfläche zählt (9 Strahlen, Mitte zuerst: 16 bzw. 36 Treffer), Reichweite bis zum Treffpunkt; Prüfung mit Raster über das ganze Bild statt einzelner Stichproben |
| W38 | Pages-Lauf e5dc87f rot, lokal alles grün | `siteLanterns.test` machte Tausende `expect` (je Laterne gegen jeden Block): lokal 1,7 s, auf dem GitHub-Rechner über 5 s → Zeitlimit | Schleifen rechnen, ein `expect` je Fall (jetzt 0,1 s); Fehlerursache aus den öffentlichen Check-Run-Anmerkungen der API lesen |
| W39 | „Ich sehe keinen Cursor mehr“ | der Ring war nur beim Tragen sichtbar, bewegte sich aber immer (auch fürs Abbauen) – mit leeren Händen zielte man blind; ich hatte nur mit Last getestet | Ring immer bei gefangener Maus (`ringShown`); Sichtbarkeit auch im Zustand ohne Last prüfen |
| W21 | Beim Baumfällen flogen Steine, die Figur fällte mit der Hacke | Effekte und Flug kannten nur den Stein; es gab kein Axt-Modell | Splitter je Material (`chipStyle`: Stein mit Funken, Holz, Laub), Stamm fliegt als Stamm; Axt-Modell (Maße Husqvarna-Forstaxt) wird automatisch genommen (`toolFor`), Werkzeugleiste unten links (Nutzer 06.12.); Schneide in Seitenbildern geprüft und 180° gedreht |
| W20 | Schlagkraft ab Stufe 2 wirkungslos; ganzes aktuelles Gebäude als weiße Blaupause verdeckt die Sicht | Konzept-Schadensmodell (2 LP, +1 Schaden) machte nach 1–2 Stufen keinen Unterschied mehr; Umriss aller Blöcke war aus dem Konzept („blasser Umriss“) übernommen | Nutzer: früher schon gelöst. 8 Schläge pro Stein am Anfang, jede Stufe Schlagkraft −1 (mind. 1), Werkzeugstufe und Fester Griff teilen (`Team.strikes`); kein Gebäude-Umriss, nur die leuchtenden nächsten Setzplätze |
| W19 | Kein Schlagzähler mehr beim Abbauen; Figur in nachwachsendem Felsen gefangen | Zähler ging beim Umbau auf Abbauorte verloren; Kreis-Kollision sperrte jeden Schritt innerhalb des Kreises, auch nach außen | Hinweis zeigt wieder „(Schläge/benötigt)“ (`strikeCount`); aus einem Kreis/Block heraus darf man immer laufen (`circleBlocks`); Notknopf „Freisetzen“ im Esc-Menü (zurück zum Start) |
| W18 | Neue Holzfällerhütte: Test meldete das Dach (First 3,9 m) als unerreichbar | Erreichbarkeits-Prüfung nahm an, die Figur stehe außerhalb des Grundrisses; mit den 3-Block-Türen ist das Dach höher | Gebäude sind innen begehbar (Konzept): von innen prüfen (Brust 1,2 m + Reichweite 2,95 m); im Spiel durch die Tür gegangen und das Dach von innen gesetzt. Spielstände mit anderer Blockzahl starten komplett neu (`Construction.fits`) | 06.12. |
| W17 | Gelbe Punkte am Boden und blasser Schleier über dem ganzen Burggelände | Leuchtpfad zum Bauplatz doppelte den HUD-Pfeil mit Haus-Icon; Umrisse aller 13 Gebäude waren gleichzeitig sichtbar | Nutzer: nur das aktuelle Gebäude anzeigen (Umriss nur für das aktuelle, `ghostVisible`), kein Leuchtpfad – der Haus-Pfeil führt zum Bauplatz | 06.12. |
| W16 | Laufmessung ergab 1,3 m/s statt 5 m/s | Figur lief vom Start aus in den Bauzaun der Feldsteinmauer | Laufzeiten nur auf freier Wiese messen (Positionen alle 0,25 s mitschreiben) | 06.12. |
| W15 | Steinhaufen und Felsen lagen beim Spielstart direkt unter der Figur | Abbauorte mieden nur Bauwerke, nicht Startpunkt, Wasser und Kartenrand; Bauhütte prüfte nur ihren Mittelpunkt | `siteBlocked()` sperrt Start (8 m), Wasser, Rand; Hütte prüft ihre vier Ecken (Test in gameState/resources) | 06.12. |
| W1 | Erneut gestarteter Pages-Lauf schlug fehl („Multiple artifacts named github-pages“) | Das Artefakt des ersten Laufs existiert noch | Nie neu starten, neuen Commit pushen | 04.12. |
| W2 | Meine eigenen Modelle und mein eigener Look wurden abgelehnt („die hacke ist keine hacke“, „nicht einmal ähnlich“) | Optik nach Beschreibung nachgebaut statt sein Original übernommen | Sein Code und seine Assets 1:1, mit Seite-an-Seite-Bildern prüfen | 04.12. |
| W3 | Laub schwebte und warf dunkle Punkte | Eigene Aufwärts- und Schwerkraft-Zeilen; bei ihm sind die `velocity.y =`-Zeilen wirkungslos | Sein tatsächliches Verhalten übernehmen, nicht das scheinbar gemeinte | 04.12. |
| W4 | Getragene Steine verschwanden je nach Blickwinkel | Frustum-Culling des InstancedMesh mit der Grundgeometrie | `frustumCulled = false` | 04.12. |
| W5 | Unreal-Grafiken fehlten im Git-Bundle | Sie lagen per Git LFS, ein Bundle enthält nur Pointer | Binärdateien beim Archivieren als echte Dateien mitnehmen | 04.12. |
| W7 | Feilschen (+25 % Gold) wirkte auf Fundamentsteinen nicht | Gold pro Stein wurde gerundet: 1 × 1,25 → 1 | Kasse mit Nachkommastellen, nur die Anzeige rundet; Effekte von Upgrades immer am kleinsten Fall prüfen | 05.12. |
| W8 | Büsche wirkten beim Durchlaufen „verzerrt, gemorpht“ | Jede Blattecke einzeln verschoben, die Blätter wurden gestreckt | Blätter als Ganzes verschieben (Versatz aus der Blattmitte); eigene Instanzierung aus einem Puffer, weil WebGPU nur 8 Vertex-Puffer erlaubt | 05.12. |
| W9 | Bauhütte von der offenen Längsseite nicht betretbar, nur seitlich | Kollisionskreise von Rückwand und Werkbank mit falschem Vorzeichen (Blender y → glTF −z doppelt gedreht): die Wand stand unsichtbar vorne | Kreise in `src/game/workshop.ts` mit Test (Front frei, Rückwand zu); Kollision immer im Spiel ablaufen | 05.12. |
| W14 | Brücke: Figur fiel durch / Brücke 2 m versetzt | Seine Physik-Quader sind leere Knoten (Halbmaße = scale × 0,5, Objects.js), keine Meshes; Modell-Ursprung liegt nicht in der Brückenmitte | Quader aus den Knoten lesen, Brücke am Deck-Quader zentrieren | 05.12. |
| W13 | Basaltfelsen auf einer Seite offen (Nutzer sehr verärgert) | Seine Modelle sind für die feste Kamera gebaut, Rückseiten fehlen; ich hatte nur aus der Standardansicht geprüft | Felsen entfernt; **jedes folio-Modell aus 4 Kamerarichtungen prüfen** (Hook `turn`) | 05.12. |
| W12 | Basaltfelsen fehlten im Spiel, obwohl platziert | GLTFLoader entfernt Punkte aus Knotennamen (`basaltRocksPhysicalStatic.001` → `…001`), die Suche nach dem Originalnamen fand nichts | Namen mit `PropertyBinding.sanitizeNodeName` vergleichen | 05.12. |
| W11 | Laub flog nie auf und lag über dem Teich in der Luft | Port nahm an, `velocity.y = …` sei bei ihm ein reiner JS-Befehl ohne Wirkung; in three.js ist das eine Swizzle-Zuweisung, die Shader-Code erzeugt | Seine Zeilen 1:1 übernommen (Auftrieb, Schwerkraft, Boden/Wasser-Klemme); Annahmen über „wirkungslosen“ Code im Vorbild in der Bibliothek nachprüfen | 05.12. |
| W10 | Bäume und Büsche verloren beim Drehen der Kamera alle Blätter, nach 180° zurück waren sie wieder da | Blattebenen sind bei folio fest zum Standard-Kamerawinkel gedreht (seine Kamera dreht nie); bei gedrehter Kamera zeigen ihre Rückseiten zur Kamera und werden nicht gezeichnet | Blätter in `Foliage.update` nach der aktuellen Kamerarichtung ausrichten (`src/folio/facing.ts`); bei jeder eigenen Abweichung (Kameradrehung) prüfen, welche seiner Annahmen sie bricht | 05.12. |
| W6 | Pages-Deploy: „No artifacts named github-pages were found“, obwohl der Upload grün war | Vorübergehender Fehler bei GitHub (gleiche Konfiguration lief davor und danach) | Leeren Commit pushen, nicht neu starten | 04.12. |
