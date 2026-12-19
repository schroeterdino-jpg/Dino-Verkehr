// Vergleich mit den HVV-Daten (kommen vom Server-Teil unter server/).
// HVV liefert pro Fahrt Abschnitte von Haltestelle zu Haltestelle: geplante Zeit in Sekunden plus Verspätung in Minuten.

function norm(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/\bbf\.?\b/g, 'bahnhof')
    .replace(/[^a-zäöüß0-9]+/g, ' ')
    .trim();
}

function gleicherName(a, b) {
  const x = norm(a);
  const y = norm(b);
  if (!x || !y) return false;
  return x === y || x.includes(y) || y.includes(x);
}

// Sucht den HVV-Abschnitt zur Fahrt aus der Verbindung: gleiche Linie, gleiche Starthaltestelle,
// Abfahrt (mit Verspätung) am nächsten an der Zeit von Transitous, höchstens 10 Minuten daneben.
// Ergebnis: { geplantMs, echtMs, verspaetungMin, echtzeit } oder null.
function findeAbschnitt(fahrten, { linie, von, abMs }) {
  let beste = null;
  let besterAbstand = 10 * 60000 + 1;
  for (const f of fahrten || []) {
    if (String(f.linie) !== String(linie)) continue;
    for (const a of f.abschnitte || []) {
      if (!gleicherName(a.von, von)) continue;
      const geplantMs = a.ab * 1000;
      const echtMs = geplantMs + (a.verspaetungMin || 0) * 60000;
      const abstand = Math.abs(echtMs - abMs);
      if (abstand < besterAbstand) {
        besterAbstand = abstand;
        beste = { geplantMs, echtMs, verspaetungMin: a.verspaetungMin || 0, echtzeit: !!f.echtzeit };
      }
    }
  }
  return beste;
}

// Text für die Karte: stimmen HVV und Transitous überein?
// uhr: Funktion, die Millisekunden in "HH:MM" umwandelt.
function hvvText(abschnitt, abMs, uhr) {
  if (!abschnitt) return '';
  const diffMin = Math.round(Math.abs(abschnitt.echtMs - abMs) / 60000);
  const zeit = 'HVV: Abfahrt ' + uhr(abschnitt.echtMs) + ' Uhr';
  const verspaetung = abschnitt.verspaetungMin > 0 ? ' (' + abschnitt.verspaetungMin + ' Min später als geplant)' : abschnitt.echtzeit ? ' (pünktlich)' : '';
  if (diffMin <= 1) return zeit + verspaetung + ', passt zur Anzeige.';
  return zeit + verspaetung + '. Achtung: Das weicht um ' + diffMin + ' Min von der Anzeige ab.';
}

module.exports = { norm, gleicherName, findeAbschnitt, hvvText };
