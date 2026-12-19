import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { holeFahrt, holeHvvFahrten } from './daten';
import { findeAbschnitt, hvvText } from './hvv';
import { haltIndex, lageText, positionZu, streckeZwischen } from './karte';
import { karteHtml } from './karteHtml';
import { inMinuten, uhrzeit } from './verbindung';

const FAHRT_NEU_LADEN_MS = 20000;
const BUS_NEU_RECHNEN_MS = 2000;

// Karte zur ersten Fahrt einer Verbindung: du, deine Haltestelle mit dem Fußweg und der Bus auf seiner Strecke.
export default function Karte({ verbindung, position, onZurueck }) {
  const erste = verbindung.schritte.find((s) => s.art === 'bus');
  const fussweg = verbindung.schritte.find((s) => s.art === 'fussweg' && !s.zumZiel);
  const [fahrt, setFahrt] = useState(null);
  const [fehler, setFehler] = useState('');
  const [jetzt, setJetzt] = useState(Date.now());
  const [hvv, setHvv] = useState(null);
  const [hvvFehler, setHvvFehler] = useState(false);
  const web = useRef(null);
  const html = useMemo(() => karteHtml(), []);

  useEffect(() => {
    if (!erste || !erste.tripId) return undefined;
    let aktuell = true;
    const laden = async () => {
      try {
        const f = await holeFahrt(erste.tripId);
        if (aktuell) {
          setFahrt(f);
          setFehler('');
        }
      } catch (e) {
        if (aktuell) setFehler('Die Fahrt konnte gerade nicht geladen werden.');
      }
    };
    laden();
    const t = setInterval(laden, FAHRT_NEU_LADEN_MS);
    return () => {
      aktuell = false;
      clearInterval(t);
    };
  }, [erste && erste.tripId]);

  // HVV-Zeiten zum Vergleich (Server-Teil bei Vercel); schlägt das fehl, bleibt die Karte wie sie ist
  useEffect(() => {
    if (!erste || typeof erste.vonLat !== 'number') return undefined;
    let aktuell = true;
    const laden = async () => {
      try {
        const fahrten = await holeHvvFahrten(erste.vonLat, erste.vonLon);
        const ab = findeAbschnitt(fahrten, { linie: erste.linie, von: erste.von, abMs: erste.ab.getTime() });
        if (aktuell) {
          setHvv(ab);
          setHvvFehler(false);
        }
      } catch (e) {
        if (aktuell) setHvvFehler(true);
      }
    };
    laden();
    const t = setInterval(laden, FAHRT_NEU_LADEN_MS);
    return () => {
      aktuell = false;
      clearInterval(t);
    };
  }, [erste && erste.tripId]);

  useEffect(() => {
    const t = setInterval(() => setJetzt(Date.now()), BUS_NEU_RECHNEN_MS);
    return () => clearInterval(t);
  }, []);

  const rechnung = useMemo(() => {
    if (!fahrt || !erste) return null;
    const einstieg = haltIndex(fahrt, erste.vonId, erste.vonLat, erste.vonLon, erste.von);
    const ausstieg = haltIndex(fahrt, erste.nachId, erste.nachLat, erste.nachLon, erste.nach);
    return { einstieg, strecke: streckeZwischen(fahrt, einstieg, ausstieg) };
  }, [fahrt]);

  const bus = fahrt ? positionZu(fahrt, jetzt) : null;
  const lage = bus && rechnung ? lageText(bus, rechnung.einstieg) : '';

  const daten = {
    ich: position ? [position.lat, position.lon] : null,
    halt: erste && typeof erste.vonLat === 'number' ? [erste.vonLat, erste.vonLon, erste.von] : null,
    weg: fussweg ? fussweg.weg : [],
    strecke: rechnung ? rechnung.strecke : [],
    bus: bus ? { lat: bus.lat, lon: bus.lon, linie: erste.linie + ' ca.' } : null, // ungefähre Position nach Fahrplan, kein GPS
  };
  const datenText = JSON.stringify(daten);

  useEffect(() => {
    if (web.current) web.current.injectJavaScript(`aktualisieren(${datenText});true;`);
  }, [datenText]);

  if (!erste) {
    return (
      <View style={styles.alles}>
        <Text style={styles.titel}>Zu dieser Verbindung gibt es keine Karte.</Text>
        <Pressable style={styles.knopf} onPress={onZurueck} accessibilityRole="button">
          <Text style={styles.knopfText}>Zurück</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.alles}>
      <View style={styles.kopf}>
        <View style={styles.linieKasten}>
          <Text style={styles.linie}>{erste.linie}</Text>
        </View>
        <Text style={styles.richtung}>Richtung {erste.richtung}</Text>
      </View>
      <Text style={styles.zeile}>
        Abfahrt <Text style={styles.fett}>{uhrzeit(erste.ab)} Uhr</Text> ({inMinuten(erste.ab, new Date(jetzt))}) ab {erste.von}
      </Text>
      {fussweg ? (
        <Text style={styles.zeile}>
          Zu deiner Haltestelle: <Text style={styles.fett}>{fussweg.minuten} Min zu Fuß ({fussweg.meter} m)</Text>
        </Text>
      ) : null}
      {lage ? <Text style={styles.lage}>{lage}</Text> : null}
      {hvv ? (
        <Text style={styles.zeile}>{hvvText(hvv, erste.ab.getTime(), (ms) => uhrzeit(new Date(ms)))}</Text>
      ) : (
        <Text style={styles.hvvLeise}>{hvvFehler ? 'HVV-Zeiten gerade nicht erreichbar.' : 'Keine HVV-Zeit zu dieser Fahrt gefunden.'}</Text>
      )}
      {fehler ? <Text style={styles.fehler}>{fehler}</Text> : null}
      <View style={styles.karte}>
        <WebView
          ref={web}
          originWhitelist={['*']}
          source={{ html, baseUrl: 'https://dino-verkehr.local/' }}
          javaScriptEnabled
          domStorageEnabled
          onLoadEnd={() => web.current && web.current.injectJavaScript(`aktualisieren(${datenText});true;`)}
          style={styles.web}
        />
      </View>
      <Text style={styles.hinweis}>Das Bus-Symbol zeigt nur die ungefähre Position nach Fahrplan und Verspätung ("ca."), keine GPS-Position. Karte: OpenStreetMap, Daten: Transitous und HVV.</Text>
      <Pressable style={styles.knopf} onPress={onZurueck} accessibilityRole="button">
        <Text style={styles.knopfText}>Zurück</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  hvvLeise: { color: '#9a9a9a', fontSize: 15 },
  alles: { flex: 1, padding: 16, gap: 8 },
  kopf: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  linieKasten: { backgroundColor: '#ffa000', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  linie: { color: '#111111', fontSize: 22, fontWeight: '800' },
  richtung: { color: '#ffffff', fontSize: 20, fontWeight: '700', flex: 1 },
  titel: { color: '#ffffff', fontSize: 22, fontWeight: '700' },
  zeile: { color: '#d1d5db', fontSize: 17, lineHeight: 23 },
  fett: { color: '#ffffff', fontWeight: '700' },
  lage: { color: '#ffa000', fontSize: 19, fontWeight: '700' },
  fehler: { color: '#fca5a5', fontSize: 16 },
  karte: { flex: 1, borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: '#2b3036', minHeight: 260 },
  web: { flex: 1, backgroundColor: '#1c1f24' },
  hinweis: { color: '#9ca3af', fontSize: 13, lineHeight: 18 },
  knopf: { backgroundColor: '#1c1f24', borderWidth: 2, borderColor: '#ffa000', borderRadius: 14, minHeight: 56, alignItems: 'center', justifyContent: 'center' },
  knopfText: { color: '#ffa000', fontSize: 22, fontWeight: '700' },
});
