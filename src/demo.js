// Beispieldaten, bis die echten Abfahrten vom HVV angebunden sind.
// Die Linien fahren in festen Abständen, damit die Minuten auf der Tafel richtig herunterzählen.

const HALTESTELLEN = [
  {
    name: 'Hamburg-Heimfeld',
    linien: [
      { linie: '808', ziel: 'Schwarzenbek', takt: 20, versatz: 3 },
      { linie: '142', ziel: 'Harburg Bf', takt: 10, versatz: 7 },
      { linie: '244', ziel: 'Sand', takt: 15, versatz: 1 },
    ],
  },
];

function zweistellig(n) {
  return String(n).padStart(2, '0');
}

function uhrzeitText(zeit) {
  return zweistellig(zeit.getHours()) + ':' + zweistellig(zeit.getMinutes());
}

// Die nächsten Abfahrten ab "jetzt", nach Minuten sortiert.
function demoAbfahrten(jetzt = new Date()) {
  const station = HALTESTELLEN[0];
  const minuteDerStunde = jetzt.getMinutes() + jetzt.getSeconds() / 60;
  const liste = [];
  for (const l of station.linien) {
    let warte = (((l.versatz - minuteDerStunde) % l.takt) + l.takt) % l.takt;
    for (let k = 0; k < 3; k++) {
      const minuten = Math.floor(warte + k * l.takt);
      const zeit = new Date(jetzt.getTime() + (warte + k * l.takt) * 60000);
      liste.push({ linie: l.linie, ziel: l.ziel, minuten, uhrzeit: uhrzeitText(zeit) });
    }
  }
  liste.sort((a, b) => a.minuten - b.minuten);
  return { haltestelle: station.name, abfahrten: liste.slice(0, 4), meldung: 'Beispieldaten', echt: false };
}

module.exports = { demoAbfahrten, HALTESTELLEN };

// ---- Verbindungen (Beispieldaten) ----
const ZIELE = ['Harburg Bf', 'Harburg Rathaus', 'Hamburg Hbf', 'Schwarzenbek', 'Sand'];
const START = 'Hamburg-Heimfeld';
const MINUTE = 60000;

// Nächste Abfahrt einer Linie, die im festen Takt fährt (frühestens ab "ab").
function naechsteAbfahrt(ab, takt, versatz) {
  const m = ab.getMinutes() + ab.getSeconds() / 60;
  const warte = (((versatz - m) % takt) + takt) % takt;
  const zeit = new Date(ab.getTime() + warte * MINUTE);
  zeit.setSeconds(0, 0);
  return zeit < ab ? new Date(zeit.getTime() + takt * MINUTE) : zeit;
}

const WEGE = {
  'Harburg Bf': [{ linie: '142', richtung: 'Harburg Bf', nach: 'Harburg Bf', takt: 10, versatz: 7, dauer: 6 }],
  'Harburg Rathaus': [{ linie: '142', richtung: 'Harburg Bf', nach: 'Harburg Rathaus', takt: 10, versatz: 7, dauer: 4 }],
  Schwarzenbek: [{ linie: '808', richtung: 'Schwarzenbek', nach: 'Schwarzenbek', takt: 20, versatz: 3, dauer: 38 }],
  Sand: [{ linie: '244', richtung: 'Sand', nach: 'Sand', takt: 15, versatz: 1, dauer: 9 }],
  'Hamburg Hbf': [
    { linie: '142', richtung: 'Harburg Bf', nach: 'Harburg Bf', takt: 10, versatz: 7, dauer: 6 },
    { linie: 'S3', richtung: 'Hamburg Hbf', nach: 'Hamburg Hbf', takt: 10, versatz: 2, dauer: 14, umsteigen: 4 },
  ],
};

function demoZiele(text) {
  const t = String(text || '').trim().toLowerCase();
  if (!t) return [];
  return ZIELE.filter((z) => z.toLowerCase().includes(t));
}

// Die nächsten drei Verbindungen von hier zum Ziel.
function demoVerbindungen(ziel, jetzt = new Date()) {
  const weg = WEGE[ziel];
  if (!weg) return [];
  const ergebnis = [];
  let suchab = jetzt;
  for (let k = 0; k < 3; k++) {
    const schritte = [];
    let uhr = suchab;
    let vonName = START;
    weg.forEach((etappe, i) => {
      const angekommen = uhr;
      if (i > 0) uhr = new Date(uhr.getTime() + (etappe.umsteigen - 1) * MINUTE);
      const ab = naechsteAbfahrt(uhr, etappe.takt, etappe.versatz);
      const an = new Date(ab.getTime() + etappe.dauer * MINUTE);
      if (i > 0) schritte.push({ art: 'umsteigen', minuten: Math.round((ab - angekommen) / MINUTE) });
      schritte.push({ art: 'bus', linie: etappe.linie, richtung: etappe.richtung, von: vonName, nach: etappe.nach, ab, an });
      vonName = etappe.nach;
      uhr = an;
    });
    const busse = schritte.filter((s) => s.art === 'bus');
    const ab = busse[0].ab;
    const an = busse[busse.length - 1].an;
    ergebnis.push({
      ziel,
      schritte,
      ab,
      an,
      dauerMin: Math.round((an - ab) / MINUTE),
      umstiege: busse.length - 1,
      echt: false,
    });
    suchab = new Date(busse[0].ab.getTime() + MINUTE);
  }
  return ergebnis;
}

module.exports.demoZiele = demoZiele;
module.exports.demoVerbindungen = demoVerbindungen;
module.exports.naechsteAbfahrt = naechsteAbfahrt;
