const test = require('node:test');
const assert = require('node:assert');
const { abfahrtenAusAntwort, losgehHinweis } = require('../src/transitous');
const { baueTafel, minutenText } = require('../src/tafel');
const { merken, festSchalten, lesen, MAX_ZULETZT } = require('../src/gemerkt');

const JETZT = new Date(2026, 11, 21, 5, 0);
const st = (min, extra = {}, place = {}) => ({
  routeShortName: '8521', headsign: 'Schwarzenbek',
  place: { name: 'H', departure: new Date(JETZT.getTime() + min * 60000).toISOString(), ...place }, ...extra,
});

test('Ausfall: ausgefallene Fahrt bleibt in der Liste und ist markiert', () => {
  const l = abfahrtenAusAntwort({ stopTimes: [st(10, {}, { cancelled: true }), st(20)] }, 'H', JETZT);
  assert.strictEqual(l.length, 2);
  assert.strictEqual(l[0].ausfall, true);
  assert.strictEqual(l[1].ausfall, undefined);
  // Ausfall ohne "departure" nutzt die geplante Zeit
  const l2 = abfahrtenAusAntwort({ stopTimes: [{ routeShortName: '1', headsign: 'x', place: { name: 'H', cancelled: true, scheduledDeparture: new Date(JETZT.getTime() + 600000).toISOString() } }] }, 'H', JETZT);
  assert.strictEqual(l2[0].ausfall, true);
  assert.strictEqual(l2[0].minuten, 10);
});

test('Ausfall: Tafel zeigt "Ausfall" statt Minuten und überlappt nicht', () => {
  assert.strictEqual(minutenText({ minuten: 10, ausfall: true }).zahl, 'Ausfall');
  const p = baueTafel([{ linie: '8521', ziel: 'Schwarzenbek', minuten: 10, ausfall: true, uhrzeit: '05:10' }], '');
  assert.ok(p.length > 0);
});

test('Losgeh-Hinweis: nächste erreichbare Fahrt, Ausfälle und zu späte Fahrten zählen nicht', () => {
  const a = [
    { linie: '1', minuten: 3 }, // nicht mehr zu schaffen bei 7 Min Fußweg
    { linie: '2', minuten: 9, ausfall: true },
    { linie: '8521', minuten: 11 },
  ];
  assert.strictEqual(losgehHinweis(a, 7), '8521 in 4 Min los');
  assert.strictEqual(losgehHinweis([{ linie: '8521', minuten: 7 }], 7), 'Jetzt los! 8521');
  assert.strictEqual(losgehHinweis([{ linie: '1', minuten: 3 }], 7), '');
  assert.strictEqual(losgehHinweis([{ linie: '1', minuten: 90 }], 7), '');
  assert.strictEqual(losgehHinweis([{ linie: '1', minuten: 2000, tag: 'Mo' }], 7), '');
  assert.strictEqual(losgehHinweis([], 7), '');
});

test('Gemerkte Ziele: neu, nach oben holen, Stern, Grenze, kaputte Daten', () => {
  let l = [];
  l = merken(l, { name: 'A', id: 'a', ort: 'X' }, 1);
  l = merken(l, { name: 'B', id: 'b' }, 2);
  assert.deepStrictEqual(l.map((z) => z.id), ['b', 'a']);
  l = merken(l, { name: 'A', id: 'a' }, 3); // A wieder nach oben, keine Doppelten
  assert.deepStrictEqual(l.map((z) => z.id), ['a', 'b']);
  l = festSchalten(l, 'b');
  assert.deepStrictEqual(l.map((z) => z.id), ['b', 'a']); // fest steht oben
  l = merken(l, { name: 'B', id: 'b' }, 4);
  assert.strictEqual(l[0].fest, true); // Stern bleibt
  for (let i = 0; i < 10; i++) l = merken(l, { name: 'Z' + i, id: 'z' + i }, 10 + i);
  assert.strictEqual(l.filter((z) => !z.fest).length, MAX_ZULETZT);
  assert.strictEqual(l[0].id, 'b'); // fester Eintrag fällt nie heraus
  assert.deepStrictEqual(lesen('kaputt'), []);
  assert.deepStrictEqual(lesen(null), []);
  assert.deepStrictEqual(lesen(JSON.stringify([{ name: 1 }, { name: 'A', id: 'a', fest: true, zeit: 5 }])).map((z) => z.id), ['a']);
});

test('Ausfall: echte Daten markieren cancelled am Eintrag selbst', () => {
  const l = abfahrtenAusAntwort({ stopTimes: [st(10, { cancelled: true }), st(20)] }, 'H', JETZT);
  assert.strictEqual(l[0].ausfall, true);
  assert.strictEqual(l[1].ausfall, undefined);
});
