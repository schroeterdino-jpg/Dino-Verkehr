// Gemerkte Ziele (reine Logik): feste Ziele (Stern) stehen oben, danach die zuletzt benutzten.
const MAX_ZULETZT = 6;

function ordnen(liste) {
  const fest = liste.filter((z) => z.fest).sort((a, b) => b.zeit - a.zeit);
  const zuletzt = liste.filter((z) => !z.fest).sort((a, b) => b.zeit - a.zeit).slice(0, MAX_ZULETZT);
  return fest.concat(zuletzt);
}

// Ziel merken (oder nach oben holen, wenn es schon da ist). Ein fester Stern bleibt erhalten.
function merken(liste, ziel, jetztMs) {
  const alt = liste.find((z) => z.id === ziel.id);
  const neu = { name: ziel.name, id: ziel.id, ort: ziel.ort || '', fest: alt ? alt.fest : false, zeit: jetztMs };
  return ordnen(liste.filter((z) => z.id !== ziel.id).concat(neu));
}

function festSchalten(liste, id) {
  return ordnen(liste.map((z) => (z.id === id ? { ...z, fest: !z.fest } : z)));
}

// Gespeicherten Text lesen; kaputte oder fremde Einträge werden ignoriert.
function lesen(text) {
  try {
    const roh = JSON.parse(text);
    if (!Array.isArray(roh)) return [];
    return ordnen(
      roh
        .filter((z) => z && typeof z.name === 'string' && typeof z.id === 'string')
        .map((z) => ({ name: z.name, id: z.id, ort: typeof z.ort === 'string' ? z.ort : '', fest: z.fest === true, zeit: Number(z.zeit) || 0 }))
    );
  } catch (e) {
    return [];
  }
}

module.exports = { MAX_ZULETZT, merken, festSchalten, lesen };
