// Die Webseite, die in der Karte läuft (Leaflet mit Kartenbildern von OpenStreetMap).
// Die App schickt die Daten per aktualisieren({...}): ich, halt, weg, strecke, bus.
const LEAFLET = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/';

function karteHtml() {
  return `<!doctype html>
<html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<link rel="stylesheet" href="${LEAFLET}leaflet.css">
<style>
html,body,#k{height:100%;margin:0;background:#1c1f24}
.ich{width:18px;height:18px;border-radius:50%;background:#2f80ed;border:3px solid #fff;box-shadow:0 0 0 2px #2f80ed55}
.halt{width:16px;height:16px;border-radius:50%;background:#fff;border:5px solid #ffa000}
.bus{background:#ffa000;color:#111;font:800 17px sans-serif;border-radius:14px;padding:3px 9px;border:3px solid #111;white-space:nowrap;box-shadow:0 1px 4px #0008}
.leaflet-control-attribution{font-size:10px}
#fehler{color:#fff;font:18px sans-serif;padding:24px}
</style>
<script src="${LEAFLET}leaflet.js"></script>
</head><body><div id="k"></div>
<script>
var karte = null, ebenen = {}, zuerst = true;
function icon(klasse, text, gr) {
  return L.divIcon({className: '', html: '<div class="' + klasse + '">' + (text || '') + '</div>', iconSize: gr, iconAnchor: [gr[0] / 2, gr[1] / 2]});
}
function bereit() {
  if (karte) return true;
  if (typeof L === 'undefined') {
    document.getElementById('k').innerHTML = '<div id="fehler">Die Karte konnte nicht geladen werden. Ist das Internet an?</div>';
    return false;
  }
  karte = L.map('k', {zoomControl: false}).setView([53.5, 10.48], 15);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {maxZoom: 19, attribution: '© OpenStreetMap'}).addTo(karte);
  return true;
}
function setze(name, erzeuge, daten) {
  if (ebenen[name]) { karte.removeLayer(ebenen[name]); ebenen[name] = null; }
  if (daten) { ebenen[name] = erzeuge(daten).addTo(karte); }
}
function aktualisieren(d) {
  if (!bereit()) return;
  setze('strecke', function (p) { return L.polyline(p, {color: '#ffa000', weight: 6, opacity: 0.9}); }, d.strecke && d.strecke.length > 1 ? d.strecke : null);
  setze('weg', function (p) { return L.polyline(p, {color: '#2f80ed', weight: 5, dashArray: '2 10', lineCap: 'round'}); }, d.weg && d.weg.length > 1 ? d.weg : null);
  setze('halt', function (p) { return L.marker([p[0], p[1]], {icon: icon('halt', '', [26, 26])}); }, d.halt);
  setze('ich', function (p) { return L.marker(p, {icon: icon('ich', '', [24, 24])}); }, d.ich);
  setze('bus', function (b) { return L.marker([b.lat, b.lon], {icon: icon('bus', '\\uD83D\\uDE8C ' + b.linie, [90, 32]), zIndexOffset: 1000}); }, d.bus);
  if (zuerst) {
    var punkte = [];
    if (d.ich) punkte.push(d.ich);
    if (d.halt) punkte.push([d.halt[0], d.halt[1]]);
    if (d.bus) punkte.push([d.bus.lat, d.bus.lon]);
    if (punkte.length > 1) { karte.fitBounds(punkte, {padding: [50, 50], maxZoom: 17}); zuerst = false; }
    else if (punkte.length === 1) { karte.setView(punkte[0], 16); zuerst = false; }
  }
}
bereit();
</script></body></html>`;
}

module.exports = { karteHtml };
