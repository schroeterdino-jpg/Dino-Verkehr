import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Path, Pattern, Rect } from 'react-native-svg';
import { SPALTEN, ZEILEN, PUNKT_ABSTAND, ZIEL_SPALTE, baueTafel, punktWeg } from './tafel';

const BREITE = SPALTEN * PUNKT_ABSTAND;
const HOEHE = ZEILEN * PUNKT_ABSTAND;

// Die Haltestellentafel: Überschrift als feine Schrift, darunter die leuchtenden Punkte.
export default function Tafel({ abfahrten, meldung }) {
  const weg = useMemo(() => punktWeg(baueTafel(abfahrten, meldung), 1.0), [abfahrten, meldung]);
  return (
    <View style={styles.gehaeuse}>
      <View style={styles.kopf}>
        <Text style={[styles.kopfText, { left: 6 }]}>Linie</Text>
        <Text style={[styles.kopfText, { left: `${(ZIEL_SPALTE / SPALTEN) * 100 - 1.5}%` }]}>Ziel</Text>
        <Text style={[styles.kopfText, { right: 6 }]}>Abfahrt</Text>
      </View>
      <View style={{ aspectRatio: SPALTEN / ZEILEN }}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${BREITE} ${HOEHE}`}>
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
  kopf: { height: 30, marginBottom: 6 },
  kopfText: {
    position: 'absolute',
    top: 0,
    color: '#c9d2da',
    fontSize: 15,
    borderLeftWidth: 1.5,
    borderLeftColor: '#c9d2da',
    paddingLeft: 4,
    height: 24,
    lineHeight: 22,
  },
});
