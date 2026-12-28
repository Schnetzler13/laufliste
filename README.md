# Laufliste

Tages-Laufliste fürs Klinkenputzen als Web-App (PWA). Alle Einträge bleiben im Speicher des Handys, es gibt keinen eigenen Server. Nach außen gehen nur Straße und Standort (OpenStreetMap-Dienste), Termine, die man selbst in den Google Kalender einträgt, und die Spracheingabe des Browsers. Hausnummern kommen aus OpenStreetMap (Overpass), Straßensuche über Nominatim.

## Daten

Alles liegt im `localStorage` unter `laufliste-v1`. Neue Versionen ergänzen nur Felder und benennen oder löschen keine, damit bestehende Daten und alte Sicherungen lesbar bleiben. Abgehakte Termine stehen mit Ergebnis in `bell.history`. Vor dem ersten Start von Version 6 legt die App eine Kopie der Daten an (speicherbar unter „Mehr“).

Alte Einträge löscht die App nie von selbst, nur unter „Mehr“ → „Alte Einträge löschen“ nach Rückfrage.

## Vor dem Veröffentlichen

In `app.js` stehen unter `OPERATOR` Name, Anschrift und E-Mail für Impressum und Datenschutzerklärung. Alles in eckigen Klammern muss ersetzt sein.

Bei jeder neuen Version `CACHE` in `sw.js` hochzählen, sonst bleibt offline der alte Stand. Neue fremde Server müssen in `index.html` in der `Content-Security-Policy` stehen, sonst blockt der Browser sie.

## Tests

`npm install`, einmal `npx playwright install chromium`, dann `npm test`. Bei jedem Pull Request laufen sie von selbst.
