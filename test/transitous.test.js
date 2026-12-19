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

test('Abfahrten: nur diese Haltestelle, nichts Vergangenes, Ausfälle markiert, nach Zeit', () => {
  const l = abfahrtenAusAntwort(ANTWORT, 'Bf. Schwarzenbek', JETZT);
  assert.deepStrictEqual(l.map((a) => a.linie), ['8524', '8870', '8810']);
  assert.deepStrictEqual(l.map((a) => a.minuten), [8, 10, 15]);
  assert.strictEqual(l[1].ausfall, true);
  assert.strictEqual(l[0].ausfall, undefined);
  assert.strictEqual(l[2].live, true);
  assert.strictEqual(l[0].live, false);
  assert.deepStrictEqual(abfahrtenAusAntwort({}, 'x', JETZT), []);
});

test('vierstellige Linie und Ziel stoßen auf der Tafel nicht zusammen', () => {
  const l = abfahrtenAusAntwort(ANTWORT, 'Bf. Schwarzenbek', JETZT);
  const punkte = baueTafel(l, 'Fussweg 3 Min');
  assert.ok(punkte.every(([c]) => c >= 0 && c < SPALTEN));
  // zwischen Linie (Ende Spalte 24) und Ziel (ab Spalte 27) bleibt in der ersten Zeile eine Lücke
  const zeile = punkte.filter(([, r]) => r >= 2 && r <= 8).map(([c]) => c);
  assert.ok(!zeile.some((c) => c > 23 && c < 27));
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

const { zieleAusAntwort, verbindungenAusAntwort } = require('../src/transitous');
const { kurzText } = require('../src/verbindung');

test('Zielvorschläge: nur Haltestellen in Deutschland, Nähe zuerst, keine Doppelten', () => {
  const stop = (name, id, lat, lon, land, ort) => ({ type: 'STOP', name, id, lat, lon, country: land, areas: [{ name: ort, adminLevel: 8 }] });
  const liste = [
    stop('Schwarzenburg, Bahnhof', 'ch1', 46.8, 7.3, 'CH', 'Schwarzenburg'),
    stop('Schwarzenberg (Erzg), Bahnhof', 'de1', 50.5, 12.7, 'DE', 'Schwarzenberg'),
    stop('Bf. Schwarzenbek', 'de2', 53.5037, 10.484, 'DE', 'Schwarzenbek'),
    stop('Bf. Schwarzenbek', 'de3', 53.5037, 10.484, 'DE', 'Schwarzenbek'),
    { type: 'ADDRESS', name: 'Am Bahnhof', id: '', country: 'DE' },
  ];
  const z = zieleAusAntwort(liste, POS);
  assert.deepStrictEqual(z.map((x) => x.id), ['de2', 'de1']);
  assert.strictEqual(z[0].ort, 'Schwarzenbek');
  assert.deepStrictEqual(zieleAusAntwort(null, POS), []);
});

function bein(mode, von, nach, ab, an, extra = {}) {
  return {
    mode,
    from: { name: von, departure: ab },
    to: { name: nach, arrival: an },
    startTime: ab,
    endTime: an,
    duration: (new Date(an) - new Date(ab)) / 1000,
    ...extra,
  };
}

const REISE = {
  itineraries: [
    {
      startTime: '2026-12-18T16:11:00Z',
      endTime: '2026-12-18T17:04:00Z',
      legs: [
        bein('WALK', 'START', 'Schwarzenbek', '2026-12-18T16:11:00Z', '2026-12-18T16:16:00Z', { distance: 295 }),
        bein('REGIONAL_RAIL', 'Schwarzenbek', 'Hamburg Hbf', '2026-12-18T16:16:00Z', '2026-12-18T16:38:00Z', {
          routeShortName: 'RE1',
          headsign: 'Hamburg Hbf',
          realTime: true,
        }),
        bein('WALK', 'Hamburg Hbf', 'Hamburg Hbf', '2026-12-18T16:38:00Z', '2026-12-18T16:43:00Z', { distance: 191 }),
        bein('SUBURBAN', 'Hamburg Hbf', 'Harburg', '2026-12-18T16:46:00Z', '2026-12-18T17:01:00Z', {
          routeShortName: 'S3',
          headsign: 'Neugraben',
        }),
        bein('WALK', 'Harburg', 'Hamburg-Harburg', '2026-12-18T17:01:00Z', '2026-12-18T17:04:00Z', { distance: 175 }),
      ],
    },
  ],
};

test('Verbindung: Fußweg, Fahrt, Umsteigen mit Zeit, Fußweg zum Ziel', () => {
  const [v] = verbindungenAusAntwort(REISE, 'Hamburg-Harburg');
  assert.deepStrictEqual(v.schritte.map((s) => s.art), ['fussweg', 'bus', 'umsteigen', 'bus', 'fussweg']);
  assert.strictEqual(v.schritte[0].minuten, 5);
  assert.strictEqual(v.schritte[0].nach, 'Schwarzenbek');
  assert.strictEqual(v.schritte[1].linie, 'RE1');
  assert.strictEqual(v.schritte[1].live, true);
  assert.strictEqual(v.schritte[2].minuten, 8);
  assert.strictEqual(v.schritte[4].zumZiel, true);
  assert.strictEqual(v.schritte[4].nach, 'Hamburg-Harburg');
  assert.strictEqual(v.umstiege, 1);
  assert.strictEqual(v.dauerMin, 53);
  assert.strictEqual(v.ab.getTime(), new Date('2026-12-18T16:16:00Z').getTime());
  assert.ok(kurzText(v).includes('53 Min') && kurzText(v).includes('1 Umstieg'));
});

test('Verbindung: nur zu Fuß und leere Antwort', () => {
  const nurGehen = {
    itineraries: [
      {
        startTime: '2026-12-18T16:11:00Z',
        endTime: '2026-12-18T16:16:00Z',
        legs: [bein('WALK', 'START', 'Ziel', '2026-12-18T16:11:00Z', '2026-12-18T16:16:00Z', { distance: 300 })],
      },
    ],
  };
  const [v] = verbindungenAusAntwort(nurGehen, 'Ziel');
  assert.strictEqual(v.umstiege, 0);
  assert.strictEqual(v.dauerMin, 5);
  assert.deepStrictEqual(verbindungenAusAntwort({}, 'x'), []);
});

const { linienDerVerbindungen, nurLinien } = require('../src/transitous');

test('Tafel nur mit Bussen zum Ziel: Linie der ersten Fahrt, 8522 fällt weg', () => {
  const fahrt = (linie) => ({ art: 'bus', linie });
  const v = (...s) => ({ schritte: s });
  const linien = linienDerVerbindungen([
    v({ art: 'fussweg' }, fahrt('8521')),
    v(fahrt('8810'), { art: 'umsteigen' }, fahrt('S3')),
    v(fahrt('8521')),
    v({ art: 'fussweg' }),
  ]);
  assert.deepStrictEqual(linien, ['8521', '8810']);
  const tafel = [
    { linie: '8522', minuten: 19 },
    { linie: '8521', minuten: 23 },
    { linie: '8524', minuten: 51 },
    { linie: '8810', minuten: 60 },
  ];
  assert.deepStrictEqual(nurLinien(tafel, linien).map((a) => a.linie), ['8521', '8810']);
  assert.deepStrictEqual(nurLinien(tafel, []), []);
  assert.deepStrictEqual(nurLinien(null, linien), []);
});

test('Schwarzenbek passt ganz auf die Tafel und das c ist nicht wie ein o', () => {
  const { breite, GLYPHEN } = require('../src/punktschrift');
  const { zielKurz } = require('../src/tafel');
  const ende = (m) => baueTafel([{ linie: '8524', ziel: 'Bf. Schwarzenbek', minuten: m, uhrzeit: '17:59' }], '');
  for (const m of [6, 35, 59]) {
    const punkte = ende(m);
    // Das Ziel endet mit "k", nicht mit einem Punkt: es gibt keinen einzelnen Punkt am Zeilenende vor den Minuten.
    const nurZiel = punkte.filter(([c, r]) => r >= 2 && r <= 8 && c >= 27 && c < 100);
    assert.ok(Math.max(...nurZiel.map(([c]) => c)) >= 90, 'Ziel zu kurz');
  }
  assert.ok(breite(zielKurz('Bf. Schwarzenbek')) <= 71);
  // Jeder Punkt von "Schwarzenbek" ist wirklich auf der Tafel, bei allen Minutenzahlen.
  const { punkte: punkteVon } = require('../src/punktschrift');
  const soll = punkteVon('Schwarzenbek', 27, 2).map((p) => p.join(','));
  for (const m of [0, 6, 35, 59, 90]) {
    const t = new Set(ende(m).map((p) => p.join(',')));
    assert.deepStrictEqual(soll.filter((x) => !t.has(x)), [], 'Punkte fehlen bei ' + m + ' Min');
  }
  const rechtsOffen = (g) => g.zeilen.filter((z) => z[4] === '#').length;
  assert.ok(rechtsOffen(GLYPHEN.o) - rechtsOffen(GLYPHEN.c) >= 3, 'c muss rechts deutlich offen sein');
});

test('Gleiche Fahrt aus zwei Fahrplan-Quellen erscheint nur einmal, Fahrt an anderem Tag bekommt den Wochentag', () => {
  const jetzt = new Date(2026, 11, 19, 5, 17); // Samstag, 19.12.2026, 05:17 Ortszeit
  const montag = new Date(2026, 11, 21, 5, 39);
  const st = (zeit, extra = {}) => ({
    routeShortName: '530', headsign: 'Gallin (b Zarrentin)',
    place: { name: 'Haltestelle', departure: zeit.toISOString(), ...extra }, realTime: false,
  });
  const l = abfahrtenAusAntwort({ stopTimes: [st(montag), { ...st(montag), realTime: true }, st(new Date(2026, 11, 19, 5, 40))] }, 'Haltestelle', jetzt);
  assert.strictEqual(l.length, 2);
  assert.strictEqual(l[0].tag, undefined); // heute
  assert.strictEqual(l[1].tag, 'Mo');
  assert.strictEqual(l[1].live, true); // die Fassung mit Echtzeit bleibt
});
