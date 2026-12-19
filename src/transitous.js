const { decodePolyline } = require('./karte');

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

const TAGE_KURZ = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

function gleicherTag(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

// Abfahrten einer Haltestelle (alle Steige mit diesem Namen), die noch nicht weg sind, nach Zeit sortiert.
function abfahrtenAusAntwort(antwort, haltestelle, jetzt = new Date()) {
  const liste = [];
  const gesehen = new Map(); // gleiche Fahrt aus zwei Fahrplan-Quellen nur einmal
  for (const s of (antwort && antwort.stopTimes) || []) {
    const p = s.place || {};
    const abfahrtZeit = p.departure || p.scheduledDeparture;
    if (p.name !== haltestelle || !abfahrtZeit) continue;
    const zeit = new Date(abfahrtZeit);
    const minuten = Math.floor((zeit.getTime() - jetzt.getTime()) / 60000);
    if (minuten < 0) continue;
    const eintrag = {
      linie: String(s.routeShortName || s.displayName || '?'),
      ziel: s.headsign || '',
      minuten,
      uhrzeit: zweistellig(zeit.getHours()) + ':' + zweistellig(zeit.getMinutes()),
      live: s.realTime === true,
      zeit: zeit.getTime(),
    };
    if (p.cancelled || s.cancelled) eintrag.ausfall = true;
    if (!gleicherTag(zeit, jetzt)) eintrag.tag = TAGE_KURZ[zeit.getDay()];
    const schluessel = eintrag.linie + '|' + eintrag.ziel + '|' + eintrag.zeit;
    const alt = gesehen.get(schluessel);
    if (alt) {
      if (eintrag.live && !alt.live && !eintrag.ausfall) liste[liste.indexOf(alt)] = eintrag;
      if (eintrag.live && !alt.live && !eintrag.ausfall) gesehen.set(schluessel, eintrag);
      continue;
    }
    gesehen.set(schluessel, eintrag);
    liste.push(eintrag);
  }
  liste.sort((a, b) => a.zeit - b.zeit);
  return liste;
}

// Zielvorschläge aus der Suche: nur Haltestellen in Deutschland, Treffer in der Nähe (80 km) zuerst.
function zieleAusAntwort(liste, position, maximal = 6) {
  const gesehen = new Set();
  const nah = [];
  const fern = [];
  for (const x of liste || []) {
    if (x.type !== 'STOP' || x.country !== 'DE' || !x.name || !x.id) continue;
    const gebiete = x.areas || [];
    const ort = (gebiete.filter((a) => a.adminLevel >= 8).pop() || {}).name || '';
    const schluessel = x.name + '|' + ort;
    if (gesehen.has(schluessel)) continue;
    gesehen.add(schluessel);
    const eintrag = { name: x.name, id: x.id, ort };
    const nahe = position && typeof x.lat === 'number' && meterZwischen(position, x) < 80000;
    (nahe ? nah : fern).push(eintrag);
  }
  return nah.concat(fern).slice(0, maximal);
}

// Hinweis für die Meldungszeile: wann man losgehen muss, um die nächste erreichbare Fahrt zu bekommen.
// fussMin: Minuten zu Fuß bis zur Haltestelle. Gibt '' zurück, wenn es keinen sinnvollen Hinweis gibt.
function losgehHinweis(abfahrten, fussMin) {
  for (const a of abfahrten || []) {
    if (a.ausfall || a.tag) continue;
    if (a.minuten < fussMin) continue; // nicht mehr zu schaffen
    const warten = a.minuten - fussMin;
    if (warten >= 60) return '';
    return warten <= 0 ? 'Jetzt los! ' + a.linie : a.linie + ' in ' + warten + ' Min los';
  }
  return '';
}

function leistungsName(l) {
  return String(l.routeShortName || l.displayName || '?');
}

// Verbindungen aus der Antwort der Reiseplanung: Fußweg, Bus oder Bahn, Umstiege, Ankunft.
function verbindungenAusAntwort(antwort, zielName) {
  const ergebnis = [];
  for (const reise of (antwort && antwort.itineraries) || []) {
    const beine = reise.legs || [];
    const schritte = [];
    const fahrten = [];
    beine.forEach((l, i) => {
      if (l.mode === 'WALK') {
        const minuten = Math.round((l.duration || 0) / 60);
        if (minuten < 1) return;
        const erster = i === 0;
        const letzter = i === beine.length - 1;
        // Wege zwischen zwei Fahrten gehören zum Umsteigen und stehen nicht einzeln da.
        if (!erster && !letzter) return;
        schritte.push({
          art: 'fussweg',
          minuten,
          meter: Math.round(l.distance || 0),
          nach: letzter && !erster ? zielName : (l.to && l.to.name) || '',
          ab: new Date(l.startTime),
          zumZiel: letzter && !erster,
          weg: l.legGeometry && l.legGeometry.points ? decodePolyline(l.legGeometry.points, Number(l.legGeometry.precision) || 6) : [],
        });
        return;
      }
      const fahrt = {
        art: 'bus',
        linie: leistungsName(l),
        richtung: l.headsign || '',
        von: (l.from && l.from.name) || '',
        nach: (l.to && l.to.name) || '',
        ab: new Date((l.from && l.from.departure) || l.startTime),
        an: new Date((l.to && l.to.arrival) || l.endTime),
        live: l.realTime === true,
        tripId: l.tripId || '',
        vonId: (l.from && l.from.stopId) || '',
        vonLat: l.from && l.from.lat,
        vonLon: l.from && l.from.lon,
        nachId: (l.to && l.to.stopId) || '',
        nachLat: l.to && l.to.lat,
        nachLon: l.to && l.to.lon,
      };
      if (fahrten.length > 0) {
        const vorher = fahrten[fahrten.length - 1];
        schritte.push({ art: 'umsteigen', minuten: Math.max(0, Math.round((fahrt.ab - vorher.an) / 60000)) });
      }
      fahrten.push(fahrt);
      schritte.push(fahrt);
    });
    const start = new Date(reise.startTime);
    const ende = new Date(reise.endTime);
    ergebnis.push({
      ziel: zielName,
      schritte,
      ab: fahrten.length ? fahrten[0].ab : start,
      an: ende,
      dauerMin: Math.round((ende - start) / 60000),
      umstiege: Math.max(0, fahrten.length - 1),
      echt: true,
    });
  }
  return ergebnis;
}

// Mit welchen Linien beginnen die Verbindungen? (nur die Linie der ersten Fahrt zählt)
function linienDerVerbindungen(verbindungen) {
  const linien = new Set();
  for (const v of verbindungen || []) {
    const erste = (v.schritte || []).find((x) => x.art === 'bus');
    if (erste) linien.add(erste.linie);
  }
  return [...linien];
}

// Von den Abfahrten nur die Linien behalten, die zum Ziel führen.
function nurLinien(abfahrten, linien) {
  const menge = new Set(linien || []);
  return (abfahrten || []).filter((a) => menge.has(a.linie));
}

module.exports = {
  linienDerVerbindungen,
  nurLinien,
  meterZwischen,
  gehMinuten,
  naheHaltestellen,
  abfahrtenAusAntwort,
  zieleAusAntwort,
  verbindungenAusAntwort,
  losgehHinweis,
};
