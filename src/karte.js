// Rechnen für die Karte: Strecke eines Busses und wo er gerade ist (aus Fahrplan und Verspätung berechnet,
// keine GPS-Position vom Bus). Reine Logik ohne Oberfläche, damit sie sich testen lässt.

function bogen(grad) {
  return (grad * Math.PI) / 180;
}

function abstand(a, b) {
  const R = 6371000;
  const dLat = bogen(b[0] - a[0]);
  const dLon = bogen(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(bogen(a[0])) * Math.cos(bogen(b[0])) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Entschlüsselt eine "Polyline" (so schickt der Dienst die Strecke). Gibt [[Breite, Länge], ...].
function decodePolyline(text, genauigkeit = 6) {
  const faktor = Math.pow(10, genauigkeit);
  const punkte = [];
  let i = 0;
  let lat = 0;
  let lon = 0;
  const zahl = () => {
    let ergebnis = 0;
    let schub = 0;
    let b;
    do {
      b = text.charCodeAt(i++) - 63;
      ergebnis |= (b & 0x1f) << schub;
      schub += 5;
    } while (b >= 0x20 && i < text.length);
    return ergebnis & 1 ? ~(ergebnis >> 1) : ergebnis >> 1;
  };
  while (i < text.length) {
    lat += zahl();
    lon += zahl();
    punkte.push([lat / faktor, lon / faktor]);
  }
  return punkte;
}

function zeitMs(text) {
  return text ? new Date(text).getTime() : null;
}

// Eine ganze Fahrt aus der Antwort "trip": Strecke, Halte mit Zeiten und Weg entlang der Strecke.
function fahrtAusAntwort(antwort) {
  const punkte = [];
  const halte = [];
  for (const bein of (antwort && antwort.legs) || []) {
    const g = bein.legGeometry;
    if (g && g.points) punkte.push(...decodePolyline(g.points, Number(g.precision) || 6));
    const stopps = [bein.from, ...(bein.intermediateStops || []), bein.to].filter(Boolean);
    for (const s of stopps) {
      if (halte.length && s.stopId && halte[halte.length - 1].id === s.stopId) continue;
      const an = zeitMs(s.arrival);
      const ab = zeitMs(s.departure);
      halte.push({ name: s.name, id: s.stopId, lat: s.lat, lon: s.lon, an: an ?? ab, ab: ab ?? an, d: 0 });
    }
  }
  // Weg entlang der Strecke bis zu jedem Punkt, und für jeden Halt die nächste Stelle auf der Strecke (nur vorwärts).
  const kum = [0];
  for (let i = 1; i < punkte.length; i++) kum.push(kum[i - 1] + abstand(punkte[i - 1], punkte[i]));
  let start = 0;
  for (const h of halte) {
    let bester = start;
    let besterAbstand = Infinity;
    for (let i = start; i < punkte.length; i++) {
      const a = abstand(punkte[i], [h.lat, h.lon]);
      if (a < besterAbstand) {
        besterAbstand = a;
        bester = i;
      }
    }
    h.d = punkte.length ? kum[bester] : 0;
    start = bester;
  }
  return { punkte, kum, halte };
}

// Punkt auf der Strecke nach d Metern.
function punktBei(fahrt, d) {
  const { punkte, kum } = fahrt;
  if (!punkte.length) return null;
  if (d <= 0) return punkte[0];
  if (d >= kum[kum.length - 1]) return punkte[punkte.length - 1];
  let i = 1;
  while (i < kum.length - 1 && kum[i] < d) i++;
  const lang = kum[i] - kum[i - 1] || 1;
  const t = (d - kum[i - 1]) / lang;
  return [punkte[i - 1][0] + (punkte[i][0] - punkte[i - 1][0]) * t, punkte[i - 1][1] + (punkte[i][1] - punkte[i - 1][1]) * t];
}

// Wo ist der Bus zur Zeit "jetzt" (in Millisekunden)? "naechster" ist der Halt, an dem er steht oder den er als Nächstes erreicht.
function positionZu(fahrt, jetzt) {
  const h = fahrt.halte;
  if (!h.length) return null;
  const halt = (i, extra) => ({ lat: h[i].lat, lon: h[i].lon, naechster: i, steht: true, ende: false, ...extra });
  if (jetzt <= h[0].ab) return halt(0, {});
  for (let i = 0; i < h.length; i++) {
    if (jetzt <= h[i].ab) return halt(i, {});
    if (i + 1 < h.length && jetzt < h[i + 1].an) {
      const dauer = h[i + 1].an - h[i].ab;
      const t = dauer > 0 ? (jetzt - h[i].ab) / dauer : 1;
      const p = punktBei(fahrt, h[i].d + t * (h[i + 1].d - h[i].d)) || [h[i].lat, h[i].lon];
      return { lat: p[0], lon: p[1], naechster: i + 1, steht: false, ende: false };
    }
  }
  return halt(h.length - 1, { ende: true });
}

// Welcher Halt der Fahrt ist die Haltestelle, an der man einsteigt?
function haltIndex(fahrt, id, lat, lon, name) {
  const h = fahrt.halte;
  let i = h.findIndex((x) => id && x.id === id);
  if (i >= 0) return i;
  let besterAbstand = 150;
  i = -1;
  h.forEach((x, k) => {
    const a = abstand([x.lat, x.lon], [lat, lon]);
    if (a < besterAbstand) {
      besterAbstand = a;
      i = k;
    }
  });
  if (i >= 0) return i;
  return h.findIndex((x) => x.name === name);
}

// Strecke zwischen zwei Halten (für die Linie auf der Karte).
function streckeZwischen(fahrt, vonIndex, bisIndex) {
  const h = fahrt.halte;
  if (vonIndex < 0 || bisIndex < 0 || bisIndex <= vonIndex || !fahrt.punkte.length) return [];
  const von = h[vonIndex].d;
  const bis = h[bisIndex].d;
  const ergebnis = [punktBei(fahrt, von)];
  fahrt.kum.forEach((k, i) => {
    if (k > von && k < bis) ergebnis.push(fahrt.punkte[i]);
  });
  ergebnis.push(punktBei(fahrt, bis));
  return ergebnis;
}

// Satz zur Lage des Busses, in einfachen Worten.
function lageText(position, einstiegIndex) {
  if (!position || einstiegIndex < 0) return '';
  if (position.ende && position.naechster < einstiegIndex) return 'Die Fahrt ist zu Ende.';
  const diff = einstiegIndex - position.naechster;
  if (diff < 0) return 'Der Bus ist schon an deiner Haltestelle vorbei.';
  if (diff === 0) {
    return position.steht ? 'Der Bus steht an deiner Haltestelle.' : 'Der Bus kommt als Nächstes an deine Haltestelle.';
  }
  if (diff === 1) return 'Noch 1 Haltestelle bis zu dir.';
  return 'Noch ' + diff + ' Haltestellen bis zu dir.';
}

module.exports = {
  abstand,
  decodePolyline,
  fahrtAusAntwort,
  punktBei,
  positionZu,
  haltIndex,
  streckeZwischen,
  lageText,
};
