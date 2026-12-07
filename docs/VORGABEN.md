# One More Stone – Vorgaben, Daten und Entscheidungen

Diese Datei fasst alles zusammen, was aus dem Unreal-Prototyp (28.11.–04.12.2026) gilt. Seit 04.12.2026 ist die
Web-Version das Hauptprojekt; das Unreal-Projekt wird nicht weitergeführt. Die Originale liegen vollständig in
`archiv/unreal/` (siehe `archiv/unreal/README.md`).

Kennzeichnung: **Nutzer** = Vorgabe des Nutzers (fest). **TESTWERT** = Platzhalter, wird durch Messung ersetzt.
**Claude** = Vorschlag von Claude, vom Nutzer bestätigt oder nicht widersprochen.

## 1. Feste Arbeitsregeln (Nutzer)

- **Keine erfundenen Zahlen.** Werte nur aus Vorgaben des Nutzers oder aus Messungen. Alles andere ist ein
  markierter `TESTWERT` (heute in `src/config.ts`).
- **Nichts als erledigt melden, was nicht geprüft ist.** Optik immer mit eigenen Spielbildern prüfen, kritisch auf
  Form, Drehung, Größe und Vollständigkeit.
- **Vorbild recherchieren**, bevor etwas modelliert wird (wie ist das Ding wirklich gebaut?), und das Vorbild selbst
  ansehen und Seite an Seite vergleichen.
- Grafik: der Stil von bruno-simon.com (folio-2025) **1:1**, „kein nah, kein ähnlich“ (Nutzer 04.12.).
  Abweichungen nur auf ausdrücklichen Wunsch (bisher: Blattform statt Rauten, Gras weicht Spielern aus).
- Kommunikation Deutsch, knapp; Code-Kommentare und Commits Englisch.
- Befehle für den Nutzer nur als kurzer Skriptaufruf.

## 2. Spielidee (Nutzer, Design 28.11.)

Mittelalterliches 3D-Incremental-Bauspiel. Der Spieler baut **Stein für Stein** Gebäude, die von Level zu Level
größer werden: **Schmiede → Turm → Burg → … → Kathedrale oder Schloss**. „Incremental“ heißt nicht Clicker: Man macht
anfangs **alles selbst** (abbauen, tragen, setzen), wird über Attribute, Werkzeuge und Skills besser und
**automatisiert** Schritt für Schritt, weil späte Level mit Tausenden Steinen von Hand nicht zu schaffen sind.

- **Kern-Kreislauf:** Abbauen (Hacke, mehrere Schläge pro Stein) → Tragen (begrenzt, sichtbar) → Setzen (in
  halbtransparente Geister-Steine des Bauplans) → **Gold** pro gesetztem Stein, höhere Lagen zahlen mehr →
  Investieren (Attribute, Werkzeuge, Helfer) → **Meisterrollen** für den Skillbaum → Level fertig, nächstes Gebäude
  auf **derselben Karte**, alles Gekaufte bleibt.
- Jeder der drei Schritte ist ein eigener Hebel mit eigenen Upgrades und eigener späterer Automatisierung (der
  Engpass wandert).
- **Werkzeugleiter Hacke:** Holz → Feuerstein → Eisen → Stahl (Nutzer); jede Stufe weniger Schläge.
- **Tragen:** von Hand **max. 3 Steine** zu Beginn (Nutzer), per Upgrade mehr, dann **Schubkarren**, später
  Ochsenkarren o. Ä.
- **Höhe (Nutzer):** Leiter → Gerüst → **Förderband (erst Level 3)** → **Kran (erst Level 4)**. Reichweite beim
  Setzen ist begrenzt; hohe Lagen nur über Leiter/Gerüst.
- **Automatisierung später:** Steinbrecher-Geselle (baut ab, legt auf Haufen), Träger-Geselle, Maurer-Geselle,
  Seilzug/Tretradkran. Handarbeit bleibt möglich und lohnend.
- **Neue Anforderungen pro Level** (gegen das Midgame-Plateau): z. B. Steinmetz-Werkbank ab Level 3, Mörtel ab
  Level 4 (Richtung, nicht fest).
- **Spielzeit (Nutzer):** Solo 8 h, Koop 6 h für alle Level. Balanciert wird auf Solo. Koop wird **nicht**
  künstlich gebremst (Variante C). Ob Koop bei 6 h landet, wird gemessen.
