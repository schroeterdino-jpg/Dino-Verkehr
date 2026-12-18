import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { inMinuten, kurzText, uhrzeit } from './verbindung';

// Eine Verbindung als große Schritte: welchen Bus, ab wo, wann, bis wohin, wo umsteigen.
export default function Verbindung({ verbindung, jetzt }) {
  let nummer = 0;
  return (
    <View style={styles.alles}>
      <Text style={styles.kurz}>{kurzText(verbindung)}</Text>
      {verbindung.schritte.map((s, i) => {
        if (s.art === 'fussweg') {
          return (
            <View key={i} style={styles.fuss}>
              <Text style={styles.fussText}>
                {s.zumZiel ? 'Zu Fuß zum Ziel' : 'Zu Fuß zur Haltestelle'}{' '}
                <Text style={styles.fett}>{s.nach}</Text>: {s.minuten} Min ({s.meter} m)
              </Text>
              {!s.zumZiel ? <Text style={styles.fussText}>Losgehen um {uhrzeit(s.ab)} Uhr</Text> : null}
            </View>
          );
        }
        if (s.art === 'umsteigen') {
          return (
            <Text key={i} style={styles.umsteigen}>
              Umsteigen, du hast {s.minuten} Min Zeit (mit Fußweg)
            </Text>
          );
        }
        nummer += 1;
        return (
          <View key={i} style={styles.karte}>
            <View style={styles.kopf}>
              <View style={styles.nummer}>
                <Text style={styles.nummerText}>{nummer}</Text>
              </View>
              <View style={styles.linieKasten}>
                <Text style={styles.linie}>{s.linie}</Text>
              </View>
              <Text style={styles.richtung}>Richtung {s.richtung}</Text>
            </View>
            <Text style={styles.zeile}>
              Einsteigen: <Text style={styles.fett}>{s.von}</Text>
            </Text>
            <Text style={styles.zeile}>
              Abfahrt: <Text style={styles.fett}>{uhrzeit(s.ab)} Uhr</Text> ({inMinuten(s.ab, jetzt)})
            </Text>
            <Text style={styles.zeile}>
              Aussteigen: <Text style={styles.fett}>{s.nach}</Text>, an {uhrzeit(s.an)} Uhr
            </Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  alles: { gap: 12 },
  kurz: { color: '#ffa000', fontSize: 20, fontWeight: '700' },
  karte: { backgroundColor: '#1c1f24', borderRadius: 14, padding: 14, gap: 6, borderWidth: 1, borderColor: '#2b3036' },
  kopf: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 4 },
  nummer: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#374151', alignItems: 'center', justifyContent: 'center' },
  nummerText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
  linieKasten: { backgroundColor: '#ffa000', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  linie: { color: '#111111', fontSize: 22, fontWeight: '800' },
  richtung: { color: '#ffffff', fontSize: 19, fontWeight: '600', flex: 1 },
  zeile: { color: '#d1d5db', fontSize: 17, lineHeight: 24 },
  fett: { color: '#ffffff', fontWeight: '700' },
  fuss: { backgroundColor: '#15181c', borderRadius: 14, padding: 14, gap: 4, borderWidth: 1, borderColor: '#2b3036' },
  fussText: { color: '#d1d5db', fontSize: 17, lineHeight: 24 },
  umsteigen: { color: '#9ca3af', fontSize: 17, textAlign: 'center' },
});
