// Vercel-Funktion: GET /api/fahrzeuge?lat=..&lon=..&radius=1500
// Fragt beim HVV (Geofox GTI getVehicleMap) und gibt die Fahrten in der Nähe zurück.
// Zugangsdaten: Umgebungsvariablen HVV_USER und HVV_PASSWORD (bei Vercel eintragen, nie im Code).
const { GTI_URL, kopfzeilen, anfrage, fahrtenAusAntwort } = require('../hvv');

const SPEICHER = new Map(); // Zwischenspeicher: HVV sperrt bei mehr als etwa einer Anfrage pro Sekunde
const SPEICHER_MS = 10000;

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  const nutzer = process.env.HVV_USER;
  const passwort = process.env.HVV_PASSWORD;
  if (!nutzer || !passwort) {
    res.status(503).json({ fehler: 'HVV-Zugang ist bei Vercel noch nicht eingetragen.' });
    return;
  }
  const lat = Number(req.query.lat);
  const lon = Number(req.query.lon);
  const radius = Math.min(Math.max(Number(req.query.radius) || 1500, 200), 5000);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < 53 || lat > 54.5 || lon < 9 || lon > 11.5) {
    res.status(400).json({ fehler: 'Ort fehlt oder liegt nicht im HVV-Gebiet.' });
    return;
  }
  // Zwischenspeicher pro grobem Ort (ca. 100 m) und Radius
  const schluessel = [lat.toFixed(3), lon.toFixed(3), radius].join('|');
  const jetzt = Date.now();
  const treffer = SPEICHER.get(schluessel);
  if (treffer && jetzt - treffer.zeit < SPEICHER_MS) {
    res.setHeader('Cache-Control', 's-maxage=10');
    res.status(200).json(treffer.daten);
    return;
  }
  const sek = Math.floor(jetzt / 1000);
  const koerper = anfrage({ lat, lon, radiusM: radius, vonSek: sek - 300, bisSek: sek + 5400, mitStrecke: false });
  try {
    const r = await fetch(GTI_URL, { method: 'POST', headers: kopfzeilen(koerper, nutzer, passwort), body: koerper });
    if (!r.ok) {
      const text = (await r.text()).slice(0, 500); // Meldung von HVV, enthält keine Zugangsdaten
      res.status(502).json({ fehler: 'HVV hat mit Fehler ' + r.status + ' geantwortet.', hvv: text });
      return;
    }
    const daten = { stand: jetzt, quelle: 'HVV Geofox', fahrten: fahrtenAusAntwort(await r.json()) };
    SPEICHER.set(schluessel, { zeit: jetzt, daten });
    res.setHeader('Cache-Control', 's-maxage=10');
    res.status(200).json(daten);
  } catch (e) {
    res.status(502).json({ fehler: 'HVV ist gerade nicht erreichbar.' });
  }
};