- Anzahl Level, Steine und Segmente pro Level werden aus **Messungen** abgeleitet (Steine pro Minute × Zielzeit).
- **Karte:** eine feste Karte für alle Level, Bauplatz groß genug für das größte Gebäude, Steinbruch am Rand,
  Bauhütte (Shop/Skillbaum), kurze Wege („kein Laufsimulator“).
- **Koop:** bis 2 Spieler (Bonus, **Solo ist der Normalfall und darf nicht bestraft werden**), gemeinsame Kasse
  (Gold, Meisterrollen) und gemeinsame Freischaltungen. Spiellogik beim Gastgeber (heute: Trystero/WebRTC, Browser
  des Gastgebers entscheidet).
- **Währungen (Nutzer):** Gold und Meisterrolle.
- Inspiration: Analyse von „How They Built the Pyramids“ (`archiv/unreal/recherche/`). Übernommen werden nur
  abstrakte Genre-Muster, **keine** Namen, Begriffe, Zahlen oder Gags der Vorlage.

**Anti-Ziele:** Solo fühlt sich wie Strafe an · spielt sich wie ein Clicker · Upgrades ohne spürbaren Effekt oder
versteckte Werte · gesetzte Steine nicht sichtbar im Bauwerk („Stein in der Kasse = Stein im Bauwerk“ ist der Kern) ·
wirkt wie die Pyramiden-Vorlage mit Burg-Skin · Technik, die bei Tausenden Steinen nicht skaliert.

## 2a. Neues Konzept „Stein für Stein“ (Nutzer 06.12.)

Grundlage ist ab jetzt das Konzept-Dokument https://claude.ai/artifact/SYax1BDJTtXBYFKb34EkFm (13 Gebäude,
Zunftbrief + Meisterrollen, 4 Zünfte, Materialkette) mit den Bauplänen aus https://claude.ai/artifact/TShdBwhBJXw1X7wZQu15w9
(Generator im HTML, 19.996 Steine, 81 gleich große Abschnitte; geprüft rev 203, Baupläne-Version 1796582103-0222; lokale Kopie in work-files/konzept-stein-fuer-stein/). Wo es Abschnitt 2 und 5 widerspricht, gilt das Konzept. Alle
Zahlen des Konzepts sind **TESTWERTE** (sagt es selbst). Entscheidungen des Nutzers zum Abgleich:

1. **Koop bleibt** (2 Spieler, gemeinsame Kasse), auch wenn das Konzept ihn nicht erwähnt.
2. **Abbauorte nah** am Bauplatz; die langen Wege des Konzepts sind falsch.
3. **Meisterrolle pro Abschnitt** (Konzept) statt nach Steinzahl.
4. **Spielzeit ≈ 15 h** (Konzept) statt Solo 8 h / Koop 6 h; Koop gibt längeren Spielspaß.
5. **Werkzeugstufen aus dem Konzept** (Einfach/Verstärkt/Meisterlich, je × 1,5, Eisen-Variante nach der Schmiede)
   statt Holz/Feuerstein/Eisen/Stahl.
6. **Höhe wie im Konzept** (Leiter, Gerüst als Skill, Tretradkran ab Gebäude 10, kein Förderband); später evtl.
   anpassen.
7. **Kamera und Steuerung bleiben** wie abgenommen (folio-Stil, Strafe-Steuerung). Erweitern um Rapier (Physik) und
   A* (Wegfindung der Helfer) ist erlaubt.
8. **Reihenfolge der Gebäude** aus dem Konzept (Feldsteinmauer … Große Burg); Schmiede wird Gebäude 7.
9. **Maßstab**: Verhältnis aus dem Konzept (Figur 2,7 Blöcke), aber die Figur bleibt 1,8 m (Nutzer 06.12.), also 1 Block = 1,8 / 2,7 m ≈ 0,667 m statt 0,6 m. **Setzregel** (Nutzer 06.12.): je Material leuchten die nächsten freien Plätze in Bauordnung; getragen wird ein Material auf einmal.
10. **Platz:** Die Abbaugebiete liegen jeweils nah am aktuellen Gebäude; ist ein Gebäude fertig, verschwindet sein
    Abbauplatz und entsteht neu in der Nähe des nächsten.
