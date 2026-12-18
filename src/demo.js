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
