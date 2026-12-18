const test = require('node:test');
const assert = require('node:assert');
const { breite, passend, punkte, GLYPHEN } = require('../src/punktschrift');
const { baueTafel, minutenText, SPALTEN, ZEILEN, ZIEL_SPALTE } = require('../src/tafel');
const { inMinuten, umstiegText, kurzText } = require('../src/verbindung');

test('Jeder Buchstabe hat 5 Punkte Breite und höchstens 9 Zeilen', () => {
  for (const [z, g] of Object.entries(GLYPHEN)) {
    assert.ok(g.zeilen.length + g.oben <= 9, `${z} ist zu hoch`);
    for (const reihe of g.zeilen) assert.strictEqual(reihe.length, 5, `${z} hat eine falsche Breite`);
  }
});

test('Alle Zeichen deutscher Haltestellennamen sind vorhanden', () => {
  const text = 'abcdefghijklmnopqrstuvwxyzäöüABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-.,:/+';
  for (const z of text) assert.ok(GLYPHEN[z], `${z} fehlt`);
});

test('Breite eines Wortes: 6 Punkte je Buchstabe, minus der letzte Abstand', () => {
  assert.strictEqual(breite('Min'), 17);
  assert.strictEqual(breite('Schwarzenbek'), 71);
  assert.strictEqual(breite(''), 0);
});

test('Zu lange Namen werden gekürzt und enden mit Punkt', () => {
  const kurz = passend('Hamburg Hauptbahnhof Süd', 60);
  assert.ok(breite(kurz) <= 60);
  assert.ok(kurz.endsWith('.'));
  assert.strictEqual(passend('Harburg Bf', 60), 'Harburg Bf');
});

test('Ä, Ö, Ü in Großschrift und ß werden ausgeschrieben', () => {
  assert.strictEqual(passend('ÖSTERREICH', 200), 'OeSTERREICH');
  assert.strictEqual(passend('Straße', 200), 'Strasse');
});

test('Minuten: Zahl mit Min, "jetzt" und Uhrzeit bei langer Wartezeit', () => {
  assert.deepStrictEqual(minutenText({ minuten: 2 }), { zahl: '2', einheit: 'Min' });
  assert.deepStrictEqual(minutenText({ minuten: 0 }), { zahl: 'jetzt', einheit: '' });
  assert.deepStrictEqual(minutenText({ minuten: 75, uhrzeit: '15:30' }), { zahl: '15:30', einheit: '' });
});

test('Die Tafel zeichnet nur innerhalb des Rasters', () => {
  const liste = baueTafel(
    [
      { linie: '808', ziel: 'Schwarzenbek', minuten: 26 },
      { linie: '142', ziel: 'Ein sehr sehr langer Haltestellenname', minuten: 120, uhrzeit: '16:40' },
    ],
    'Beispieldaten',
  );
  assert.ok(liste.length > 100);
  for (const [c, r] of liste) {
    assert.ok(c >= 0 && c < SPALTEN && r >= 0 && r < ZEILEN);
  }
});

test('Ziel und Minuten überlappen nie (Abstand mindestens 6 Spalten)', () => {
  const ziele = ['Schwarzenbek', 'Hamburg Hauptbahnhof', 'Bf', 'Harburg Rathaus', 'Ein sehr sehr langer Haltestellenname'];
  for (const ziel of ziele) {
    for (const minuten of [0, 2, 26, 99, 120]) {
      const mit = baueTafel([{ linie: '', ziel, minuten, uhrzeit: '16:40' }], '');
      const ohne = baueTafel([{ linie: '', ziel: '', minuten, uhrzeit: '16:40' }], '');
      const nurMinuten = new Set(ohne.map(([c, r]) => c + ',' + r));
      const nurZiel = mit.filter(([c, r]) => !nurMinuten.has(c + ',' + r));
      const letzteZielSpalte = Math.max(...nurZiel.map(([c]) => c));
      const ersteMinutenSpalte = Math.min(...ohne.map(([c]) => c));
      assert.ok(nurZiel.length > 0);
      assert.ok(ersteMinutenSpalte - letzteZielSpalte > 5, `${ziel} / ${minuten}: zu nah`);
    }
  }
});

test('Texte zur Verbindung', () => {
  const jetzt = new Date(2026, 11, 18, 14, 49, 0);
  assert.strictEqual(inMinuten(new Date(2026, 11, 18, 14, 57, 0), jetzt), 'in 8 Min');
  assert.strictEqual(inMinuten(new Date(2026, 11, 18, 14, 49, 0), jetzt), 'jetzt');
  assert.strictEqual(inMinuten(new Date(2026, 11, 18, 16, 5, 0), jetzt), 'um 16:05 Uhr');
  assert.strictEqual(umstiegText(0), 'ohne Umsteigen');
  assert.strictEqual(umstiegText(2), '2 Umstiege');
  const v = { an: new Date(2026, 11, 18, 15, 12), dauerMin: 22, umstiege: 1 };
  assert.strictEqual(kurzText(v), 'Ankunft 15:12 Uhr, 22 Min, 1 Umstieg');
});