11. **Gold, Werte, Upgrades, Skills** wie im Konzept (Baulohn je Gebäude statt Höhenbonus).
12. **Helfer versorgen, der Spieler baut** (Nutzer 06.12.): ab Gebäude 3 getrennte Abbauer, Träger und Gesellen (je Werkstatt), Lager am Bauplatz; Gebäude 1–2 baut der Spieler selbst.
13. **Karte Variante B** (Nutzer 06.12.): Burg in der Kartenmitte (Hofmitte = Ursprung), Teiche und Fluss nach außen; der bisherige Aufbau war nur ein Test. **Umsetzung in Etappen**, jede spielbar und abgenommen (Plan: `.superpowers/specs/2026-12-06-stein-fuer-stein-design.md`).
14. **Konzept rev 203 nach Etappe 1** (Nutzer 06.12., Abschnitt „Festgelegt in der Umsetzung“): Feldsteinmauer ≈ 3 min gilt; Türen ≥ 3 Blöcke (alle Baupläne neu, Holzfällerhütte 106 Blöcke, Dach von innen erreichbar); Stamm/Balken 1,5 TE (2 Stämme in 3 TE); Wald 8 Bäume × 3 Stämme, nachwachsen 90 s; Felsen 3 × 10 Steine; Gestrüpp 3 Axtschläge; Edelstein = Gold von 5 Steinen, jeder 10. Fund ein Rollen-Splitter, 5 Splitter = 1 Meisterrolle; 6 leuchtende Setzplätze je Material; Werkzeugstufen 40 / 200 × Baulohn (Hacke 40/200, Axt 60/300); nur das aktuelle Gebäude als Umriss, kein Leuchtpfad (Haus-Pfeil). Die Umsetzungs-Entscheidungen aus Etappe 1 (Sägen aus den Händen, Sägebock fest, dunkler Stein = Bruchstein, Bauhütte wandert, keine Leitern an Gebäude 1–2, Brunnen gesperrt) sind bestätigt.
15. **Konzept rev 239** (Nutzer 06.12.): alle Abgleich-Fragen beantwortet (Abschnitt „Festgelegt in der Umsetzung“, „Werte für Etappe 2“, „Werte für spätere Etappen“, „Neue Funktionen“). Neu: beladen ab halber Tragkraft langsamer bis −20 %; Tag 15 min (Nacht 1 min); Abschlussfahrt 8 s mit Feuerwerk; Bauhütte von innen mit Blaupause; Auftragsbuch; Münzbeutel, Steinmetzzeichen, 20 Chronik-Blätter; Leitern ab Gebäude 3; keine Bachfurt; Wege 15 m; Reichweite 2,5 m + 0,45 m. Kein Handyspiel, keine Einnahmen; Prestige erst nach Version 1.
16. **Nutzer 06.12. (gilt vor dem Konzept):** Abbauen braucht am Anfang 8 Schläge pro Stein bzw. Stamm, jede Stufe Schlagkraft 1 Schlag weniger (mindestens 1); Werkzeugstufen (× 1,5 Tempo) und „Fester Griff“ teilen die Schläge, aufgerundet. Gestrüpp bleibt 3 Axtschläge. Vom aktuellen Gebäude wird kein Umriss gezeigt, nur die leuchtenden nächsten Setzplätze. Notknopf „Freisetzen“ im Esc-Menü. Werkzeug wechselt automatisch (Felsen → Hacke, Baum/Gestrüpp → Axt), unten links eine Werkzeugleiste mit Stufe, das aktive hervorgehoben.
17. **Nutzer 07.12. (gilt vor dem Konzept):** Menüs im Entwurf P „Pastell“ (Schrift Amatic SC/Nunito, Titelbild mit 3D-Szene und Tastenliste bleibt). Tag und Nacht: **15 min Tag, 5 min Nacht** (Zyklus 20 min; im Nachtblock je 1 min Abend- und Morgendämmerung aus rev 239, 3 min tiefe Nacht); Laternen brennen von der Mitte der Abend- bis zur Mitte der Morgendämmerung = 4 min. Laternen am Bauplatz: 4 Stück an den Ecken des aktuellen Gebäudes, 1,5 m außerhalb (TESTWERT), ziehen mit.
18. **Abschlussfahrt umgesetzt (07.12.)** nach rev 239: 8 s, Feuerwerk ab 2 s, Überspringen ab 1 s, abschaltbar (Einstellungen → Grafik). Eigene Wahl/TESTWERT: Kamera folio-Ansicht ganz herausgezoomt, Blick auf die Gebäudemitte in halber Höhe; eine Rakete je 0,5 s von den 4 Ecken (Laternenplätze); Farben = Zunftfarben aus Entwurf P; Zunftbrief-Fenster mit Gebäude, Bauzeit, Freischaltung, nächstem Gebäude.
19. **Bauhütte von innen (Nutzer 07.12.):** Hütte bleibt offen; ab 6 m vor der offenen Seite gleitet die Kamera hinein, an die Annäherung gekoppelt (weggehen = wieder hinaus), bei 2 m Innenansicht. Zwei Tafeln an der Rückwand („Werkzeuge und Werte“, „Skillbaum“) öffnen per Klick das P-Fenster auf dem Reiter. Blaupause auf der Werkbank in Blauton-Stufen je Abschnitt, aktueller Abschnitt rosa, offene Steine durchscheinend; dreht sich langsam, mit der Maus ziehbar. Esc führt hinaus. TESTWERTE: Kameraplatz, Bildwinkel 36°, Blaupause 0,75 m, 0,3 rad/s, Blautöne.
20. **Maus nach Fenstern (Nutzer 07.12.):** nach jedem Fenster ist die Maus wieder gefangen; Schließen per Klick fängt sofort, nach Esc (zählt im Browser nicht als Eingabe) fängt die erste Taste oder der erste Klick.
21. **Belohnungsleiter (Nutzer 07.12. + rev 239):** Reihe = Höhenlagen eines Abschnitts, zusammengefasst bis mind. 10 Steine (Rest oben zur Reihe darunter); Reihe geschlossen: +10 % Gold der Reihe, Fund 5 % +1 %/Glück-Stufe, kurzes Aufleuchten. Truhen bei 25/50/75 % jedes Abschnitts erscheinen im Bild und öffnen sich selbst: Gold von 5 % der Abschnittssteine, 25 % Splitter, nach 5 leeren sicher einer. Drei Balken unter dem Gebäude-Feld (Upgrade, Etappe, Meisterrolle). TESTWERTE: Lagen-Abstand 0,15, Truhe 2,6 s.
22. **Auftragsbuch (Nutzer 07.12. + rev 239):** acht Aufgaben mit Stufen und Belohnungen wie in der Konzepttabelle (Baulohn des aktuellen Gebäudes × Faktor × Stufe; Regler `ORDERS` in config.ts); erreichte Stufen werden im Buch abgeholt (Meldung „Auftrag erfüllt“). Dritter Reiter „Auftragsbuch“ im Bauhütten-Fenster, dazu ein Buch auf der Werkbank (auf dem Stein links). Laufen zählt nur Schritte unter 3 m (keine Sprünge). „Helfer einstellen“ wartet auf die Helfer.
23. **Build-Anzeige (Nutzer 07.12.):** Startbildschirm unten Mitte: „Build <Commit> · Datum, Uhrzeit“ (Bauzeit, Ortszeit des Spielers).
24. **Abbauplätze im Gras, Bäume als Wald (Nutzer 07.12.):** Positionen bleiben (ca. 15 m vom Gebäude); unter Felsen, Bäumen, Gestrüpp und dem Sägebock wird Gras in die Bodenkarte gemalt (Radius `sitePatch`, TESTWERT); die Bauhütte bleibt auf dem Pflaster. Die benutzten Haufen liegen auf freiem Pflaster, aus dem Gras ausgeschnitten, sonst sieht man sie im Gras nicht (Nutzer 07.12., Radius `pileClearing` 2,4 m, TESTWERT: ein voller Bretterhaufen ist 4,2 m breit). Bäume unregelmäßig in einem Oval (`groveGap`, `groveSize`, TESTWERT), je Gebäude ein eigener, aber fester Wald.
25. **Flugstück beim Setzen (Nutzer 07.12.):** fliegt in der Tragform des Materials (Holz als Stamm, Bretter als Brett).
26. **Zielen mit freiem Ring (Nutzer 07.12.):** Die Maus bewegt einen kleinen Ring (24 px) frei über das Bild; er ist bei gefangener Maus immer zu sehen, nicht nur beim Tragen (Nutzer 07.12.), der Kopf der Figur schaut zum Ring (auch im Koop). Erst wenn der Ring an den seitlichen Randbereich kommt (30 % des Weges zur Bildseite, Nutzer 07.12.: Hälfte von vorher), drehen sich Figur und Ansicht weiter; hoch/runter stoppt am Bildrand. Mittlere Maustaste: nur die Ansicht drehen. Gelb wird der Platz unter dem Ring (Ringmitte zuerst, sonst irgendwo auf der Ringfläche); Reichweite bis zum Treffpunkt, nicht bis zur Mitte des Bauteils. Die weißen Geisterplätze der nächsten Bauteile bleiben. Werte `AIM` in strafe.ts (TESTWERT).

