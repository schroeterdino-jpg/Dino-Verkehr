// Aufbau der Tafel: welche Punkte leuchten. Reine Logik, ohne Oberfläche (damit sie sich testen lässt).
const { breite, passend, punkte } = require('./punktschrift');

const SPALTEN = 138;
const ZEILEN = 62;
const PUNKT_ABSTAND = 2.55;
const MAX_ABFAHRTEN = 4;
const ZEILEN_ABSTAND = 12;
const ERSTE_ZEILE = 2;
const MELDUNG_ZEILE = ERSTE_ZEILE + MAX_ABFAHRTEN * ZEILEN_ABSTAND;
const LINIE_SPALTE = 2;
const ZIEL_SPALTE = 23;
const RAND_RECHTS = 136;
const LUECKE = 6;

// Was rechts steht: "2 Min", "jetzt" oder bei langer Wartezeit die Uhrzeit.
function minutenText(abfahrt) {
  const m = abfahrt.minuten;
  if (m <= 0) return { zahl: 'jetzt', einheit: '' };
  if (m >= 60 && abfahrt.uhrzeit) return { zahl: abfahrt.uhrzeit, einheit: '' };
  return { zahl: String(m), einheit: 'Min' };
}

function rechts(text, endSpalte) {
  return endSpalte - breite(text) + 1;
}

// Liefert die leuchtenden Punkte der ganzen Tafel.
function baueTafel(abfahrten, meldung) {
  const alle = [];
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
    const ziel = passend(a.ziel, zahlStart - LUECKE - ZIEL_SPALTE);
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
  punktWeg,
};
