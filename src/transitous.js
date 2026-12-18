// Aufbereitung der Antworten von Transitous (freier Fahrplan-Dienst). Reine Logik ohne Netz, damit sie sich testen lässt.

function bogen(grad) {
  return (grad * Math.PI) / 180;
}

// Luftlinie in Metern.
function meterZwischen(a, b) {
  const R = 6371000;
  const dLat = bogen(b.lat - a.lat);
  const dLon = bogen(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(bogen(a.lat)) * Math.cos(bogen(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Fußweg in Minuten: Luftlinie plus Umweg, mit 4,5 km/h.
function gehMinuten(meter) {
  return Math.max(1, Math.round((meter * 1.3) / 75));
}

// Die nächsten Haltestellen (jede mit anderem Namen nur einmal), nächste zuerst.
function naheHaltestellen(liste, position, maximal = 5) {
  const nachName = new Map();
  for (const h of liste || []) {
    if (typeof h.lat !== 'number' || typeof h.lon !== 'number' || !h.name) continue;
    const meter = Math.round(meterZwischen(position, h));
    const alt = nachName.get(h.name);
    if (!alt || meter < alt.meter) {
      nachName.set(h.name, { name: h.name, id: h.id, lat: h.lat, lon: h.lon, meter, minuten: gehMinuten(meter) });
    }
  }
  return [...nachName.values()].sort((a, b) => a.meter - b.meter).slice(0, maximal);
}

function zweistellig(n) {
  return String(n).padStart(2, '0');
}

// Abfahrten einer Haltestelle (alle Steige mit diesem Namen), die noch nicht weg sind, nach Zeit sortiert.
function abfahrtenAusAntwort(antwort, haltestelle, jetzt = new Date()) {
  const liste = [];
  for (const s of (antwort && antwort.stopTimes) || []) {
    const p = s.place || {};
    if (p.name !== haltestelle || p.cancelled || !p.departure) continue;
    const zeit = new Date(p.departure);
    const minuten = Math.floor((zeit.getTime() - jetzt.getTime()) / 60000);
    if (minuten < 0) continue;
    liste.push({
      linie: String(s.routeShortName || s.displayName || '?'),
      ziel: s.headsign || '',
      minuten,
      uhrzeit: zweistellig(zeit.getHours()) + ':' + zweistellig(zeit.getMinutes()),
      live: s.realTime === true,
      zeit: zeit.getTime(),
    });
  }
  liste.sort((a, b) => a.zeit - b.zeit);
  return liste;
}

module.exports = { meterZwischen, gehMinuten, naheHaltestellen, abfahrtenAusAntwort };