## 3. Spielablauf-Entscheidungen aus Spieltests

| Datum | Nutzer | Stand |
|---|---|---|
| 28.11. | Steine fliegen im Bogen (feste Parabel, keine Physik, im Koop überall gleich) | gilt |
| 28.11. | Haufen als geschichtetes Lager, Steine stecken nicht ineinander | gilt |
| 28.11. | Leitern erscheinen erst, wenn die Mauer an ihrem Platz Augenhöhe erreicht, wachsen mit, lehnen zur Wand | gilt |
| 28.11. | Meisterrollen in **leicht steigenden** Abständen (nach Steinzahl, nicht nach Bauteil) | gilt |
| 29.11. | Getragene Steine **immer in 2 Stapeln** | gilt |
| 29.11. | Gezählt wird beim Setzen sofort; der Stein fliegt sichtbar von den Händen an seinen Platz, kleine Funken | gilt |
| 29.11. | Ich-Ansicht ohne Hände („lass die Hände weg“) | ersetzt: Kamera schräg von oben wie folio-2025 (04.12.) |
| 28.11. | Hände frei → Stein in die Hände, Hände voll → auf den Haufen | **ersetzt 04.12.:** abgebaute Steine landen **immer auf dem Haufen**, man baut ohne Pause ab und hebt sie auf (E) |
| 04.12. | Mittlere Maustaste dreht die Ansicht | gilt |
| 04.12. | Blätter (Kronen, Büsche, Laub am Boden) als Blattform statt Quadrat/Raute | gilt |
| 04.12. | Gras biegt sich minimal von der Person weg, „man sieht, man rennt durch das Gras“ | gilt |
| 04.12. | Beim Abbauen sichtbares Feedback bei jedem Schlag | gilt: Splitter, Funken, Fels zuckt; beim fertigen Stein größer |
| 04.12. | Abdunklung (Nebel) im oberen Drittel beim Rauszoomen verringern | gilt: Nebel weicht um den zusätzlichen Kameraabstand zurück |
| 04.12. | Kleine Laternen aufheben und woanders abstellen, um selbst auszuleuchten | gilt: E nimmt/stellt ab, nachts Lichtkreis, im Koop abgeglichen |
| 05.12. | Laternen und Bänke „ein wenig zu groß“ | gilt: Laterne 0,89 m, Bank 1,80 m (echte Maße) |
| 05.12. | Startbildschirm: Text in Zeilen, größer, Tasten hervorgehoben | gilt |
| 05.12. | Raum und Einladungslink nicht dauernd oben rechts, sondern Symbol → Mehrspieler-Fenster (später evtl. ins Menü) | gilt |
| 05.12. | Ladebildschirm „Spiel wird geladen“, solange die 3D-Grafik lädt | gilt: mit Fortschrittsbalken |
| 05.12. | Hackenschwung natürlich statt „roboterhaft“ | gilt: beidhändig, Ausholen, kurzes Halten, beschleunigter Schlag mit Handgelenk, Rückprall, Körper lehnt mit |

