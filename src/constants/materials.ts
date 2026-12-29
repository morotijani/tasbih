import { MaterialId } from '../types/tasbih';

export interface BeadMaterialTheme {
  id: MaterialId;
  name: string;
  originNote: string;
  soundProfile: 'wood' | 'stone';
  isDark: boolean;

  // Studio surface & UI palette
  bgTop: string;
  bgMid: string;
  bgBottom: string;
  surfaceCard: string;
  surfaceBorder: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentSoft: string;

  // Primary bead spherical shading
  beadHighlight: string;
  beadLight: string;
  beadMid: string;
  beadDark: string;
  beadDeepShadow: string;
  beadRimBounce: string;
  specularColor: string;
  specularOpacity: number;

  // Organic wood grain / stone veining colors
  grainPrimary: string;
  grainSecondary: string;
  grainKnot: string;
  grainOpacity: number;
  hasWoodGrain: boolean;
  hasTranslucentGlow: boolean;

  // Marker (fasilah) disc bead shading
  markerLight: string;
  markerMid: string;
  markerDark: string;
  markerAccentRing: string;

  // Braided cord & Imamah + Tassel
  cordColor: string;
  cordHighlight: string;
  imamahLight: string;
  imamahMid: string;
  imamahDark: string;
  imamahRing: string;
  tasselKnot: string;
  tasselGoldLight: string;
  tasselGoldMid: string;
  tasselGoldDark: string;
  shadowColor: string;
}

