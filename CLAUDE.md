# Dino Verkehr: Regeln für die Arbeit

- Expo-App (nur Android): Standort drücken, dann zeigt eine Tafel in Punktschrift die nächsten Busabfahrten (Linie, Ziel, Minuten). Gedacht für Dinos Tochter in Hamburg-Heimfeld.
- Alles einfach, groß, auf Deutsch, ohne Fachwörter.
- Kleine Schritte: ein Pull Request pro Schritt, direkt auf `main`. Dino testet am Handy.
- Nach grünen Prüfungen darf Claude selbst mergen und sagt danach Bescheid (mit Versionsnummer). Nach jeder Änderung gibt es konkrete Testschritte fürs Handy.
- Punktschrift: `src/punktschrift.js`. Aufbau der Tafel (welche Punkte leuchten): `src/tafel.js`. Zeichnen: `src/Tafel.js`. Karte (Seite "Karte zeigen" auf der Verbindung): `src/Karte.js`, Rechnen für die Karte `src/karte.js`, Kartenseite `src/karteHtml.js` (Leaflet und OpenStreetMap; "Karte: OpenStreetMap" muss zu sehen sein; der Bus wird nicht als Symbol gezeigt, solange es keine echte Position gibt; echte Positionen später über HVV GTI getVehicleMap per Vercel). Verbindung als große Schritte: `src/Verbindung.js` (Texte: `src/verbindung.js`). Oberfläche und Seiten (Start, Ziel, Verbindung): `App.js`.
- Daten: `src/daten.js` ist die einzige Stelle, an der Abfahrten geholt werden. Haltestellen und Abfahrten kommen echt von Transitous (`src/transitous.js`, kostenlos, ohne Anmeldung, "Daten: Transitous" muss in der App stehen). Auch Zielvorschläge und Verbindungen kommen von dort (Suche nach Haltestellen, Reiseplanung vom Standort zum Ziel). Beispieldaten gibt es nicht mehr. Echte HVV-Daten (Geofox GTI) brauchen Zugangsdaten von HVV; die gehören nie in die App, sondern in den Server-Teil `server/` (Vercel, Root Directory `server`, Variablen HVV_USER und HVV_PASSWORD; Anleitung `server/README.md`). Die App benutzt ihn noch nicht.
- Die Optik der Tafel ist von Dino abgenommen (Punktgröße, Abstände, Schrift nicht ohne Rückfrage ändern). Vorbild: Haltestellentafel mit orangen Punkten auf Schwarz, Kopf "Linie / Ziel / Abfahrt", "Min" hinter der Zahl, unten eine Meldungszeile.
- Das Ziel wird getippt oder über das Mikrofon der Tastatur gesprochen (keine eigene Spracherkennung in der App).
- Lokal nur `npm test` und `npm run check`; die volle Prüfung macht GitHub.
- Die APK steht nach jedem Merge unter Releases ("neueste").
