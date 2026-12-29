export type StrandMode = '99' | '33';

export type FatimahTarget = 99 | 100;

export type PresetId =
  | 'fatimah'
  | 'subhanallah_100'
  | 'astaghfirullah_100'
  | 'salawat_100'
  | 'free';

export type MaterialId = 'olive' | 'amber' | 'onyx' | 'jade';

export type HapticStrength = 'subtle' | 'realistic' | 'strong';

export type VoiceLocale = 'en-US' | 'ar-SA';

export type BeadKind = 'regular' | 'marker';

export interface DhikrPhrase {
  arabic: string;
  transliteration: string;
  translation: string;
}

export interface DhikrPreset {
  id: PresetId;
  name: string;
  subtitle: string;
  defaultTarget: number | null; // null = unlimited / free
  phrase?: DhikrPhrase;
}

export interface TasbihSettings {
  strandMode: StrandMode;
  fatimahTarget: FatimahTarget;
  presetId: PresetId;
  materialId: MaterialId;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  hapticStrength: HapticStrength;
  tapToPull: boolean;
  focusModeEnabled: boolean;
  voiceLocale: VoiceLocale;
  voiceMatchAny: boolean;
}

export interface DailyStats {
  dateKey: string;
  totalBeadsToday: number;
  completedFatimahToday: number;
}

export interface TasbihProgress {
  /** Total beads pulled in current session (0..target or unlimited) */
  count: number;
  /** Completed 33-bead rounds in 33-bead mode or section index (0, 1, 2) */
  sectionIndex: number;
  /** Current count inside the active section (0..33 or 0..34) */
  sectionCount: number;
  /** Target count for current section (33, or 34 on final section if 100 mode) */
  sectionTarget: number;
  /** Total session target (99, 100, or null for free mode) */
  totalTarget: number | null;
  /** Active dhikr phrase for current position */
  phrase: DhikrPhrase;
  /** Whether the full session goal has just been completed */
  isCompleted: boolean;
}
