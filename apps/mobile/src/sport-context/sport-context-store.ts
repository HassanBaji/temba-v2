import AsyncStorage from "@react-native-async-storage/async-storage";
import { isSport, type Sport } from "@repo/domain/sport";

const SPORT_STORAGE_KEY = "temba.sportContext";

/** The Sport context is per device (ADR-0124), so it lives in local storage, not the account. */
export async function loadStoredSport(): Promise<Sport | null> {
  try {
    const stored = await AsyncStorage.getItem(SPORT_STORAGE_KEY);
    return isSport(stored) ? stored : null;
  } catch {
    return null;
  }
}

export async function storeSport(sport: Sport) {
  try {
    await AsyncStorage.setItem(SPORT_STORAGE_KEY, sport);
  } catch {
    // The choice holds for this launch only.
  }
}
