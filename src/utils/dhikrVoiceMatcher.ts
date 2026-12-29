import { PresetId } from '../types/tasbih';

export type DhikrVoiceTarget =
  | 'subhanallah'
  | 'alhamdulillah'
  | 'allahuakbar'
  | 'subhanallah_bihamdihi'
  | 'astaghfirullah'
  | 'salawat'
  | 'tahlil'
  | 'any';

/**
 * Normalizes Arabic tashkeel/diacritics, letter variants, and Latin punctuation
 * so speech-to-text transcripts match consistently across iOS, Android, and Web ASR.
 */
export function normalizeTranscript(raw: string): string {
  return raw
    .toLowerCase()
    // Strip Arabic diacritics (fatha, damma, kasra, shadda, sukun, tanween, etc.)
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    // Normalize Arabic letter forms
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    // Strip punctuation except spaces and Arabic/Latin letters
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const TARGET_PATTERNS: Record<Exclude<DhikrVoiceTarget, 'any'>, RegExp> = {
  subhanallah:
    /(?:سبحان\s*ا?لله|سبحانه|subh?an[\s-]*a?l+a+h?|soobh?an[\s-]*a?l+a+h?|sobh?an[\s-]*a?l+a+h?|sub\s+han\s+a?l+a+h?|subhana|subhan\b)/gu,

  alhamdulillah:
    /(?:الحمد\s*لله|الحمدلله|الحمد\s*للاه|al[\s-]*hamd[uo]?[\s-]*l[ie]?l+a+h?|al[\s-]*hamd[uo]?l+a+h?|hamd[uo]?[\s-]*l[ie]?l+a+h?|hamd[uo]?l+a+h?|alhamd\b|al\s+hamd\b)/gu,

  allahuakbar:
    /(?:الله\s*اكبر|اللهاكبر|allah[uo]?\s*a?kba+r|allah\s+(?:o|hu|who)\s+a?kba+r|allahuakbar|\bakbar\b)/gu,

  subhanallah_bihamdihi:
    /(?:سبحان\s*ا?لله(?:\s*وبحمده)?|subh?an[\s-]*a?l+a+h?(?:\s*wa\s*bihamd[ie]h[ie]?)?|subhana|bihamd[ie]h[ie]?)/gu,

  astaghfirullah:
    /(?:استغفر\s*ا?لله(?:\s*العظيم)?|استغفرالله|استغفر|[ae]st[ae]gh?f[ie]r[uo]?[\s-]*a?l+a+h?|[ae]st[ae]gh?f[ie]r\b)/gu,

  salawat:
    /(?:اللهم\s*صل(?:\s*علي\s*محمد)?|صلي?\s*الله\s*عليه|allahum+a\s*sal+i(?:\s*a?la\s*muh?am+ad)?|sal+i\s*a?la\s*muh?am+ad|sal+al+ah[uo]?)/gu,

  tahlil:
    /(?:لا\s*اله\s*الا\s*الله|لااله\s*الاالله|la\s*il+a+h?a?\s*il+a\s*a?l+a+h?|lailahaillallah|la\s*ilaha)/gu,
};

const ANY_DHIKR_PATTERN = new RegExp(
  Object.values(TARGET_PATTERNS)
    .map((r) => `(?:${r.source})`)
    .join('|'),
  'gu'
);

/**
 * Resolves which dhikr phrase the voice engine should listen for right now,
 * automatically tracking Tasbih Fatimah's 3 sections (SubhanAllah -> Alhamdulillah -> Allahu Akbar).
 */
export function resolveVoiceTarget(
  presetId: PresetId,
  sectionIndex: number,
  matchAny: boolean
): DhikrVoiceTarget {
  if (matchAny || presetId === 'free') return 'any';
  if (presetId === 'fatimah') {
    if (sectionIndex === 0) return 'subhanallah';
    if (sectionIndex === 1) return 'alhamdulillah';
    return 'allahuakbar';
  }
  if (presetId === 'subhanallah_100') return 'subhanallah_bihamdihi';
  if (presetId === 'astaghfirullah_100') return 'astaghfirullah';
  if (presetId === 'salawat_100') return 'salawat';
  return 'any';
}

/**
 * Counts how many times the active dhikr phrase appears in a live ASR transcript.
 */
export function countDhikrMatches(
  transcript: string,
  target: DhikrVoiceTarget
): number {
  const normalized = normalizeTranscript(transcript);
  if (!normalized) return 0;

  const regex =
    target === 'any' ? ANY_DHIKR_PATTERN : TARGET_PATTERNS[target];
  // Reset lastIndex for stateful global RegExp
  regex.lastIndex = 0;
  const matches = normalized.match(regex);
  return matches ? matches.length : 0;
}
