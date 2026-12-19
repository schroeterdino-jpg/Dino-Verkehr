# Server-Teil für Dino Verkehr (Vercel)

Holt Fahrzeugdaten vom HVV (Geofox GTI, `getVehicleMap`). Die Zugangsdaten stehen nie im Code.

## Einrichten bei Vercel (macht Dino selbst)
1. Neues Projekt aus dem GitHub-Repo `Dino-Verkehr` anlegen.
2. **Root Directory** auf `server` stellen.
3. Unter Settings → Environment Variables eintragen: `HVV_USER` (Benutzername) und `HVV_PASSWORD` (Passwort aus der HVV-Mail). Nicht den Signatur-Wert aus anderen Mails verwechseln.
4. Neu bereitstellen (Redeploy).

## Testen
`https://<projekt>.vercel.app/api/fahrzeuge?lat=53.5&lon=10.2` — ohne Zugang kommt Fehler 503, mit Zugang eine Liste von Fahrten.

Hinweis: HVV sperrt bei mehr als etwa einer Anfrage pro Sekunde. Die Funktion speichert Antworten deshalb 10 Sekunden zwischen.
