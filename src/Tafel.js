import React, { useMemo, useState } from 'react';
import { PixelRatio, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Path, Pattern, Rect } from 'react-native-svg';
import { SPALTEN, ZEILEN, PUNKT_ABSTAND, ZIEL_SPALTE, baueTafel, punktWeg } from './tafel';

const BREITE = SPALTEN * PUNKT_ABSTAND;
const HOEHE = ZEILEN * PUNKT_ABSTAND;

// Die Haltestellentafel: Überschrift als feine Schrift, darunter die leuchtenden Punkte.
// Der Abstand der Punkte ist immer eine ganze Zahl an Bildschirmpunkten, damit alle Punkte gleich groß aussehen.
export default function Tafel({ abfahrten, meldung }) {
  const [platz, setPlatz] = useState(0);
  const weg = useMemo(() => punktWeg(baueTafel(abfahrten, meldung), 1.0), [abfahrten, meldung]);
  const dichte = PixelRatio.get();
  const abstandPx = platz > 0 ? Math.max(2, Math.floor((platz * dichte) / SPALTEN)) : 0;
  const breite = (abstandPx * SPALTEN) / dichte;
  const hoehe = (abstandPx * ZEILEN) / dichte;
  const spalte = (n) => (n / SPALTEN) * breite;

  return (
    <View style={styles.gehaeuse}>
      <View style={styles.platz} onLayout={(e) => setPlatz(e.nativeEvent.layout.width)}>
        {abstandPx > 0 ? (
          <View style={{ width: breite, alignSelf: 'center' }}>
            <View style={styles.kopf}>
              <Text style={[styles.kopfText, { left: spalte(1) }]}>Linie</Text>
              <Text style={[styles.kopfText, { left: spalte(ZIEL_SPALTE - 1) }]}>Ziel</Text>
              <Text style={[styles.kopfText, { right: spalte(1) }]}>Abfahrt</Text>
            </View>
            <Svg width={breite} height={hoehe} viewBox={`0 0 ${BREITE} ${HOEHE}`}>
              <Defs>
                <Pattern id="aus" patternUnits="userSpaceOnUse" width={PUNKT_ABSTAND} height={PUNKT_ABSTAND}>
                  <Circle cx={PUNKT_ABSTAND / 2} cy={PUNKT_ABSTAND / 2} r={0.66} fill="#1a1100" />
                </Pattern>
              </Defs>
              <Rect x={0} y={0} width={BREITE} height={HOEHE} fill="#000000" />
              <Rect x={0} y={0} width={BREITE} height={HOEHE} fill="url(#aus)" />
              <Path d={weg} fill="#ffa000" />
            </Svg>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  gehaeuse: {
    backgroundColor: '#0b0e12',
    borderRadius: 10,
    borderWidth: 3,
    borderColor: '#23282e',
    padding: 8,
  },
  platz: { width: '100%', minHeight: 120 },
  kopf: { height: 28, marginBottom: 4 },
  kopfText: {
    position: 'absolute',
    top: 0,
    color: '#c9d2da',
    fontSize: 13,
    borderLeftWidth: 1.5,
    borderLeftColor: '#c9d2da',
    paddingLeft: 3,
    height: 22,
    lineHeight: 20,
  },
});
