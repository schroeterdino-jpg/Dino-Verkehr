// Texte zur Verbindung (reine Logik, ohne Oberfläche).

function zweistellig(n) {
  return String(n).padStart(2, '0');
}

function uhrzeit(zeit) {
  return zweistellig(zeit.getHours()) + ':' + zweistellig(zeit.getMinutes());
}

const TAGE = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

function gleicherTag(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

// "in 8 Min", "jetzt" oder die Uhrzeit (mit Wochentag, wenn es nicht heute ist), wenn es noch länger dauert.
function inMinuten(zeit, jetzt) {
  const m = Math.ceil((zeit - jetzt) / 60000);
  if (m <= 0) return 'jetzt';
  if (m >= 60) return (gleicherTag(zeit, jetzt) ? 'um ' : 'am ' + TAGE[zeit.getDay()] + ' um ') + uhrzeit(zeit) + ' Uhr';
  return 'in ' + m + ' Min';
}

function umstiegText(anzahl) {
  if (anzahl === 0) return 'ohne Umsteigen';
  if (anzahl === 1) return '1 Umstieg';
  return anzahl + ' Umstiege';
}

// Kurzfassung ganz oben: "Ankunft 15:12 Uhr, 22 Min, 1 Umstieg".
function kurzText(v) {
  return 'Ankunft ' + uhrzeit(v.an) + ' Uhr, ' + v.dauerMin + ' Min, ' + umstiegText(v.umstiege);
}

module.exports = { uhrzeit, inMinuten, umstiegText, kurzText };
