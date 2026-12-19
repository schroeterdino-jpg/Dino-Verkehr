// HVV Geofox GTI: Anfrage unterschreiben und Antwort für die App aufbereiten.
// Reine Logik ohne Netz, damit sie getestet werden kann. Zugangsdaten kommen nie hier hinein,
// sondern nur als Umgebungsvariablen HVV_USER und HVV_PASSWORD bei Vercel.
const crypto = require('crypto');

// Fahrzeugarten laut HVV-Anleitung (VehicleType): Busse und Bahnen
const BUS_ARTEN = ['REGIONALBUS', 'METROBUS', 'NACHTBUS', 'SCHNELLBUS', 'XPRESSBUS', 'AST', 'S_BAHN', 'U_BAHN', 'A_BAHN', 'R_BAHN', 'F_BAHN'];
const GTI_URL = 'https://gti.geofox.de/gti/public/getVehicleMap';

// HMAC-SHA1 über den Text der Anfrage, Schlüssel = Passwort, Ergebnis Base64.
function unterschreiben(koerper, passwort) {
  return crypto.createHmac('sha1', Buffer.from(passwort, 'utf8')).update(koerper, 'utf8').digest('base64');
}

function kopfzeilen(koerper, nutzer, passwort) {
  return {
    'Content-Type': 'application/json;charset=UTF-8',
    'geofox-auth-type': 'HmacSHA1',
    'geofox-auth-user': nutzer,
    'geofox-auth-signature': unterschreiben(koerper, passwort),
  };
}

// Kasten um einen Punkt (Mitte lat/lon, Radius in Metern).
function kasten(lat, lon, radiusM) {
  const dLat = radiusM / 111320;
  const dLon = radiusM / (111320 * Math.cos((lat * Math.PI) / 180));
  return {
    lowerLeft: { x: round(lon - dLon), y: round(lat - dLat), type: 'EPSG_4326' },
    upperRight: { x: round(lon + dLon), y: round(lat + dLat), type: 'EPSG_4326' },
  };
}

function round(n) {
  return Math.round(n * 1e6) / 1e6;
}

// Anfragetext. realtime=true: Echtzeit-Daten; withoutCoords=false: Strecke (track) mitschicken.
function anfrage({ lat, lon, radiusM = 1500, vonSek, bisSek, mitStrecke = true, version = 61 }) {
  return JSON.stringify({
    version,
    boundingBox: kasten(lat, lon, radiusM),
    periodBegin: vonSek,
    periodEnd: bisSek,
    withoutCoords: !mitStrecke,
    coordinateType: 'EPSG_4326',
    vehicleTypes: BUS_ARTEN,
    realtime: true,
  });
}

// Aus der Antwort: pro Fahrt die Abschnitte mit Zeiten (Verspätung eingerechnet).
// HVV liefert Zeiten als Text "dd.MM.yyyy" + "HH:mm" oder als Sekunden; wir lassen beides zu.
function fahrtenAusAntwort(antwort) {
  if (!antwort || antwort.returnCode !== 'OK' || !Array.isArray(antwort.journeys)) return [];
  return antwort.journeys.map((j) => ({
    id: j.journeyID,
    linie: j.line && j.line.name,
    richtung: j.line && j.line.direction,
    echtzeit: !!j.realtime,
    abschnitte: (j.segments || []).map((s) => ({
      von: s.startStationName,
      nach: s.endStationName,
      ab: s.startDateTime,
      an: s.endDateTime,
      verspaetungMin: typeof s.realtimeDelay === 'number' ? s.realtimeDelay : 0,
      strecke: s.track && Array.isArray(s.track.track) ? s.track.track : [],
    })),
  }));
}

module.exports = { BUS_ARTEN, GTI_URL, unterschreiben, kopfzeilen, kasten, anfrage, fahrtenAusAntwort };
