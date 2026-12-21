# Laufliste

Tages-Laufliste fürs Klinkenputzen als Web-App (PWA). Alle Einträge bleiben im Speicher des Handys, nichts geht an einen Server. Hausnummern kommen aus OpenStreetMap (Overpass), Straßensuche über Nominatim.

## Daten

Alles liegt im `localStorage` unter `laufliste-v1`. Neue Versionen ergänzen nur Felder und benennen oder löschen keine, damit bestehende Daten und alte Sicherungen lesbar bleiben. Abgehakte Termine stehen mit Ergebnis in `bell.history`. Vor dem ersten Start von Version 6 legt die App eine Kopie der Daten an (speicherbar unter „Mehr“).
