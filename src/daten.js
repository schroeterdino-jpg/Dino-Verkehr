// Hier holt die App Abfahrten, Zielvorschläge und Verbindungen. Im Moment kommen sie aus den Beispieldaten.
// Später wird hier die Abfrage an den HVV angeschlossen; die Oberfläche merkt davon nichts.
const { demoAbfahrten, demoZiele, demoVerbindungen } = require('./demo');

async function holeAbfahrten(position, jetzt = new Date()) {
  return demoAbfahrten(jetzt);
}

async function sucheZiele(text) {
  return demoZiele(text);
}

async function holeVerbindungen(position, ziel, jetzt = new Date()) {
  return demoVerbindungen(ziel, jetzt);
}

module.exports = { holeAbfahrten, sucheZiele, holeVerbindungen };
