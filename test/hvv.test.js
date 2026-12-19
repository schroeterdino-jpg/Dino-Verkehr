const test = require('node:test');
const assert = require('node:assert');
const { unterschreiben, kopfzeilen, kasten, anfrage, fahrtenAusAntwort } = require('../server/hvv');

test('Unterschrift ist Base64 von HMAC-SHA1 und hängt vom Passwort ab', () => {
  // bekannter Wert: HMAC-SHA1(key="key", "The quick brown fox jumps over the lazy dog")
  assert.strictEqual(unterschreiben('The quick brown fox jumps over the lazy dog', 'key'), '3nybhbi3iqa8ino29wqQcBydtNk=');
  assert.notStrictEqual(unterschreiben('a', 'x'), unterschreiben('a', 'y'));
});

test('Kopfzeilen enthalten Art, Nutzer und Unterschrift', () => {
  const k = kopfzeilen('{}', 'nutzer', 'geheim');
  assert.strictEqual(k['geofox-auth-type'], 'HmacSHA1');
  assert.strictEqual(k['geofox-auth-user'], 'nutzer');
  assert.strictEqual(k['geofox-auth-signature'], unterschreiben('{}', 'geheim'));
  assert.ok(!JSON.stringify(k).includes('geheim'));
});

test('Kasten liegt um den Ort', () => {
  const b = kasten(53.5, 10.2, 1000);
  assert.ok(b.lowerLeft.y < 53.5 && b.upperRight.y > 53.5);
  assert.ok(b.lowerLeft.x < 10.2 && b.upperRight.x > 10.2);
});

test('Anfrage: nur Busse, Echtzeit, Strecke je nach Wunsch', () => {
  const a = JSON.parse(anfrage({ lat: 53.5, lon: 10.2, vonSek: 1, bisSek: 2 }));
  assert.ok(a.vehicleTypes.includes('REGIONALBUS') && a.vehicleTypes.includes('S_BAHN') && !a.vehicleTypes.includes('BUS'));
  assert.strictEqual(a.boundingBox.lowerLeft.type, 'EPSG_4326');
  assert.strictEqual(a.realtime, true);
  assert.strictEqual(a.withoutCoords, false);
  assert.strictEqual(JSON.parse(anfrage({ lat: 53.5, lon: 10.2, vonSek: 1, bisSek: 2, mitStrecke: false })).withoutCoords, true);
});

test('Antwort wird zu Fahrten mit Abschnitten', () => {
  const f = fahrtenAusAntwort({
    returnCode: 'OK',
    journeys: [{
      journeyID: 'J1', line: { name: '8521', direction: 'Schwarzenbek' }, realtime: true,
      segments: [{ startStationName: 'A', endStationName: 'B', startDateTime: 1, endDateTime: 2, realtimeDelay: 3, track: { track: [10.1, 53.4] } }],
    }],
  });
  assert.strictEqual(f.length, 1);
  assert.strictEqual(f[0].linie, '8521');
  assert.strictEqual(f[0].abschnitte[0].verspaetungMin, 3);
  assert.deepStrictEqual(f[0].abschnitte[0].strecke, [10.1, 53.4]);
  assert.deepStrictEqual(fahrtenAusAntwort({ returnCode: 'ERROR_TEXT' }), []);
  assert.deepStrictEqual(fahrtenAusAntwort(null), []);
});
