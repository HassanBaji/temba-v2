import AsyncStorage from "@react-native-async-storage/async-storage";
import { isSport, type Sport } from "@repo/domain/sport";

const SPORT_STORAGE_KEY = "temba.sportContext";
const LAST_SPORT_STORAGE_KEY = "temba.sportContext.last";

async function readSport(key: string): Promise<Sport | null> {
  try {
    const stored = await AsyncStorage.getItem(key);
    return isSport(stored) ? stored : null;
  } catch {
    return null;
  }
}

/** The Sport context is per device (ADR-0124), so it lives in local storage, not the account. */
export function loadStoredSport(): Promise<Sport | null> {
  return readSport(SPORT_STORAGE_KEY);
}

/** The sport the App was last in, to open in before the User's sports are read. */
export function loadLastSport(): Promise<Sport | null> {
  return readSport(LAST_SPORT_STORAGE_KEY);
}

export async function storeLastSport(sport: Sport) {
  try {
    await AsyncStorage.setItem(LAST_SPORT_STORAGE_KEY, sport);
  } catch {
    // The next launch opens on football until the User's sports are read.
  }
}

export async function storeSport(sport: Sport) {
  try {
    await AsyncStorage.setItem(SPORT_STORAGE_KEY, sport);
  } catch {
    // The choice holds for this launch only.
  }
}
