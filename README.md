# Sabnocks LottoRadar

Sabnocks LottoRadar zeigt Häufigkeiten, Ziehungspausen und Ergebnisse des deutschen LOTTO 6aus49 seit 1955. Der Astro-Tipp berechnet aus dem Geburtsdatum eine Sternzeichenreihe und eine Planetenreihe mit je sechs Zahlen. Das Siegelorakel berechnet einen Tipp aus den Linien eines von 72 Siegeln.

**Glücksspiel kann süchtig machen.** Spielteilnahme ab 18 Jahren. Das Bundesinstitut für Öffentliche Gesundheit bietet [kostenlose und anonyme Beratung](https://www.check-dein-spiel.de/hilfe-fuer-spieler/telefon-beratung/) unter 0800 1 37 27 00. Über Sabnocks LottoRadar kannst du keine Spielscheine abgeben.

## GitHub Pages

[Statistik](https://michaelingokahler-mordor.github.io/Astro-Lotto/) · [Ziehungspausen](https://michaelingokahler-mordor.github.io/Astro-Lotto/#vergleich) · [Astro-Tipp](https://michaelingokahler-mordor.github.io/Astro-Lotto/#astro) · [Siegelorakel](https://michaelingokahler-mordor.github.io/Astro-Lotto/#siegelorakel) · [Rangliste der Siegel](https://michaelingokahler-mordor.github.io/Astro-Lotto/#siegelorakel/rangliste) · [Impressum](https://michaelingokahler-mordor.github.io/Astro-Lotto/#impressum) · [Datenschutz](https://michaelingokahler-mordor.github.io/Astro-Lotto/#datenschutz)

Der Quellcode und die fertige Datei `docs/index.html` liegen auf `main`. GitHub Pages veröffentlicht den Inhalt des Branches `gh-pages` aus dessen Stammverzeichnis. Änderungen auf `main` allein ändern die öffentliche Website nicht.

Für eine neue Version brauchst du Node.js ab 24.5. Führe im Projektordner `npm ci`, `npm test` und `npm run build` aus. Prüfe `docs/index.html` und übernimm sie zusammen mit den geänderten Quelldateien in `main`. Übertrage anschließend den Inhalt von `docs/` einschließlich `.nojekyll` in das Stammverzeichnis des Branches `gh-pages`. Überprüfe nach dem Push unter **Actions → pages build and deployment**, ob die Veröffentlichung erfolgreich war.

Für den Betrieb auf GitHub Pages brauchst du weder Node.js noch API-Schlüssel. Das Archiv aktualisiert sich bei den Besuchern im Browser. Bei geschlossener Seite läuft auf GitHub Pages kein Hintergrundprozess.

## Direkt verwenden

Öffne `docs/index.html` in einem aktuellen Browser, zum Beispiel Chrome, Firefox oder Safari. Die Datei enthält die App, das geprüfte Archiv, die Grafiken und die Schriften. Du kannst sie auch einzeln auf einen Webserver kopieren. Für die Anzeige des mitgelieferten Stands brauchst du keine Internetverbindung.

- Wähle den Zeitraum und bei Bedarf Mittwoch oder Samstag. Der Zeitraum endet mit der jüngsten gespeicherten Ziehung, auch wenn du anschließend nach Wochentag filterst.
- Klicke im Raster oder in der Rangliste auf eine Zahl. Die Detailansicht zeigt Häufigkeit, Anteil, Rang und bis zu vier letzte Treffer innerhalb der Auswahl.
- Unter „Ziehungspausen“ kannst du zwischen der aktuellen, der durchschnittlichen und der längsten Pause wechseln. Je dunkler das Feld, desto länger die Pause. Alle drei Werte beziehen sich auf das gesamte Archiv für den gewählten Wochentag. Der Zeitraum grenzt die Häufigkeiten ein.
- „Ziehungspausen“ → „Über Ø“ zeigt alle Zahlen, die länger als im Schnitt fehlen. Die Differenz ist die aktuelle Pause abzüglich des eigenen Durchschnitts der Zahl. Sie wird erst für die Anzeige auf zwei Nachkommastellen gerundet. In dieser Ansicht enthält der CSV-Export nur diese Rangliste. Die Wahrscheinlichkeit der nächsten Ziehung ändert sich dadurch nicht.
- Die aktuelle Pause zählt die Ziehungen seit dem letzten Treffer. Für den Durchschnitt zählen alle abgeschlossenen Pausen zwischen zwei Treffern. Bei zwei Treffern direkt hintereinander beträgt die Pause 0. Bei weniger als zwei Treffern erscheint ein Strich.
- Der Rekord ist die längste beobachtete Folge von Ziehungen ohne die Zahl. Dabei zählen auch die Zeit vor ihrem ersten Treffer und die laufende Pause. Ein Klick auf eine Zahl zeigt das Datum der ersten und letzten Ziehung ohne Treffer in dieser Folge. Bei gleich langen Rekordpausen erscheint die jüngste.
- Unter „Liste“ kannst du alle Pausen nebeneinander vergleichen und nach jeder Kennzahl sortieren. Das Download-Symbol exportiert alle 49 Zahlen samt Häufigkeiten, Pausen und Rekorddaten als CSV.
- Unter „Ziehungen“ kannst du ein Jahr auswählen und dessen Ziehungen als CSV speichern.

## Astro-Tipp

Gib dein Geburtsdatum als `TT.MM.JJJJ` oder mit acht Ziffern ein. Mit „Beide Reihen berechnen“ ersetzt du das gekennzeichnete Beispiel. Beide Reihen enthalten sechs aufsteigend sortierte Zahlen und lassen sich getrennt kopieren. Unter jeder Planetenzahl steht der zugehörige Planet.

**Sternzeichenreihe** – Für jedes Sternzeichen sind sechs Zahlen hinterlegt. Die Kalendergrenzen und die ersten drei bis sechs Zahlen stammen von [ZodiacSign.com](https://www.zodiacsign.com/zodiac-signs/taurus/). Nur für Fische enthält das Profil bereits sechs Zahlen. Die übrigen Reihen ergänzen wir mit den ersten noch fehlenden Zahlen desselben Zeichens aus [LOTTO aktuell, Oktober bis Dezember 2023, S. 12–13 (PDF)](https://www.lottosachsenanhalt.de/imperia/md/images/pfe-ltsa/lotto_aktuell_2_ausgabe_2023.pdf#page=12) in der gedruckten Reihenfolge. Für Stier kommt zu 2, 6, 9, 12 und 24 die 10 hinzu. An Übergangstagen kann das tatsächliche Sonnenzeichen von der Kalendertabelle abweichen.

**Planetenreihe** – Merkur, Venus, Mars, Jupiter, Saturn und Uranus liefern in dieser Reihenfolge jeweils eine Zahl. Die Winkel werden vom Mond aus gemessen.

**Zeit und Berechnung** – [Astronomy Engine](https://github.com/cosinekitty/astronomy) berechnet die geozentrischen ekliptischen Längen für Tag, Monat und Jahr der Geburt um 12 Uhr UTC. Diese feste Uhrzeit ermöglicht eine reproduzierbare Berechnung ohne Geburtszeit und Geburtsort. Für dasselbe Geburtsdatum bleiben die beiden Reihen unabhängig von Zeitzone, Ziehungstermin und Archiv gleich.

Ab dem Mond teilt die App den Kreis in Richtung zunehmender Länge in 49 gleich große Abschnitte. Sie rechnet mit den ungerundeten Winkeln. Der Abschnitt eines Planeten bestimmt dessen Zahl. Doppelte Zahlen innerhalb der Planetenreihe rücken zur nächsten freien Zahl vor. Nach 49 geht es bei 1 weiter. Die gleiche Zahl darf in beiden Reihen erscheinen. Die astronomischen Positionen werden berechnet, die Zuordnung zu Lottozahlen ist eine eigene Spielidee.

**Pausen und Häufigkeiten** – Je länger eine Zahl aktuell ausbleibt, desto dunkler ist ihre Kugel. Die Zahl neben der Uhr gibt die Pause in Ziehungen an. Die dunkelste Stufe entspricht der längsten aktuellen Pause unter den 49 Zahlen. Goldene Ziffern mit Stern markieren die fünf häufigsten Hauptzahlen seit 1955. Bei Gleichstand steht die kleinere Zahl zuerst. Ein Klick auf eine Kugel öffnet die Statistik der Zahl für das gesamte Archiv. Die Filter in der Statistik haben hier keinen Einfluss. Neue Ziehungen ändern die Markierungen, die beiden Tipps bleiben gleich.

**Datenschutz** – Die App berechnet beide Reihen im Browser. Sie überträgt das Geburtsdatum weder an den Webserver noch an einen Astrologiedienst und schreibt es nicht in die URL oder den Browserspeicher. „Zurücksetzen“ löscht die Eingabe und stellt das Beispiel wieder her. Beim Kopieren gelangen nur die sechs Zahlen der jeweiligen Reihe in die Zwischenablage. Externe Quellen werden beim Anklicken als Links geöffnet. Die Aktualisierung der Ziehungsdaten läuft unabhängig vom Tipp.

Impressum und Datenschutz sind unter `#impressum` und `#datenschutz` erreichbar, auch wenn JavaScript deaktiviert ist. Die Angaben beziehen sich auf das Angebot von Sabnock Works bei GitHub Pages. Sie stehen in `web/legal.html` und müssen bei einem Betreiber- oder Hostingwechsel angepasst werden.

## Siegelorakel

Unter [Siegelorakel](https://michaelingokahler-mordor.github.io/Astro-Lotto/#siegelorakel) kannst du einen der 72 Dämonen der *Ars Goetia* nach Namen oder über die Galerie auswählen. Ein Klick auf das runde Siegel zeigt die Vorlage neben den vereinfachten Linien. Im Venusquadrat kannst du ein Feld anklicken, um seinen Platz im Siegel zu sehen. „Wertung“ zeigt die Platzierung unter jeder Zahl. Ein Strich kennzeichnet Felder ohne Siegelspur. „Kopieren“ übernimmt die sechs Hauptzahlen ohne Superzahl.

Die Tippkugeln zeigen dieselben Markierungen wie im Astro-Tipp. Je dunkler das Violett, desto länger die aktuelle Ziehungspause. Neben der Uhr steht die genaue Anzahl der ausgebliebenen Ziehungen. Goldene Ziffern mit Stern kennzeichnen die fünf seit 1955 am häufigsten gezogenen Hauptzahlen. Ein Klick auf eine Kugel öffnet dieselbe Detailstatistik wie beim Astro-Tipp. Sie zeigt die Häufigkeit, den Rang im Lottoarchiv, die Ziehungspausen und die letzten Treffer. Im Venusquadrat wird das entsprechende Feld hervorgehoben. Die goldenen Felder im Quadrat zeigen weiterhin die sechs längsten Siegelspuren. Neue Ziehungsdaten aktualisieren die Markierungen unabhängig von den Statistikfiltern.

Die Zuordnung ist eine eigene Spielidee. Sie verändert die Gewinnwahrscheinlichkeit nicht.

- Das [Venusquadrat nach Agrippa](https://archive.org/details/DeOccultaPhilosophiaLoc1533/page/n166/mode/1up) enthält die Zahlen 1 bis 49. In der vierten Zeile ist die 43 wiederhergestellt. Jede Zeile, jede Spalte und beide Diagonalen ergeben 175.
- Für die Berechnung zählt das vereinfachte innere Zeichen ohne Inschrift und Außenring. Die App zentriert es und skaliert es proportional auf 90 Prozent der Quadratbreite oder -höhe. Ein Beispiel ist Sabnock mit **6, 11, 20, 23, 26 und 44** in der Grundstellung.
- Für jedes Feld zählt die Gesamtlänge der darin verlaufenden Linien. Eine Linie entlang einer Feldgrenze teilen sich beide Nachbarfelder zu gleichen Teilen. Die App wählt die sechs längsten Spuren aus und bevorzugt bei Gleichstand auf sechs Nachkommastellen die kleinere Zahl.
- Optional dreht das Orakel das Zeichen vor dem Einpassen im Uhrzeigersinn um die geozentrische ekliptikale Länge des Mondes, gerundet auf 0,001 Grad. Zur Auswahl stehen die zwei nächsten regulären Ziehungstermine. Die Terminliste wechselt zum Ziehungsbeginn.
- Alle Siegel sind in der HTML-Datei enthalten und werden erst beim ersten Aufruf des Orakels entpackt. Die Auswahl bleibt lokal im Tab und ist unabhängig vom Geburtsdatum.

Die [Vektorvorlagen von Grimorium](https://github.com/kvgrimorium/ars-goetia-svg-sigils/tree/1edfedbbb014ec03dc6760cce80d9205c08adcc4) basieren auf der Ausgabe von Mathers und Crowley von 1904 und stehen unter [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Die kompakten Umrisse für die Vorschau und die vereinfachten Mittellinien stehen in `web/oracle/seals.json`. Für den normalen Build ist kein Import nötig. Zum Reproduzieren der Daten lade die [genau verwendete SVG-Datei](https://raw.githubusercontent.com/kvgrimorium/ars-goetia-svg-sigils/1edfedbbb014ec03dc6760cce80d9205c08adcc4/sprite/goetia-sigils-sprite.svg) herunter und führe `node scripts/import-seals.js /pfad/zur/goetia-sigils-sprite.svg` im Projektordner aus. Das Skript prüft die Quelldatei und erzeugt die Mittellinien auf einem Raster mit 600 × 600 Punkten.

### Rangliste der 72 Siegel

Über „Rangliste“ im Siegelorakel kannst du nach Namen oder Nummer suchen. Ein Klick auf einen Namen öffnet das Siegel in der gewählten Ausrichtung. Standardmäßig zählt jede Ziehung mit mindestens drei richtigen Hauptzahlen einmal. Du kannst auch mindestens vier oder fünf Richtige wählen oder alle richtigen Hauptzahlen addieren. Die Spalten „3er“ bis „6er“ zeigen die genauen Trefferzahlen. Bei Gleichstand teilen sich die Siegel einen Platz. Unter der Tabelle kannst du die Tipps mit fünf oder sechs Richtigen samt Datum nachschlagen.

Ohne Drehung gilt ein fester Tipp für das gesamte Archiv. Für einen direkten Vergleich mit der Mond-Drehung wähle „Mittwoch und Samstag“. Für diese Tage berechnet die App den Mondstand zu den heutigen Ziehungszeiten in Berlin, mittwochs um 18:25 Uhr und samstags um 19:25 Uhr. Die tatsächlichen Uhrzeiten früherer Ziehungen können abweichen. Die Rangliste zeigt einen historischen Rückblick. Die Gewinnchancen für künftige Ziehungen bleiben gleich.

Jede neu geladene Ziehung ergänzt beide Ranglisten automatisch. Die App verwendet dafür das vorhandene Archiv, unabhängig von den Filtern der Zahlenstatistik. Sie braucht dafür keinen weiteren Datenabruf. Beim ersten Öffnen des Orakels werden auch inzwischen geladene Ziehungen berücksichtigt.

Die vorberechneten Treffer stehen in `web/oracle/history.json`. `npm run build` prüft die Siegeldaten und den bisherigen Teil von `draws.csv` und ergänzt neu angehängte Ziehungen in der HTML-Datei. Bei Korrekturen früherer Ziehungen oder Änderungen an Siegelgeometrie, Tippberechnung oder Mond-Drehung erstelle mit `npm run rankings` die gesamte Rangliste neu. Das dauert einige Minuten. Führe anschließend die Tests und den Build aus.

## Neue Ziehungen

Mittwochs und samstags ab 21 Uhr deutscher Zeit prüft die geöffnete App, ob eine neue Ziehung fehlt. Beim erneuten Öffnen holt sie versäumte Prüfungen nach. Mit dem Pfeilkreis oben rechts startest du einen manuellen Abruf. Unter „Datenschutz“ kannst du die Offline-Speicherung der neuen Ziehungen auf diesem Gerät einschalten und wieder löschen. Ohne diese Option bleiben die nachgeladenen Ergebnisse nur für die aktuelle Sitzung verfügbar. Bei einem Fehler bleiben die vorhandenen Daten sichtbar.

## Optionaler Serverbetrieb

Für automatische Aktualisierungen auch bei geschlossenem Browser kannst du den mitgelieferten Node.js-Server laufen lassen. Er benötigt Node.js ab 24.5, Internetzugang und Schreibzugriff auf das Projektverzeichnis. Führe dort die folgenden Befehle aus.

```sh
npm ci
npm test
npm run build
npm start
```

Der Server lauscht auf Port 3000 an allen Netzwerkschnittstellen. Lokal erreichst du die App unter http://localhost:3000/. Mit der Umgebungsvariable `PORT` kannst du den Port ändern.

Der Server prüft beim Start und alle 15 Minuten, ob eine Ziehung aussteht. Solange eine Ziehung fehlt, versucht er den Download höchstens einmal pro Stunde. Manuelle Anfragen fasst er für eine Minute zusammen. Bei einer erfolgreichen Ergänzung ersetzt er `draws.csv` atomar. Die Webseite erhält bei jedem Aufruf das gespeicherte Archiv. Falls der Server WestLotto nicht erreicht, versucht der Browser selbst den Abruf. In diesem Fall liegen die neuen Zahlen nur im jeweiligen Browser. Mit `npm run build` lässt sich jederzeit eine neue portable Datei aus dem aktuellen Serverarchiv erstellen.

## Daten und Berechnung

Die Daten stammen aus den [Gewinnzahlen-Downloads von WestLotto](https://www.westlotto.de/service/downloads/downloads.html). Grundlage für den Startbestand sind die historische [Excel-Datei](https://www.westlotto.de/westlotto-medien/zahlen-fakten/gewinnzahlendownload/lotto6aus49.zip) bis einschließlich 01.01.2022 und der aktuelle CSV-Download ab 05.01.2022. Die Adresse der öffentlichen CSV-Schnittstelle steht in `data.js`. Ändert WestLotto das Format oder den angebotenen Jahresbereich, muss die Schnittstelle gegebenenfalls angepasst werden.

`draws.csv` enthält pro Zeile das Datum im Format JJJJ-MM-TT, die sechs aufsteigend sortierten Hauptzahlen und ab 07.12.1991 die Superzahl. Das Programm zählt ausschließlich die Hauptzahlen. Der Prozentwert ist die Zahl der Treffer geteilt durch die Zahl der ausgewählten Ziehungen. Die 49 Werte summieren sich vor dem Runden auf 600 Prozent, weil jede Ziehung sechs Zahlen liefert. Die Vergangenheit beeinflusst die Wahrscheinlichkeit der nächsten Ziehung nicht.

Berücksichtigt sind die regulären Ziehungen des Hauptarchivs ab 09.10.1955 einschließlich der frühen Sonntage und ab Dezember 2000 der gemeinsamen Mittwochsziehungen. Das frühere eigenständige Mittwochslotto und Sonderauslosungen sind nicht enthalten. Die Filter für Mittwoch und Samstag verwenden den tatsächlichen Kalendertag.

Beim Import wurden die Sonderzeilen vom 31.12.2005 und 31.12.2008 ausgelassen. Zwei Samstagsziehungen wurden dem [19.07.2014](https://www.finanznachrichten.de/nachrichten-2014-07/30887804-lottozahlen-vom-samstag-19-07-2014-003.htm) und [18.07.2015](https://www.finanznachrichten.de/nachrichten-2015-07/34377521-lottozahlen-vom-samstag-18-07-2015-003.htm) zugeordnet. Die erste Zeile auf dem Blatt 2015 gehört zum [31.12.2014](https://www.lottozahlenonline.com/6aus49/archiv/2014/12/31). Die Hauptzahlen aller 5.074 Ziehungen bis 19.12.2026 wurden mit einem [zweiten Archiv](https://github.com/daowa89/lottery-archive/blob/main/de/lotto_6aus49/results.csv) abgeglichen.

Die App übernimmt nur lückenlos anschließende Ziehungen mit sechs verschiedenen Hauptzahlen von 1 bis 49 und einer gültigen Superzahl. Eine nachträgliche Korrektur älterer Ziehungen erfordert eine Prüfung des Archivs. Alle Angaben ohne Gewähr.

## Bestandteile

`web/` enthält die Oberfläche, `data.js` die gemeinsame Logik für Import und Statistik, `astro.js` den Ziehungskalender und die Berechnung des Astro-Tipps, `oracle.js` die Geometrie des Siegelorakels, `rankings.js` die Auswertung der Siegeltipps, `server.js` den optionalen Server und `build.js` die Erstellung der Einzeldatei. Die Lizenzen für DM Sans, Cormorant Garamond, Lucide, fflate und Astronomy Engine sind in der HTML-Datei enthalten.

Das Zahnrad in der Kopfzeile und im Browser-Tab ist das [Originalsiegel von Sabnock Works](https://sabnockworks.com/assets/media/sabnock-seal.webp). Die Datei `web/sabnock-seal.webp` ist direkt in die HTML-Datei eingebettet.
