// Merkt Ziele auf dem Handy. Geht das Speichern schief, läuft die App einfach ohne Merkliste weiter.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { lesen } from './gemerkt';

const SCHLUESSEL = 'dino-verkehr-ziele';

export async function zieleLaden() {
  try {
    return lesen(await AsyncStorage.getItem(SCHLUESSEL));
  } catch (e) {
    return [];
  }
}

export async function zieleSpeichern(liste) {
  try {
    await AsyncStorage.setItem(SCHLUESSEL, JSON.stringify(liste));
  } catch (e) {
    // ignorieren
  }
}
