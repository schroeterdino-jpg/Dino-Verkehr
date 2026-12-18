# Dino Verkehr: Regeln für die Arbeit

- Expo-App (nur Android): Standort drücken, dann zeigt eine Tafel in Punktschrift die nächsten Busabfahrten (Linie, Ziel, Minuten). Gedacht für Dinos Tochter in Hamburg-Heimfeld.
- Alles einfach, groß, auf Deutsch, ohne Fachwörter.
- Kleine Schritte: ein Pull Request pro Schritt, direkt auf `main`. Dino testet am Handy.
- Nach grünen Prüfungen darf Claude selbst mergen und sagt danach Bescheid (mit Versionsnummer). Nach jeder Änderung gibt es konkrete Testschritte fürs Handy.
- Punktschrift: `src/punktschrift.js`. Aufbau der Tafel (welche Punkte leuchten): `src/tafel.js`. Zeichnen: `src/Tafel.js`. Oberfläche: `App.js`.
- Daten: `src/daten.js` ist die einzige Stelle, an der Abfahrten geholt werden. Im Moment kommen sie aus `src/demo.js` (Beispieldaten). Echte HVV-Daten (Geofox GTI) brauchen Zugangsdaten von HVV; die gehören nie in die App, sondern in einen kleinen Server-Teil (Vercel).
- Die Optik der Tafel ist von Dino abgenommen (Punktgröße, Abstände, Schrift nicht ohne Rückfrage ändern). Vorbild: Haltestellentafel mit orangen Punkten auf Schwarz, Kopf "Linie / Ziel / Abfahrt", "Min" hinter der Zahl, unten eine Meldungszeile.
- Lokal nur `npm test` und `npm run check`; die volle Prüfung macht GitHub.
- Die APK steht nach jedem Merge unter Releases ("neueste").