## 4. Level

### Level 1: Schmiede
- **444 Steinplätze** (Generator-Ergebnis aus Testmaßen): Fundament 30, Mauern 252, Esse 64, Dach 98.
- Daten: `public/smithy.json`, erzeugt von `archiv/unreal/projekt/Tools/Blender/build_smithy.py`.
- Meisterrollen bei 30, 65, 105, 151, 203, 263, 332, 444 Steinen (aus `MilestoneFirst` 30 × `MilestoneGrowth` 1,15,
  beide TESTWERT).
- Setzbar sind nur **gestützte** Plätze im aktiven Segment.

### Level 2: Der Turm (Nutzer 29.11., in Unreal gebaut, im Web noch nicht)
- **Nutzer:** rund, **Wendeltreppe innen**, **Zinnen**, „alles was einen mittelalterlichen Turm ausmacht“; grob
  das **4-Fache an Steinen** der Schmiede (≈ 1.800); **mehrere Ebenen**; außen ein **Spiralgerüst**, die Treppe als
  zweiter Weg; kein Förderband, kein Kran.
- **Gold-Höhenbonus gedeckelt (Nutzer: Variante B):** `Gold = Basis × (1 + Lagenfaktor × min(Lage, Höchstlage))`,
  `CourseBonusCap` 15 (TESTWERT = höchste Lage der Schmiede).