export const MATERIALS: Record<MaterialId, BeadMaterialTheme> = {
  olive: {
    id: 'olive',
    name: 'Olive Wood',
    originNote: 'Hand-turned Jerusalem olive wood & gold silk tassel',
    soundProfile: 'wood',
    isDark: false,

    bgTop: '#FCF9F3',
    bgMid: '#F5EDE1',
    bgBottom: '#E9DCC8',
    surfaceCard: 'rgba(255, 252, 246, 0.82)',
    surfaceBorder: 'rgba(139, 90, 43, 0.14)',
    textPrimary: '#2D1B0E',
    textSecondary: '#6A472A',
    textMuted: '#997758',
    accent: '#A96628',
    accentSoft: 'rgba(169, 102, 40, 0.12)',

    // Closely matched to the warm honey-chestnut marbled olive wood in the reference photo
    beadHighlight: '#F3CFA0',
    beadLight: '#D89E5D',
    beadMid: '#A96832',
    beadDark: '#6A3814',
    beadDeepShadow: '#3A1C08',
    beadRimBounce: '#E8BC82',
    specularColor: '#FFF7E8',
    specularOpacity: 0.72,

    grainPrimary: '#4B240A',
    grainSecondary: '#7B421A',
    grainKnot: '#2E1304',
    grainOpacity: 0.62,
    hasWoodGrain: true,
    hasTranslucentGlow: false,

    markerLight: '#E1AC6C',
    markerMid: '#A15E28',
    markerDark: '#55290C',
    markerAccentRing: '#C68846',

    cordColor: '#2B1B11',
    cordHighlight: '#5A3D2B',
    imamahLight: '#C98A4B',
    imamahMid: '#8F4F21',
    imamahDark: '#47210A',
    imamahRing: '#5C2C0E',
    tasselKnot: '#21150E',
    tasselGoldLight: '#F3DF9A',
    tasselGoldMid: '#D8B763',
    tasselGoldDark: '#A88435',
    shadowColor: 'rgba(62, 31, 10, 0.24)',
  },

  amber: {
    id: 'amber',
    name: 'Honey Amber',
    originNote: 'Warm translucent Baltic resin with golden flecks',
    soundProfile: 'stone',
    isDark: false,

    bgTop: '#FDF8F0',
    bgMid: '#F5E7D3',
    bgBottom: '#E7D1B4',
    surfaceCard: 'rgba(255, 250, 242, 0.82)',
    surfaceBorder: 'rgba(176, 102, 24, 0.16)',
    textPrimary: '#351D0A',
    textSecondary: '#7A4616',
    textMuted: '#A87644',
    accent: '#C97014',
    accentSoft: 'rgba(201, 112, 20, 0.13)',

    beadHighlight: '#FFE8A3',
    beadLight: '#F5B53F',
    beadMid: '#CC6D14',
    beadDark: '#7C3206',
    beadDeepShadow: '#461802',
    beadRimBounce: '#FFCA64',
    specularColor: '#FFFDF4',
    specularOpacity: 0.88,

    grainPrimary: '#943F08',
    grainSecondary: '#FFCC5C',
    grainKnot: '#612203',
    grainOpacity: 0.36,
    hasWoodGrain: false,
    hasTranslucentGlow: true,

    markerLight: '#F6C967',
    markerMid: '#B96414',
    markerDark: '#6A2E07',
    markerAccentRing: '#E8A838',

    cordColor: '#4A2411',
    cordHighlight: '#7E4425',
    imamahLight: '#E89D33',
    imamahMid: '#A84E0E',
    imamahDark: '#5B2204',
    imamahRing: '#F4C668',
    tasselKnot: '#3C1B0D',
    tasselGoldLight: '#E8B37C',
    tasselGoldMid: '#B25C32',
    tasselGoldDark: '#753018',
    shadowColor: 'rgba(110, 50, 10, 0.22)',
  },

  onyx: {
    id: 'onyx',
    name: 'Midnight Onyx',
    originNote: 'Polished volcanic obsidian with brushed gold markers',
    soundProfile: 'stone',
    isDark: true,

    bgTop: '#161412',
    bgMid: '#1E1A16',
    bgBottom: '#100E0C',
    surfaceCard: 'rgba(34, 30, 26, 0.84)',
    surfaceBorder: 'rgba(218, 179, 98, 0.18)',
    textPrimary: '#F7EFE2',
    textSecondary: '#D5C3A5',
    textMuted: '#8F806B',
    accent: '#D9AE5B',
    accentSoft: 'rgba(217, 174, 91, 0.15)',

    beadHighlight: '#7D7974',
    beadLight: '#46433F',
    beadMid: '#23211F',
    beadDark: '#11100F',
    beadDeepShadow: '#050505',
    beadRimBounce: '#685942',
    specularColor: '#FFF7E5',
    specularOpacity: 0.78,

    grainPrimary: '#3A3733',
    grainSecondary: '#544E46',
    grainKnot: '#141312',
    grainOpacity: 0.26,
    hasWoodGrain: false,
    hasTranslucentGlow: false,

    markerLight: '#F7DF9D',
    markerMid: '#C99B42',
    markerDark: '#7A571A',
    markerAccentRing: '#F0CC73',

    cordColor: '#2B241B',
    cordHighlight: '#6E5A3E',
    imamahLight: '#59534B',
    imamahMid: '#292623',
    imamahDark: '#100F0E',
    imamahRing: '#D9AE5B',
    tasselKnot: '#1A1714',
    tasselGoldLight: '#F7E1A0',
    tasselGoldMid: '#CFA249',
    tasselGoldDark: '#8A6522',
    shadowColor: 'rgba(0, 0, 0, 0.52)',
  },

  jade: {
    id: 'jade',
    name: 'Emerald Jade',
    originNote: 'Carved nephrite stone with warm silk tassel',
    soundProfile: 'stone',
    isDark: false,

    bgTop: '#F4F7F3',
    bgMid: '#E6EFE6',
    bgBottom: '#D4E1D5',
    surfaceCard: 'rgba(250, 253, 249, 0.84)',
    surfaceBorder: 'rgba(34, 92, 62, 0.14)',
    textPrimary: '#122A1E',
    textSecondary: '#2E5A44',
    textMuted: '#638573',
    accent: '#1F6E4A',
    accentSoft: 'rgba(31, 110, 74, 0.12)',

    beadHighlight: '#B6E6C9',
    beadLight: '#55A87A',
    beadMid: '#247049',
    beadDark: '#104229',
    beadDeepShadow: '#082516',
    beadRimBounce: '#78C79B',
    specularColor: '#F5FFF9',
    specularOpacity: 0.82,

    grainPrimary: '#134D30',
    grainSecondary: '#73C296',
    grainKnot: '#0A2E1C',
    grainOpacity: 0.34,
    hasWoodGrain: false,
    hasTranslucentGlow: true,

    markerLight: '#F1DC9E',
    markerMid: '#C49A48',
    markerDark: '#7C5B1D',
    markerAccentRing: '#E2BD6B',

    cordColor: '#193224',
    cordHighlight: '#3B6850',
    imamahLight: '#49986D',
    imamahMid: '#1F633F',
    imamahDark: '#0D3520',
    imamahRing: '#D4AE5E',
    tasselKnot: '#152A1F',
    tasselGoldLight: '#F6E7BA',
    tasselGoldMid: '#D8BC73',
    tasselGoldDark: '#A6883F',
    shadowColor: 'rgba(14, 52, 32, 0.22)',
  },
};

export const MATERIAL_LIST: BeadMaterialTheme[] = [
  MATERIALS.olive,
  MATERIALS.amber,
  MATERIALS.onyx,
  MATERIALS.jade,
];
