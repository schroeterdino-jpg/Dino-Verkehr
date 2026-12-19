const test = require('node:test');
const assert = require('node:assert');
const { gleicherName, findeAbschnitt, hvvText } = require('../src/hvv');

const fahrten = [
  { linie: '8521', echtzeit: true, abschnitte: [{ von: 'Heuweg', nach: 'Bahnhof', ab: 1000000, an: 1000300, verspaetungMin: 2 }] },
  { linie: '8521', echtzeit: true, abschnitte: [{ von: 'Heuweg', nach: 'Bahnhof', ab: 1003600, an: 1003900, verspaetungMin: 0 }] },
  { linie: '8522', echtzeit: true, abschnitte: [{ von: 'Heuweg', nach: 'Bahnhof', ab: 1000060, an: 1000360, verspaetungMin: 0 }] },
];

test('Namen werden locker verglichen', () => {
  assert.ok(gleicherName('Schwarzenbek, Heuweg', 'Heuweg'));
  assert.ok(gleicherName('S Bergedorf', 'Bergedorf'));
  assert.ok(!gleicherName('Heuweg', 'Marktplatz'));
  assert.ok(!gleicherName('', 'Heuweg'));
});

test('richtige Fahrt wird über Linie, Haltestelle und Zeit gefunden', () => {
  const abMs = (1000000 + 120) * 1000; // Transitous: mit 2 Min Verspätung
  const a = findeAbschnitt(fahrten, { linie: '8521', von: 'Heuweg', abMs });
  assert.strictEqual(a.verspaetungMin, 2);
  assert.strictEqual(a.echtMs, abMs);
  // spätere Fahrt derselben Linie wird nicht verwechselt
  const b = findeAbschnitt(fahrten, { linie: '8521', von: 'Heuweg', abMs: (1003600) * 1000 });
  assert.strictEqual(b.verspaetungMin, 0);
});

test('keine Fahrt gefunden, wenn Linie oder Zeit nicht passen', () => {
  assert.strictEqual(findeAbschnitt(fahrten, { linie: '9999', von: 'Heuweg', abMs: 1000000000 }), null);
  assert.strictEqual(findeAbschnitt(fahrten, { linie: '8521', von: 'Heuweg', abMs: (1000000 + 7200) * 1000 }), null);
  assert.strictEqual(findeAbschnitt([], { linie: '8521', von: 'Heuweg', abMs: 0 }), null);
  assert.strictEqual(findeAbschnitt(null, { linie: '8521', von: 'Heuweg', abMs: 0 }), null);
});

test('Text: passt oder weicht ab', () => {
  const uhr = () => '12:00';
  const ab = { echtMs: 1000000, verspaetungMin: 0, echtzeit: true };
  assert.ok(hvvText(ab, 1000000, uhr).includes('passt zur Anzeige'));
  assert.ok(hvvText(ab, 1000000 + 5 * 60000, uhr).includes('weicht um 5 Min'));
  assert.ok(hvvText({ ...ab, verspaetungMin: 3 }, 1000000, uhr).includes('3 Min später'));
  assert.strictEqual(hvvText(null, 0, uhr), '');
});
