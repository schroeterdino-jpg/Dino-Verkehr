import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import Tafel from './src/Tafel';
import { holeAbfahrten } from './src/daten';

const AKTUALISIEREN_ALLE_MS = 20000;

function uhrzeit(zeit) {
  return String(zeit.getHours()).padStart(2, '0') + ':' + String(zeit.getMinutes()).padStart(2, '0');
}

export default function App() {
  const [ergebnis, setErgebnis] = useState(null);
  const [stand, setStand] = useState(null);
  const [laedt, setLaedt] = useState(false);
  const [fehler, setFehler] = useState('');
  const position = useRef(null);

  const laden = useCallback(async () => {
    try {
      const daten = await holeAbfahrten(position.current);
      setErgebnis(daten);
      setStand(new Date());
      setFehler('');
    } catch (e) {
      setFehler('Die Abfahrten konnten gerade nicht geladen werden. Es wird gleich nochmal versucht.');
    }
  }, []);

  async function standortHolen() {
    setLaedt(true);
    setFehler('');
    try {
      const erlaubnis = await Location.requestForegroundPermissionsAsync();
      if (!erlaubnis.granted) {
        setFehler('Ohne Standort findet die App die Haltestelle nicht. Bitte den Standort in den Einstellungen erlauben.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      position.current = { lat: pos.coords.latitude, lon: pos.coords.longitude };
      await laden();
    } catch (e) {
      setFehler('Der Standort konnte nicht bestimmt werden. Ist der Standort am Handy eingeschaltet?');
    } finally {
      setLaedt(false);
    }
  }

  useEffect(() => {
    if (!ergebnis) return undefined;
    const t = setInterval(laden, AKTUALISIEREN_ALLE_MS);
    return () => clearInterval(t);
  }, [ergebnis !== null, laden]);

  const abfahrten = ergebnis ? ergebnis.abfahrten : [];
  const meldung = ergebnis ? ergebnis.meldung : 'Standort drücken';

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.seite}>
        <StatusBar style="light" />
        <ScrollView contentContainerStyle={styles.inhalt}>
          <Text style={styles.haltestelle}>{ergebnis ? ergebnis.haltestelle : 'Dino Verkehr'}</Text>
          <Tafel abfahrten={abfahrten} meldung={meldung} />
          {stand ? <Text style={styles.stand}>Stand {uhrzeit(stand)} Uhr</Text> : null}
          {fehler ? <Text style={styles.fehler}>{fehler}</Text> : null}
          <Pressable style={styles.knopf} onPress={standortHolen} disabled={laedt} accessibilityRole="button">
            {laedt ? <ActivityIndicator color="#111111" /> : <Text style={styles.knopfText}>Mein Standort</Text>}
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  seite: { flex: 1, backgroundColor: '#111111' },
  inhalt: { padding: 16, gap: 14 },
  haltestelle: { color: '#ffffff', fontSize: 24, fontWeight: '700' },
  stand: { color: '#9ca3af', fontSize: 15 },
  fehler: { color: '#fca5a5', fontSize: 17, lineHeight: 24 },
  knopf: {
    backgroundColor: '#ffa000',
    borderRadius: 14,
    minHeight: 64,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  knopfText: { color: '#111111', fontSize: 22, fontWeight: '700' },
});
