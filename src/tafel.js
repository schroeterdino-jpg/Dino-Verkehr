// Aufbau der Tafel: welche Punkte leuchten. Reine Logik, ohne Oberfläche (damit sie sich testen lässt).
const { breite, passend, punkte } = require('./punktschrift');

const SPALTEN = 138;
const ZEILEN = 62;
const PUNKT_ABSTAND = 2.55;
const MAX_ABFAHRTEN = 4;
const ZEILEN_ABSTAND = 12;
const ERSTE_ZEILE = 2;
const MELDUNG_ZEILE = ERSTE_ZEILE + MAX_ABFAHRTEN * ZEILEN_ABSTAND;
const LINIE_SPALTE = 1;
const ZIEL_SPALTE = 27;
const RAND_RECHTS = 136;
const LUECKE = 6;

// Zielnamen kürzen, ohne dass etwas Wichtiges fehlt ("Bf. Schwarzenbek" -> "Schwarzenbek").
function zielKurz(name) {
  return String(name || '')
    .replace(/^(Bf\.|Bahnhof)\s+/, '')
    .replace(/Hauptbahnhof/g, 'Hbf')
    .replace(/\s*\(Bahnhof\)$/, '')
    .trim();
}

// Was rechts steht: "2 Min", "jetzt" oder bei langer Wartezeit die Uhrzeit.
function minutenText(abfahrt) {
  const m = abfahrt.minuten;
  if (abfahrt.ausfall) return { zahl: 'Ausfall', einheit: '' };
  if (m <= 0) return { zahl: 'jetzt', einheit: '' };
  if (m >= 60 && abfahrt.uhrzeit) return { zahl: (abfahrt.tag ? abfahrt.tag + ' ' : '') + abfahrt.uhrzeit, einheit: '' };
  return { zahl: String(m), einheit: 'Min' };
}

function rechts(text, endSpalte) {
  return endSpalte - breite(text) + 1;
}

// Liefert die leuchtenden Punkte der ganzen Tafel.
function baueTafel(abfahrten, meldung) {
  const alle = [];
  // Alle Zeilen hören beim Ziel an derselben Stelle auf (Platz für die breiteste Minutenzahl "59 Min"),
  // damit gekürzte Namen gleichmäßig aussehen.
  let festesZielEnde = rechts('59', rechts('Min', RAND_RECHTS) - LUECKE) - LUECKE - 1;
  // Steht bei einer Fahrt ein Wochentag vor der Uhrzeit ("Mo 05:39"), enden alle Ziele etwas früher, damit nichts zusammenstößt.
  for (const a of (abfahrten || []).slice(0, MAX_ABFAHRTEN)) {
    const { zahl, einheit } = minutenText(a);
    if (!einheit) festesZielEnde = Math.min(festesZielEnde, rechts(zahl, RAND_RECHTS) - LUECKE - 1);
  }
  (abfahrten || []).slice(0, MAX_ABFAHRTEN).forEach((a, i) => {
    const zeile = ERSTE_ZEILE + i * ZEILEN_ABSTAND;
    const { zahl, einheit } = minutenText(a);
    let zahlEnde = RAND_RECHTS;
    if (einheit) {
      alle.push(...punkte(einheit, rechts(einheit, RAND_RECHTS), zeile));
      zahlEnde = rechts(einheit, RAND_RECHTS) - LUECKE;
    }
    const zahlStart = rechts(zahl, zahlEnde);
    alle.push(...punkte(zahl, zahlStart, zeile));
    alle.push(...punkte(String(a.linie), LINIE_SPALTE, zeile));
    const ziel = passend(zielKurz(a.ziel), festesZielEnde - ZIEL_SPALTE + 1);
    alle.push(...punkte(ziel, ZIEL_SPALTE, zeile));
  });
  if (meldung) {
    alle.push(...punkte(passend(meldung, SPALTEN - 8), 4, MELDUNG_ZEILE));
  }
  return alle.filter(([c, r]) => c >= 0 && c < SPALTEN && r >= 0 && r < ZEILEN);
}

// Alle Punkte als ein einziger Zeichenweg (Kreise), damit die Oberfläche nur ein Element zeichnen muss.
function punktWeg(liste, radius) {
  const p = PUNKT_ABSTAND;
  return liste
    .map(([c, r]) => {
      const x = (c * p + p / 2 - radius).toFixed(2);
      const y = (r * p + p / 2).toFixed(2);
      const d = (radius * 2).toFixed(2);
      return `M${x} ${y}a${radius} ${radius} 0 1 0 ${d} 0a${radius} ${radius} 0 1 0 -${d} 0`;
    })
    .join('');
}

module.exports = {
  SPALTEN,
  ZEILEN,
  PUNKT_ABSTAND,
  MAX_ABFAHRTEN,
  ZIEL_SPALTE,
  baueTafel,
  minutenText,
  zielKurz,
  punktWeg,
};
