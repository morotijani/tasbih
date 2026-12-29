import AsyncStorage from '@react-native-async-storage/async-storage';
import { DailyStats, TasbihSettings } from '../types/tasbih';

const SETTINGS_KEY = '@misbaha_settings_v1';
const SESSION_KEY = '@misbaha_session_v1';
const STATS_KEY = '@misbaha_daily_stats_v1';

export const DEFAULT_SETTINGS: TasbihSettings = {
  strandMode: '99',
  fatimahTarget: 99,
  presetId: 'fatimah',
  materialId: 'olive',
  soundEnabled: true,
  hapticsEnabled: true,
  hapticStrength: 'realistic',
  tapToPull: true,
  focusModeEnabled: true,
  voiceLocale: 'en-US',
  voiceMatchAny: false,
};

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function loadSettings(): Promise<TasbihSettings> {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: TasbihSettings): Promise<void> {
  try {
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors gracefully
  }
}

export async function loadSessionCount(): Promise<number> {
  try {
    const raw = await AsyncStorage.getItem(SESSION_KEY);
    if (!raw) return 0;
    const parsed = parseInt(raw, 10);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export async function saveSessionCount(count: number): Promise<void> {
  try {
    await AsyncStorage.setItem(SESSION_KEY, String(count));
  } catch {
    // Ignore storage errors gracefully
  }
}

export async function loadDailyStats(): Promise<DailyStats> {
  const today = getTodayDateKey();
  try {
    const raw = await AsyncStorage.getItem(STATS_KEY);
    if (!raw) {
      return { dateKey: today, totalBeadsToday: 0, completedFatimahToday: 0 };
    }
    const parsed: DailyStats = JSON.parse(raw);
    if (parsed.dateKey !== today) {
      return { dateKey: today, totalBeadsToday: 0, completedFatimahToday: 0 };
    }
    return parsed;
  } catch {
    return { dateKey: today, totalBeadsToday: 0, completedFatimahToday: 0 };
  }
}

export async function saveDailyStats(stats: DailyStats): Promise<void> {
  try {
    await AsyncStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // Ignore storage errors gracefully
  }
}
