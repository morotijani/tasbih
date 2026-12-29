import {
  DhikrPhrase,
  DhikrPreset,
  FatimahTarget,
  PresetId,
  TasbihProgress,
} from '../types/tasbih';

export const FATIMAH_STAGES: DhikrPhrase[] = [
  {
    arabic: 'سُبْحَانَ اللَّهِ',
    transliteration: 'SubhanAllah',
    translation: 'Glory be to Allah',
  },
  {
    arabic: 'الْحَمْدُ لِلَّهِ',
    transliteration: 'Alhamdulillah',
    translation: 'All praise is due to Allah',
  },
  {
    arabic: 'اللَّهُ أَكْبَرُ',
    transliteration: 'Allahu Akbar',
    translation: 'Allah is the Greatest',
  },
];

export const COMPLETION_TAHLIL: DhikrPhrase = {
  arabic:
    'لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ',
  transliteration:
    'La ilaha illallahu wahdahu la sharika lah, lahul-mulku wa lahul-hamdu wa huwa ‘ala kulli shay’in qadir',
  translation:
    'None has the right to be worshipped but Allah alone, without partner; to Him belongs all sovereignty and praise, and He is over all things omnipotent.',
};

export const DHIKR_PRESETS: DhikrPreset[] = [
  {
    id: 'fatimah',
    name: 'Tasbih Fatimah',
    subtitle: 'SubhanAllah · Alhamdulillah · Allahu Akbar',
    defaultTarget: 99,
  },
  {
    id: 'subhanallah_100',
    name: 'SubhanAllah wa bihamdihi',
    subtitle: '100 daily remembrance',
    defaultTarget: 100,
    phrase: {
      arabic: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ',
      transliteration: 'SubhanAllahi wa bihamdihi',
      translation: 'Glory be to Allah and praise Him',
    },
  },
  {
    id: 'astaghfirullah_100',
    name: 'Istighfar',
    subtitle: 'Seeking forgiveness · 100',
    defaultTarget: 100,
    phrase: {
      arabic: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ',
      transliteration: 'Astaghfirullaha al-Azim',
      translation: 'I seek the forgiveness of Allah the Almighty',
    },
  },
  {
    id: 'salawat_100',
    name: 'Salawat',
    subtitle: 'Blessings upon the Prophet ﷺ · 100',
    defaultTarget: 100,
    phrase: {
      arabic: 'اللَّهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ',
      transliteration: 'Allahumma salli ‘ala Muhammad',
      translation: 'O Allah, send peace and blessings upon Muhammad',
    },
  },
  {
    id: 'free',
    name: 'Free Dhikr',
    subtitle: 'Open-ended remembrance',
    defaultTarget: null,
    phrase: {
      arabic: 'لَا إِلَٰهَ إِلَّا اللَّهُ',
      transliteration: 'La ilaha illallah',
      translation: 'There is no deity worthy of worship except Allah',
    },
  },
];

export function computeTasbihProgress(
  count: number,
  presetId: PresetId,
  fatimahTarget: FatimahTarget
): TasbihProgress {
  if (presetId === 'fatimah') {
    const thirdTarget = fatimahTarget === 100 ? 34 : 33;
    const totalTarget = fatimahTarget;
    const clamped = Math.min(count, totalTarget);

    if (clamped < 33) {
      return {
        count,
        sectionIndex: 0,
        sectionCount: clamped,
        sectionTarget: 33,
        totalTarget,
        phrase: FATIMAH_STAGES[0],
        isCompleted: false,
      };
    }
    if (clamped < 66) {
      return {
        count,
        sectionIndex: 1,
        sectionCount: clamped - 33,
        sectionTarget: 33,
        totalTarget,
        phrase: FATIMAH_STAGES[1],
        isCompleted: false,
      };
    }
    return {
      count,
      sectionIndex: 2,
      sectionCount: clamped - 66,
      sectionTarget: thirdTarget,
      totalTarget,
      phrase: FATIMAH_STAGES[2],
      isCompleted: count >= totalTarget,
    };
  }

  const preset =
    DHIKR_PRESETS.find((p) => p.id === presetId) ?? DHIKR_PRESETS[DHIKR_PRESETS.length - 1];
  const totalTarget = preset.defaultTarget;
  const sectionIndex = Math.floor(count / 33) % 3;
  const sectionCount = count % 33;

  return {
    count,
    sectionIndex,
    sectionCount: count > 0 && sectionCount === 0 ? 33 : sectionCount,
    sectionTarget: 33,
    totalTarget,
    phrase: preset.phrase ?? FATIMAH_STAGES[0],
    isCompleted: totalTarget !== null && count >= totalTarget,
  };
}

/**
 * Determines whether the bead at 1-based position `beadNumber` is a divider/marker bead.
 * - In 99-bead mode: every 33rd transition (33, 66, 99...) triggers a marker feel/visual divider.
 * - In 33-bead mode: every 33rd bead marks the imamah loop completion.
 */
export function isSectionBoundary(count: number, fatimahTarget: FatimahTarget, presetId: PresetId): boolean {
  if (count <= 0) return false;
  if (presetId === 'fatimah') {
    return count === 33 || count === 66 || count === fatimahTarget;
  }
  return count % 33 === 0;
}