- Generator-Ergebnis: **1.774 Steine**; Ringe zwei Steine dick, schräger Sockel, ebenerdige Tür (Claude),
  Pfeilschlitze innen erweitert, Spindeltreppe mit einer Stufe pro Lage, Kragsteine, Brüstung mit Zinnen.
  TESTWERTE: Außenradius 2,7 m, 3 Geschosse zu 10 Lagen, 10 Stufen pro Umdrehung, Spiralgerüst 4,4 m Anstieg pro
  Umdrehung (≈ 10°, höchstens 20° für die Schubkarre).
- Claude: Schmiede bleibt stehen, der Turm entsteht daneben (über die Level wächst eine kleine Burg). Holzböden
  erscheinen automatisch an Geschossgrenzen. Schubkarre nicht auf die Treppe. Keine Wandleitern im Turm.
- Generator: `archiv/unreal/projekt/Tools/Blender/build_tower.py` (läuft auch ohne Blender:
  `python build_tower.py --no-render`). Design: `archiv/unreal/specs/2026-11-29-level2-tower-design.md`.

## 5. Zahlen

**Nutzerwerte:** Tragkraft Start 3 Steine · Hackenstufen Holz/Feuerstein/Eisen/Stahl · Turm ≈ 4 × Schmiede.

**Maß:** ein Stein = 0,6 × 0,3 × 0,3 m, gleiche Baueinheit über alle Level (Claude).

**TESTWERTE aus `DA_Tuning`** (Unreal, `build_tuning.py`; im Web teilweise in `src/config.ts`):

| Wert | TESTWERT |
|---|---|
| Schläge pro Stein je Hacke (Holz/Feuerstein/Eisen/Stahl) | 8 / 6 / 4 / 3, Preis 15 × 3,0^Stufe |
| Tragkraft je Stufe | 3 / 4 / 5 / 6 (Stufe 0 = Nutzer), Preis 10 × 1,8^Stufe |
| Schubkarren | 0 / 12 / 18 Steine, Preis 60 × 2,0^Stufe, Tempo × 0,8 |
| Gerüst | 0 / 1, Preis 80 |
| Lauftempo | 5,0 / 5,5 / 6,0 / 6,5 m/s, Preis 12 × 1,8^Stufe |
| Setz-Zeit | 1,0 / 0,8 / 0,6 / 0,45 s, Preis 12 × 1,8^Stufe |
| Steinbrecher-Geselle | kein / 12 / 9 / 6 s pro Stein, Preis 50 × 2,2^Stufe |
| Gold: Basis, Lagenfaktor, Höchstlage | 1 · 0,25 · 15 |
| Reichweite | 2,5 m |
| Pause zwischen Hackenschlägen | 0,6 s |
| Klettertempo, Verlust pro getragenem Stein | 2,0 m/s, 6 % |
| Gerüst-Ablage | 20 Steine |
| Steinflug: Zeit, Bogenhöhe | 0,6 s, 0,8 m |
| Meisterrollen: erster Abschnitt, Wachstum | 30 Steine, × 1,15 |
| Autospeichern | 60 s |

**Skillbaum** (TESTWERT, Kosten in Meisterrollen):
Steinbruch: Kräftiger Schlag (1, −1 Schlag) → Antreiber (2, Geselle × 0,8) → Meisterhieb (3, −1 Schlag) ·
Bau: Flinke Hände (1, Setzen × 0,8) → Kletterer (2, Klettern × 1,25) → Starker Rücken (3, +1 Tragkraft) ·
Handel: Feilschen (1, +25 % Gold) → Meisterlohn (2, +25 %) → Zunftlohn (3, +25 %).

**Noch nicht gemessen:** Spielzeit Level 1, Steine pro Minute je Ausbaustufe, Zeit bis zum ersten Kauf. Das geht nur
durch echtes Spielen; danach werden Level-Größen und Preise festgelegt.

