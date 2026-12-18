// Hier holt die App die Abfahrten. Im Moment kommen sie aus den Beispieldaten.
// Später wird hier die Abfrage an den HVV angeschlossen; die Tafel merkt davon nichts.
const { demoAbfahrten } = require('./demo');

async function holeAbfahrten(position, jetzt = new Date()) {
  return demoAbfahrten(jetzt);
}

module.exports = { holeAbfahrten };
