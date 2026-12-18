const test = require('node:test');
const assert = require('node:assert');
const { meterZwischen, gehMinuten, naheHaltestellen, abfahrtenAusAntwort } = require('../src/transitous');
const { baueTafel, SPALTEN } = require('../src/tafel');

const POS = { lat: 53.503, lon: 10.483 };
const STOPS = [
  { name: 'Schwarzenbek, Schmiedestraße', id: 'a', lat: 53.501926, lon: 10.481381 },
  { name: 'Bf. Schwarzenbek', id: 'b', lat: 53.50367, lon: 10.484076 },
  { name: 'Bf. Schwarzenbek', id: 'c', lat: 53.5043, lon: 10.4843 },
  { name: 'Ohne Ort', id: 'd' },
];

test('Luftlinie und Fußweg', () => {
  assert.ok(Math.abs(meterZwischen(POS, POS)) < 0.01);
  const m = meterZwischen({ lat: 53.5, lon: 10.4 }, { lat: 53.51, lon: 10.4 });
  assert.ok(m > 1100 && m < 1120, String(m));
  assert.strictEqual(gehMinuten(0), 1);
  assert.strictEqual(gehMinuten(300), 5);
});

test('nahe Haltestellen: nächste zuerst, Namen nur einmal, ohne Ort ignoriert', () => {
  const l = naheHaltestellen(STOPS, POS);
  assert.deepStrictEqual(l.map((h) => h.name), ['Bf. Schwarzenbek', 'Schwarzenbek, Schmiedestraße']);
  assert.strictEqual(l[0].id, 'b');
  assert.ok(l[0].meter < l[1].meter && l[0].minuten >= 1);
  assert.deepStrictEqual(naheHaltestellen(null, POS), []);
});

const JETZT = new Date('2026-12-18T14:40:00Z');
function st(name, linie, ziel, abfahrt, extra = {}) {
  return { place: { name, departure: abfahrt, ...(extra.place || {}) }, routeShortName: linie, headsign: ziel, realTime: extra.realTime };
}
const ANTWORT = {
  stopTimes: [
    st('Bf. Schwarzenbek', '8810', 'Bf. Bergedorf', '2026-12-18T14:55:00Z', { realTime: true }),
    st('Bf. Schwarzenbek', '8524', 'Bf. Schwarzenbek', '2026-12-18T14:48:00Z', { realTime: false }),
    st('Anderer Halt', '8000', 'Irgendwo', '2026-12-18T14:45:00Z'),
    st('Bf. Schwarzenbek', '8522', 'Weg', '2026-12-18T14:39:00Z'),
    st('Bf. Schwarzenbek', '8870', 'Ausfall', '2026-12-18T14:50:00Z', { place: { cancelled: true } }),
  ],
};

test('Abfahrten: nur diese Haltestelle, nichts Vergangenes, nichts Ausgefallenes, nach Zeit', () => {
  const l = abfahrtenAusAntwort(ANTWORT, 'Bf. Schwarzenbek', JETZT);
  assert.deepStrictEqual(l.map((a) => a.linie), ['8524', '8810']);
  assert.deepStrictEqual(l.map((a) => a.minuten), [8, 15]);
  assert.strictEqual(l[1].live, true);
  assert.strictEqual(l[0].live, false);
  assert.deepStrictEqual(abfahrtenAusAntwort({}, 'x', JETZT), []);
});

test('vierstellige Linie und Ziel stoßen auf der Tafel nicht zusammen', () => {
  const l = abfahrtenAusAntwort(ANTWORT, 'Bf. Schwarzenbek', JETZT);
  const punkte = baueTafel(l, 'Fussweg 3 Min');
  assert.ok(punkte.every(([c]) => c >= 0 && c < SPALTEN));
  // zwischen Linie (Ende Spalte 24) und Ziel (ab Spalte 28) bleibt in der ersten Zeile eine Lücke
  const zeile = punkte.filter(([, r]) => r >= 2 && r <= 8).map(([c]) => c);
  assert.ok(!zeile.some((c) => c > 24 && c < 28));
});

test('Ziele: gleiche Schnittstelle in allen Zeilen, Schwarzenbek passt ganz', () => {
  const { zielKurz } = require('../src/tafel');
  assert.strictEqual(zielKurz('Bf. Schwarzenbek'), 'Schwarzenbek');
  assert.strictEqual(zielKurz('Hamburg Hauptbahnhof'), 'Hamburg Hbf');
  assert.strictEqual(zielKurz('Geesthacht, ZOB'), 'Geesthacht, ZOB');
  const mk = (m, z) => ({ linie: '8524', ziel: z, minuten: m, uhrzeit: '17:59' });
  const lang = 'Wahnsinnslangerzielname';
  const ende = (m) => {
    const p = baueTafel([mk(m, lang)], '');
    return Math.max(...p.filter(([c]) => c < 100).map(([c]) => c));
  };
  assert.strictEqual(ende(6), ende(35));
  assert.strictEqual(ende(6), ende(90));
  const voll = baueTafel([mk(35, 'Bf. Schwarzenbek')], '');
  // "Schwarzenbek" endet mit k, nicht mit Punkt: letzte Spalte vor den Minuten bleibt Teil des Buchstabens
  assert.ok(voll.some(([c]) => c >= 90 && c <= 98));
});
