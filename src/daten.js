// Hier holt die App Haltestellen, Abfahrten, Zielvorschläge und Verbindungen.
// Haltestellen und Abfahrten kommen echt von Transitous (freier Fahrplan-Dienst, ohne Anmeldung).
// Auch Zielvorschläge und Verbindungen kommen von dort.
const { fahrtAusAntwort } = require('./karte');
const { naheHaltestellen, abfahrtenAusAntwort, zieleAusAntwort, verbindungenAusAntwort, nurLinien, losgehHinweis } = require('./transitous');

const BASIS = 'https://api.transitous.org/api';
const KOPF = { 'User-Agent': 'DinoVerkehr/1.0 (privat, github.com/schroeterdino-jpg/Dino-Verkehr)' };

async function holen(pfad, voll = false) {
  const abbruch = new AbortController();
  const timer = setTimeout(() => abbruch.abort(), 12000);
  try {
    const antwort = await fetch(voll ? pfad : BASIS + pfad, { headers: KOPF, signal: abbruch.signal });
    if (!antwort.ok) throw new Error('Fahrplan-Dienst antwortet mit ' + antwort.status);
    return await antwort.json();
  } finally {
    clearTimeout(timer);
  }
}

// Die nächsten Haltestellen mit Fußweg, nächste zuerst.
async function holeHaltestellen(position) {
  const liste = await holen(`/v1/reverse-geocode?place=${position.lat},${position.lon}&type=STOP`);
  return naheHaltestellen(liste, position);
}

// Abfahrten einer Haltestelle (aus holeHaltestellen), dazu die Zeile für unten auf der Tafel.
// Mit "linien" zeigt die Tafel nur noch Fahrten (Bus und Bahn), die zu einem gewählten Ziel führen.
async function holeAbfahrten(haltestelle, jetzt = new Date(), linien = null) {
  const antwort = await holen(`/v6/stoptimes?center=${haltestelle.lat},${haltestelle.lon}&radius=120&n=40`);
  let abfahrten = abfahrtenAusAntwort(antwort, haltestelle.name, jetzt);
  if (linien) abfahrten = nurLinien(abfahrten, linien);
  const meldung = abfahrten.length ? losgehHinweis(abfahrten, haltestelle.minuten) || `Fussweg ${haltestelle.minuten} Min` : linien ? 'Keine Fahrt dorthin' : 'Keine Abfahrten';
  return { haltestelle: haltestelle.name, abfahrten, meldung, echt: true };
}

// Zielvorschläge zu dem, was getippt oder gesprochen wurde. Gibt Haltestellen mit Namen, Kennung und Ort.
async function sucheZiele(text, position) {
  const t = String(text || '').trim();
  if (t.length < 2) return [];
  const bias = position ? `&place=${position.lat},${position.lon}` : '';
  const liste = await holen(`/v1/geocode?text=${encodeURIComponent(t)}&type=STOP&language=de${bias}`);
  return zieleAusAntwort(liste, position);
}

// Die nächsten Verbindungen vom Standort zum Ziel (ein Eintrag aus sucheZiele).
async function holeVerbindungen(position, ziel) {
  const antwort = await holen(
    `/v6/plan?fromPlace=${position.lat},${position.lon}&toPlace=${encodeURIComponent(ziel.id)}&numItineraries=5&language=de`
  );
  return verbindungenAusAntwort(antwort, ziel.name);
}

// Die ganze Fahrt eines Busses (Strecke, Halte, Zeiten mit Verspätung) für die Karte.
async function holeFahrt(tripId) {
  const antwort = await holen(`/v5/trip?tripId=${encodeURIComponent(tripId)}`);
  return fahrtAusAntwort(antwort);
}

// Server-Teil bei Vercel (HVV Geofox). Die Zugangsdaten stehen nur dort, nie in der App.
const HVV_SERVER = 'https://dino-verkehr-server.vercel.app';

async function holeHvvFahrten(lat, lon) {
  const antwort = await holen(HVV_SERVER + '/api/fahrzeuge?lat=' + lat + '&lon=' + lon + '&radius=2500', true);
  return Array.isArray(antwort.fahrten) ? antwort.fahrten : [];
}

module.exports = { holeHvvFahrten, holeFahrt, holeHaltestellen, holeAbfahrten, sucheZiele, holeVerbindungen };
