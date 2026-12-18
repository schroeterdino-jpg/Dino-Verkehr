const test = require('node:test');
const assert = require('node:assert');
const { abstand, decodePolyline, fahrtAusAntwort, punktBei, positionZu, haltIndex, streckeZwischen, lageText } = require('../src/karte');
const { karteHtml } = require('../src/karteHtml');

function kodiere(punkte, genauigkeit = 6) {
  const f = Math.pow(10, genauigkeit);
  let letzteLat = 0;
  let letzteLon = 0;
  let text = '';
  const zahl = (n) => {
    let v = n < 0 ? ~(n << 1) : n << 1;
    let s = '';
    while (v >= 0x20) {
      s += String.fromCharCode((0x20 | (v & 0x1f)) + 63);
      v >>= 5;
    }
    return s + String.fromCharCode(v + 63);
  };
  for (const [lat, lon] of punkte) {
    const a = Math.round(lat * f);
    const b = Math.round(lon * f);
    text += zahl(a - letzteLat) + zahl(b - letzteLon);
    letzteLat = a;
    letzteLon = b;
  }
  return text;
}

test('Polyline: Hin und zurück und ein echtes Stück aus Schwarzenbek', () => {
  const punkte = [
    [53.50367, 10.484076],
    [53.5019, 10.4893],
    [53.512, 10.4896],
  ];
  const zurueck = decodePolyline(kodiere(punkte), 6);
  zurueck.forEach((p, i) => {
    assert.ok(Math.abs(p[0] - punkte[i][0]) < 1e-6 && Math.abs(p[1] - punkte[i][1]) < 1e-6);
  });
  const echt = decodePolyline('akcaeBonf_SjFyLrIuRzAgDb@n@f@b@h@Xl@Ll@@j@Kj@Wh@a@b@m@^w@ZeA', 6);
  assert.ok(echt.length > 10);
  assert.ok(echt[0][0] > 53.4 && echt[0][0] < 53.6 && echt[0][1] > 10.4 && echt[0][1] < 10.6, JSON.stringify(echt[0]));
});

// Gerade Strecke von Westen nach Osten mit drei Halten, je 1000 m auseinander.
const T0 = Date.parse('2026-12-18T17:00:00Z');
const MIN = 60000;
function lon(m) {
  return 10 + m / (111320 * Math.cos((53.5 * Math.PI) / 180));
}
const ANTWORT = {
  legs: [
    {
      legGeometry: { points: kodiere([[53.5, lon(0)], [53.5, lon(1000)], [53.5, lon(2000)]]), precision: '6' },
      from: { name: 'A', stopId: 'a', lat: 53.5, lon: lon(0), departure: new Date(T0).toISOString() },
      intermediateStops: [
        { name: 'B', stopId: 'b', lat: 53.5, lon: lon(1000), arrival: new Date(T0 + 4 * MIN).toISOString(), departure: new Date(T0 + 5 * MIN).toISOString() },
      ],
      to: { name: 'C', stopId: 'c', lat: 53.5, lon: lon(2000), arrival: new Date(T0 + 9 * MIN).toISOString() },
    },
  ],
};

test('Fahrt: Halte, Wege und Entfernungen', () => {
  const f = fahrtAusAntwort(ANTWORT);
  assert.strictEqual(f.halte.length, 3);
  assert.deepStrictEqual(f.halte.map((h) => h.name), ['A', 'B', 'C']);
  assert.ok(Math.abs(f.halte[1].d - 1000) < 5, String(f.halte[1].d));
  assert.ok(Math.abs(f.halte[2].d - 2000) < 5);
  assert.strictEqual(f.halte[0].an, f.halte[0].ab);
  assert.strictEqual(f.halte[2].ab, f.halte[2].an);
  const mitte = punktBei(f, 1500);
  assert.ok(Math.abs(abstand(mitte, [53.5, lon(1500)])) < 5);
});

test('Position des Busses: vor Abfahrt, unterwegs, an der Haltestelle, am Ende', () => {
  const f = fahrtAusAntwort(ANTWORT);
  const vorher = positionZu(f, T0 - 3 * MIN);
  assert.strictEqual(vorher.naechster, 0);
  assert.strictEqual(vorher.steht, true);
  const unterwegs = positionZu(f, T0 + 2 * MIN); // halbe Strecke bis B (Abfahrt 0, Ankunft 4)
  assert.strictEqual(unterwegs.steht, false);
  assert.strictEqual(unterwegs.naechster, 1);
  assert.ok(Math.abs(abstand([unterwegs.lat, unterwegs.lon], [53.5, lon(500)])) < 10);
  const anB = positionZu(f, T0 + 4.5 * MIN);
  assert.strictEqual(anB.steht, true);
  assert.strictEqual(anB.naechster, 1);
  const genauAb = positionZu(f, T0 + 5 * MIN); // genau zur Abfahrt steht der Bus noch an der Haltestelle
  assert.strictEqual(genauAb.steht, true);
  assert.strictEqual(genauAb.naechster, 1);
  const zweite = positionZu(f, T0 + 7 * MIN); // halbe Strecke zwischen B und C
  assert.ok(Math.abs(abstand([zweite.lat, zweite.lon], [53.5, lon(1500)])) < 10);
  const ende = positionZu(f, T0 + 30 * MIN);
  assert.strictEqual(ende.ende, true);
  assert.strictEqual(ende.naechster, 2);
});

test('Einstiegshalt finden, Strecke zeichnen, Lage in Worten', () => {
  const f = fahrtAusAntwort(ANTWORT);
  assert.strictEqual(haltIndex(f, 'b', 0, 0, 'x'), 1);
  assert.strictEqual(haltIndex(f, 'unbekannt', 53.5, lon(1010), 'x'), 1); // über die Lage
  assert.strictEqual(haltIndex(f, '', 0, 0, 'C'), 2); // über den Namen
  const s = streckeZwischen(f, 1, 2);
  assert.ok(s.length >= 2);
  assert.ok(Math.abs(abstand(s[0], [53.5, lon(1000)])) < 5 && Math.abs(abstand(s[s.length - 1], [53.5, lon(2000)])) < 5);
  assert.deepStrictEqual(streckeZwischen(f, 2, 1), []);
  assert.strictEqual(lageText({ naechster: 0, steht: true, ende: false }, 2), 'Noch 2 Haltestellen bis zu dir.');
  assert.strictEqual(lageText({ naechster: 1, steht: false, ende: false }, 2), 'Noch 1 Haltestelle bis zu dir.');
  assert.strictEqual(lageText({ naechster: 2, steht: false, ende: false }, 2), 'Der Bus kommt als Nächstes an deine Haltestelle.');
  assert.strictEqual(lageText({ naechster: 2, steht: true, ende: false }, 2), 'Der Bus steht an deiner Haltestelle.');
  assert.strictEqual(lageText({ naechster: 3, steht: true, ende: false }, 2), 'Der Bus ist schon an deiner Haltestelle vorbei.');
  assert.strictEqual(lageText(null, 1), '');
});

test('Kartenseite enthält Leaflet, OpenStreetMap und die Meldung bei Fehlern', () => {
  const h = karteHtml();
  assert.ok(h.includes('leaflet.js') && h.includes('tile.openstreetmap.org') && h.includes('OpenStreetMap'));
  assert.ok(h.includes('function aktualisieren'));
  assert.ok(h.includes('Die Karte konnte nicht geladen werden'));
});
