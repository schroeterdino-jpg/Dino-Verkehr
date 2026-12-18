// Hier holt die App Haltestellen, Abfahrten, Zielvorschläge und Verbindungen.
// Haltestellen und Abfahrten kommen echt von Transitous (freier Fahrplan-Dienst, ohne Anmeldung).
// Zielvorschläge und Verbindungen sind noch Beispieldaten (kommen im nächsten Schritt).
const { demoZiele, demoVerbindungen } = require('./demo');
const { naheHaltestellen, abfahrtenAusAntwort } = require('./transitous');

const BASIS = 'https://api.transitous.org/api';
const KOPF = { 'User-Agent': 'DinoVerkehr/1.0 (privat, github.com/schroeterdino-jpg/Dino-Verkehr)' };

async function holen(pfad) {
  const abbruch = new AbortController();
  const timer = setTimeout(() => abbruch.abort(), 12000);
  try {
    const antwort = await fetch(BASIS + pfad, { headers: KOPF, signal: abbruch.signal });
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
async function holeAbfahrten(haltestelle, jetzt = new Date()) {
  const antwort = await holen(`/v6/stoptimes?center=${haltestelle.lat},${haltestelle.lon}&radius=120&n=30`);
  const abfahrten = abfahrtenAusAntwort(antwort, haltestelle.name, jetzt);
  const meldung = abfahrten.length ? `Fussweg ${haltestelle.minuten} Min` : 'Keine Abfahrten';
  return { haltestelle: haltestelle.name, abfahrten, meldung, echt: true };
}

async function sucheZiele(text) {
  return demoZiele(text);
}

async function holeVerbindungen(position, ziel, jetzt = new Date()) {
  return demoVerbindungen(ziel, jetzt);
}

module.exports = { holeHaltestellen, holeAbfahrten, sucheZiele, holeVerbindungen };