## 6. Im Unreal-Prototyp gebaut, im Web noch offen

**Seit 05.12. im Web:** Bauhütte mit Shop (Hacke, Tragkraft, Lauftempo, Setz-Tempo) und Skillbaum, Meisterrollen als
Währung, Spielstand (ein Slot, Autospeichern 60 s). Gold wird im Web mit Nachkommastellen geführt (Anzeige ganzzahlig),
damit +25 % auch auf 1-Gold-Steinen wirkt (Unreal rundete pro Stein). Test-Menü (Befehle wie im Unreal-F1-Menü) nur mit
`?cheat=<Code>` in der URL (Code nur lokal in `work-files/CHEATS.md`, im Repo nur sein SHA-256-Hash), über den Schraubenschlüssel oben rechts oder F1.

Steinbrecher-Geselle (05.12.): orange Tunika, steht an der vom Haufen abgewandten Seite des Felses, schlägt im
Takt (1,2 s, TESTWERT), alle 12/9/6 s fliegt ein Stein auf den Haufen; bei vollem Haufen wartet er.

Wasser (05.12., Nutzer „Wasser“, „mehrere kleine Teiche, einen Fluss und die Brücke“): 5 Teiche, ein Fluss quer zum
Weg Schmiede–Steinbruch mit folios Brücke, Wasser wie folio-2025 (Oberfläche, Kräuselwellen, Ufer).

Haupt- und Pausemenü mit Einstellungen (05.12., Vorbild: die Unreal-Version von One More Stone – Nutzer 05.12.:
Tracks of Steel ist hier kein Vorbild): Titelansicht mit grüßender Figur, Neues Spiel / Hosten / Beitreten, Pause,
Einstellungsfenster (Grafik, Audio, Steuerung), Menü-Musik-Schleife, Credits.

**Noch offen:** Schubkarre, Gerüst (Putlog-Prinzip:
Pfostenreihe außen, Längsriegel, Querhölzer in die Mauer, Bretter, Geländer, Schrägstreben), Gerüst-Ablage,
HUD mit Tooltips (vorher → nachher), Level-Abschluss-Übersicht und Weiter-Knopf, Level 2 Turm mit Spiralgerüst
und Holzböden, Messprotokoll (Spielzeit, Steine pro Minute je Ausbaustufe, Level).

## 7. Verteilung (Nutzer, Phase 2 – vor dem Wechsel aufs Web entschieden)

Für Unreal geplant: eigener Launcher (Tauri), eigener Lizenz-Worker (Cloudflare Worker + D1), signierte Manifeste,
Releases-Repo `blacky666/OneMoreStone-Releases` (Nutzer 04.12.: wurde nie angelegt, existiert nicht – bei Bedarf später neu anlegen). **Neue, eigene Schlüssel; nichts von Tracks of Steel
wiederverwenden.** Geheimnisse (Release-Schlüssel, Worker-Secrets, Tokens, Lizenzschlüssel) nie ausgeben, kopieren
oder committen; Logins macht der Nutzer. Ob und wie das für die Web-Version gilt, ist offen.

## 8. Lehren aus dem Unreal-Bau, die weiter gelten

- **L16 (Nutzer):** Getragenes als fertig gemeldet, obwohl es falsch gedreht, zu groß und unvollständig war → jedes
  Bild kritisch prüfen, bevor etwas als fertig gilt.
- **L17:** Setzen klappte manchmal nicht (Fokus sprang auf Nachbarplatz, Ziel außer Reichweite ohne Hinweis) →
  gehaltenes Ziel bleibt, solange es im Zielkreis liegt; Hinweis „Zu weit weg“ / „Keine Steine dabei“.
- **L18:** Gerüst mit „2-mm-Beinchen“ → bei Bauten und Geräten erst das Vorbild recherchieren.
- **L19/L21:** Leitern und Gerüst dürfen Türen und Wege nicht versperren; aus dem fertigen Haus muss man
  hinauskommen.
- **L20:** Achsen beim Export prüfen (Blender/Engine verwechselt → Hammer verkehrt herum).
- **L14:** Steine eines getrennten Mitspielers dürfen nicht verschwinden.
- Alle weiteren Lektionen (Unreal-spezifisch): `archiv/unreal/projekt/docs/HANDBUCH-PROTOTYP.md`.
