import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import Tafel from './src/Tafel';
import Verbindung from './src/Verbindung';
import Karte from './src/Karte';
import { holeAbfahrten, holeHaltestellen, holeVerbindungen, sucheZiele } from './src/daten';
import { uhrzeit } from './src/verbindung';
import { linienDerVerbindungen } from './src/transitous';
import { festSchalten, merken } from './src/gemerkt';
import { zieleLaden, zieleSpeichern } from './src/speicher';

const AKTUALISIEREN_ALLE_MS = 20000;

function Knopf({ text, onPress, hell, laedt }) {
  return (
    <Pressable
      style={[styles.knopf, hell ? styles.knopfHell : styles.knopfDunkel]}
      onPress={onPress}
      disabled={laedt}
      accessibilityRole="button"
    >
      {laedt ? (
        <ActivityIndicator color={hell ? '#111111' : '#ffa000'} />
      ) : (
        <Text style={[styles.knopfText, hell ? styles.textDunkel : styles.textOrange]}>{text}</Text>
      )}
    </Pressable>
  );
}

export default function App() {
  const [seite, setSeite] = useState('start');
  const [ergebnis, setErgebnis] = useState(null);
  const [stand, setStand] = useState(null);
  const [laedt, setLaedt] = useState(false);
  const [fehler, setFehler] = useState('');
  const [eingabe, setEingabe] = useState('');
  const [vorschlaege, setVorschlaege] = useState([]);
  const [verbindungen, setVerbindungen] = useState([]);
  const [nummer, setNummer] = useState(0);
  const [jetzt, setJetzt] = useState(new Date());
  const [haltestellen, setHaltestellen] = useState([]);
  const [sucheFehler, setSucheFehler] = useState(false);
  const [gemerkt, setGemerkt] = useState([]);
  const position = useRef(null);
  const gewaehlt = useRef(null);
  const [filter, setFilter] = useState(null);
  const filterRef = useRef(null);

  useEffect(() => {
    zieleLaden().then(setGemerkt);
  }, []);

  function zieleAendern(neu) {
    setGemerkt(neu);
    zieleSpeichern(neu);
  }

  const laden = useCallback(async () => {
    if (!gewaehlt.current) return;
    try {
      const daten = await holeAbfahrten(gewaehlt.current, new Date(), filterRef.current ? filterRef.current.linien : null);
      setErgebnis(daten);
      setStand(new Date());
      setFehler('');
    } catch (e) {
      setFehler('Die Abfahrten konnten gerade nicht geladen werden. Es wird gleich nochmal versucht.');
    }
  }, []);

  // Holt den Standort. Gibt true zurück, wenn er da ist.
  async function standortHolen() {
    setLaedt(true);
    setFehler('');
    try {
      const erlaubnis = await Location.requestForegroundPermissionsAsync();
      if (!erlaubnis.granted) {
        setFehler('Ohne Standort findet die App die Haltestelle nicht. Bitte den Standort in den Einstellungen erlauben.');
        return false;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      position.current = { lat: pos.coords.latitude, lon: pos.coords.longitude };
      const liste = await holeHaltestellen(position.current);
      setHaltestellen(liste);
      if (liste.length === 0) {
        setFehler('In deiner Nähe wurde keine Haltestelle gefunden.');
        return false;
      }
      gewaehlt.current = liste[0];
      await laden();
      return true;
    } catch (e) {
      setFehler('Der Standort konnte nicht bestimmt werden. Ist der Standort am Handy eingeschaltet?');
      return false;
    } finally {
      setLaedt(false);
    }
  }

  async function wohinWillIch() {
    if (!position.current) {
      const ok = await standortHolen();
      if (!ok) return;
    }
    setEingabe('');
    setVorschlaege([]);
    setSeite('ziel');
  }

  async function zielWaehlen(ziel) {
    setLaedt(true);
    setFehler('');
    try {
      const liste = await holeVerbindungen(position.current, ziel);
      if (liste.length === 0) {
        setFehler('Zu diesem Ziel wurde keine Verbindung gefunden.');
        return;
      }
      zieleAendern(merken(gemerkt, ziel, Date.now()));
      setVerbindungen(liste);
      setNummer(0);
      setJetzt(new Date());
      setSeite('verbindung');
    } catch (e) {
      setFehler('Die Verbindung konnte gerade nicht geladen werden. Bitte nochmal versuchen.');
    } finally {
      setLaedt(false);
    }
  }

  function filterSetzen(neu) {
    filterRef.current = neu;
    setFilter(neu);
  }

  // Die Tafel zeigt nur noch Fahrten zum gewählten Ziel, an der Haltestelle, an der die erste Fahrt beginnt.
  async function aufTafelZeigen() {
    const v = verbindungen[nummer];
    const linien = linienDerVerbindungen(verbindungen);
    filterSetzen({ ziel: v.ziel, linien });
    const erste = v.schritte.find((x) => x.art === 'bus');
    const passend = erste && haltestellen.find((h) => h.name === erste.von);
    if (passend) gewaehlt.current = passend;
    setSeite('start');
    setLaedt(true);
    await laden();
    setLaedt(false);
  }

  async function filterLoeschen() {
    filterSetzen(null);
    setLaedt(true);
    await laden();
    setLaedt(false);
  }

  async function haltestelleWaehlen(h) {
    gewaehlt.current = h;
    setLaedt(true);
    await laden();
    setLaedt(false);
  }

  function zurueck() {
    setFehler('');
    if (seite === 'karte') setSeite('verbindung');
    else if (seite === 'verbindung') setSeite('ziel');
    else if (seite === 'ziel') setSeite('start');
  }

  useEffect(() => {
    if (!ergebnis || seite !== 'start') return undefined;
    const t = setInterval(laden, AKTUALISIEREN_ALLE_MS);
    return () => clearInterval(t);
  }, [ergebnis !== null, seite, laden]);

  useEffect(() => {
    let aktuell = true;
    const t = setTimeout(async () => {
      try {
        const liste = await sucheZiele(eingabe, position.current);
        if (aktuell) {
          setVorschlaege(liste);
          setSucheFehler(false);
        }
      } catch (e) {
        if (aktuell) setSucheFehler(true);
      }
    }, 350);
    return () => {
      aktuell = false;
      clearTimeout(t);
    };
  }, [eingabe]);

  useEffect(() => {
    const h = BackHandler.addEventListener('hardwareBackPress', () => {
      if (seite === 'start') return false;
      zurueck();
      return true;
    });
    return () => h.remove();
  }, [seite]);

  const abfahrten = ergebnis ? ergebnis.abfahrten : [];
  const meldung = ergebnis ? ergebnis.meldung : 'Standort drücken';
  const echt = ergebnis ? ergebnis.echt : false;

  if (seite === 'karte' && verbindungen.length > 0) {
    return (
      <SafeAreaProvider>
        <SafeAreaView style={styles.seite}>
          <StatusBar style="light" />
          <Karte verbindung={verbindungen[nummer]} position={position.current} onZurueck={zurueck} />
        </SafeAreaView>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.seite}>
        <StatusBar style="light" />
        <ScrollView contentContainerStyle={styles.inhalt} keyboardShouldPersistTaps="handled">
          {seite === 'start' ? (
            <>
              <Text style={styles.haltestelle}>{ergebnis ? ergebnis.haltestelle : 'Dino Verkehr'}</Text>
              {filter ? <Text style={styles.filter}>Nur Bus und Bahn nach {filter.ziel}</Text> : null}
              <Tafel abfahrten={abfahrten} meldung={meldung} />
              {stand ? <Text style={styles.stand}>Stand {uhrzeit(stand)} Uhr</Text> : null}
              {fehler ? <Text style={styles.fehler}>{fehler}</Text> : null}
              {haltestellen.length > 0 ? <Text style={styles.hinweis}>Haltestellen in deiner Nähe:</Text> : null}
              {haltestellen.map((h) => (
                <Pressable
                  key={h.name}
                  style={[styles.vorschlag, ergebnis && ergebnis.haltestelle === h.name ? styles.gewaehlt : null]}
                  onPress={() => haltestelleWaehlen(h)}
                  accessibilityRole="button"
                >
                  <Text style={styles.vorschlagText}>{h.name}</Text>
                  <Text style={styles.hinweis}>{h.minuten} Min zu Fuß ({h.meter} m)</Text>
                </Pressable>
              ))}
              {ergebnis ? <Text style={styles.stand}>Daten: Transitous (transitous.org)</Text> : null}
              {filter ? <Knopf text="Alle Abfahrten zeigen" onPress={filterLoeschen} laedt={laedt} /> : null}
              <Knopf text="Mein Standort" hell onPress={standortHolen} laedt={laedt} />
              <Knopf text="Ich will nach …" onPress={wohinWillIch} />
            </>
          ) : null}

          {seite === 'ziel' ? (
            <>
              <Text style={styles.haltestelle}>Wohin willst du?</Text>
              <TextInput
                style={styles.eingabe}
                value={eingabe}
                onChangeText={setEingabe}
                placeholder="z. B. Harburg"
                placeholderTextColor="#6b7280"
                autoFocus
                autoCorrect={false}
              />
              <Text style={styles.hinweis}>Tippen, oder auf der Tastatur das Mikrofon drücken und das Ziel sagen.</Text>
              {eingabe.trim().length < 2 && gemerkt.length > 0 ? (
                <>
                  <Text style={styles.hinweis}>Deine Ziele:</Text>
                  {gemerkt.map((z) => (
                    <View key={z.id} style={styles.merkZeile}>
                      <Pressable style={[styles.vorschlag, styles.merkZiel]} onPress={() => zielWaehlen(z)} accessibilityRole="button">
                        <Text style={styles.vorschlagText}>{z.name}</Text>
                        {z.ort ? <Text style={styles.hinweis}>{z.ort}</Text> : null}
                      </Pressable>
                      <Pressable
                        style={styles.stern}
                        onPress={() => zieleAendern(festSchalten(gemerkt, z.id))}
                        accessibilityRole="button"
                        accessibilityLabel={z.fest ? 'Ziel nicht mehr fest merken' : 'Ziel fest merken'}
                      >
                        <Text style={[styles.sternText, z.fest ? styles.sternAn : null]}>{z.fest ? '★' : '☆'}</Text>
                      </Pressable>
                    </View>
                  ))}
                  <Text style={styles.hinweis}>Mit dem Stern bleibt ein Ziel immer oben.</Text>
                </>
              ) : null}
              {vorschlaege.map((z) => (
                <Pressable key={z.id} style={styles.vorschlag} onPress={() => zielWaehlen(z)} accessibilityRole="button">
                  <Text style={styles.vorschlagText}>{z.name}</Text>
                  {z.ort ? <Text style={styles.hinweis}>{z.ort}</Text> : null}
                </Pressable>
              ))}
              {sucheFehler ? (
                <Text style={styles.fehler}>Die Suche geht gerade nicht. Ist das Internet an?</Text>
              ) : eingabe.trim().length >= 2 && vorschlaege.length === 0 ? (
                <Text style={styles.hinweis}>Dazu wurde kein Ziel gefunden.</Text>
              ) : null}
              {laedt ? <ActivityIndicator color="#ffa000" /> : null}
              {fehler ? <Text style={styles.fehler}>{fehler}</Text> : null}
              <Knopf text="Zurück" onPress={zurueck} />
            </>
          ) : null}

          {seite === 'verbindung' && verbindungen.length > 0 ? (
            <>
              <Text style={styles.haltestelle}>Nach {verbindungen[nummer].ziel}</Text>
              <Verbindung verbindung={verbindungen[nummer]} jetzt={jetzt} />
              {!verbindungen[nummer].echt ? <Text style={styles.stand}>Beispieldaten</Text> : null}
              <Text style={styles.stand}>Daten: Transitous (transitous.org)</Text>
              <Knopf
                text={nummer < verbindungen.length - 1 ? 'Spätere Verbindung' : 'Zurück zur ersten'}
                hell
                onPress={() => setNummer(nummer < verbindungen.length - 1 ? nummer + 1 : 0)}
              />
              {verbindungen[nummer].schritte.some((x) => x.art === 'bus') ? (
                <Knopf text="Karte zeigen" hell onPress={() => setSeite('karte')} />
              ) : null}
              <Knopf text="Nur diese Fahrten auf der Tafel" onPress={aufTafelZeigen} laedt={laedt} />
              <Knopf text="Anderes Ziel" onPress={zurueck} />
            </>
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  merkZeile: { flexDirection: 'row', alignItems: 'stretch', gap: 8 },
  merkZiel: { flex: 1 },
  stern: { width: 64, borderRadius: 14, backgroundColor: '#1c1f24', borderWidth: 1, borderColor: '#2b3036', alignItems: 'center', justifyContent: 'center' },
  sternText: { color: '#9ca3af', fontSize: 34 },
  sternAn: { color: '#ffa000' },
  seite: { flex: 1, backgroundColor: '#111111' },
  inhalt: { padding: 16, gap: 14 },
  haltestelle: { color: '#ffffff', fontSize: 24, fontWeight: '700' },
  stand: { color: '#9ca3af', fontSize: 15 },
  fehler: { color: '#fca5a5', fontSize: 17, lineHeight: 24 },
  hinweis: { color: '#9ca3af', fontSize: 16, lineHeight: 22 },
  eingabe: {
    backgroundColor: '#1c1f24',
    color: '#ffffff',
    fontSize: 24,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: '#374151',
  },
  vorschlag: { backgroundColor: '#1c1f24', borderRadius: 14, padding: 18, borderWidth: 1, borderColor: '#2b3036' },
  filter: { color: '#ffa000', fontSize: 20, fontWeight: '700' },
  gewaehlt: { borderColor: '#ffa000', borderWidth: 2 },
  vorschlagText: { color: '#ffffff', fontSize: 22, fontWeight: '600' },
  knopf: { borderRadius: 14, minHeight: 64, alignItems: 'center', justifyContent: 'center' },
  knopfHell: { backgroundColor: '#ffa000' },
  knopfDunkel: { backgroundColor: '#1c1f24', borderWidth: 2, borderColor: '#ffa000' },
  knopfText: { fontSize: 22, fontWeight: '700' },
  textDunkel: { color: '#111111' },
  textOrange: { color: '#ffa000' },
});
